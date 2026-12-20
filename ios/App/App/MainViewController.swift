import Capacitor
import Photos
import StoreKit
import TikTokOpenSDKCore
import TikTokOpenShareSDK
import UIKit
import WebKit
import WidgetKit

/// Apple's own "Enjoying SORZA?" star prompt, called from the web side
/// (src/lib/native/app-review.ts) after an owner's build lands a good
/// score. Lives here, registered by instance in capacitorDidLoad, rather
/// than as an npm plugin: it's one StoreKit call, and the file is already
/// in the App target, so there's no Xcode project change to make.
///
/// Apple decides whether the prompt actually appears (at most three times
/// a year per person, never again once they've rated this version), so
/// this resolves either way and never reports whether anything showed.
@objc(AppReviewPlugin)
public class AppReviewPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AppReviewPlugin"
    public let jsName = "AppReview"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "requestReview", returnType: CAPPluginReturnPromise)
    ]

    @objc func requestReview(_ call: CAPPluginCall) {
        Task { @MainActor in
            let scene = UIApplication.shared.connectedScenes
                .first { $0.activationState == .foregroundActive } as? UIWindowScene
            if let scene = scene {
                if #available(iOS 16.0, *) {
                    AppStore.requestReview(in: scene)
                } else {
                    SKStoreReviewController.requestReview(in: scene)
                }
            }
            call.resolve()
        }
    }
}

/// Points packs through Apple's in-app purchase (StoreKit 2), called from
/// src/lib/native/points-store.ts. Every purchase carries the buyer's
/// SORZA user id as its appAccountToken; the server looks the transaction
/// up with Apple and checks that token before crediting any points.
///
/// A transaction is only finished after the server has credited it, so a
/// purchase interrupted between Apple and SORZA (the app closed, no
/// signal) stays unfinished and is picked up by `unfinished` next time.
@objc(PointsStorePlugin)
public class PointsStorePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PointsStorePlugin"
    public let jsName = "PointsStore"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "products", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unfinished", returnType: CAPPluginReturnPromise)
    ]

    /// Purchases made this session, so `finish` can close one directly
    /// instead of searching Apple's list of unfinished transactions.
    private var purchased: [UInt64: Transaction] = [:]

    /// The packs' localized prices, as the App Store shows them.
    @objc func products(_ call: CAPPluginCall) {
        let ids = call.getArray("ids", String.self) ?? []
        Task {
            do {
                let products = try await Product.products(for: ids)
                call.resolve(["products": products.map { ["id": $0.id, "displayPrice": $0.displayPrice] }])
            } catch {
                call.reject("Couldn't load the App Store prices.")
            }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let productId = call.getString("productId"),
              let token = call.getString("accountToken"),
              let account = UUID(uuidString: token) else {
            call.reject("Missing product or account.")
            return
        }
        Task {
            do {
                guard let product = try await Product.products(for: [productId]).first else {
                    call.reject("That pack isn't available right now.")
                    return
                }
                let result = try await product.purchase(options: [.appAccountToken(account)])
                switch result {
                case .success(let verification):
                    switch verification {
                    case .verified(let transaction):
                        self.purchased[transaction.id] = transaction
                        call.resolve(["status": "purchased", "transactionId": String(transaction.id)])
                    case .unverified:
                        call.reject("The App Store couldn't verify that purchase.")
                    }
                case .userCancelled:
                    call.resolve(["status": "cancelled"])
                case .pending:
                    // Waiting on Ask to Buy or a payment check; it arrives
                    // later through `unfinished`.
                    call.resolve(["status": "pending"])
                @unknown default:
                    call.resolve(["status": "cancelled"])
                }
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    /// Called once the server has credited the points.
    @objc func finish(_ call: CAPPluginCall) {
        guard let idString = call.getString("transactionId"), let id = UInt64(idString) else {
            call.reject("Missing transaction.")
            return
        }
        Task {
            if let transaction = self.purchased.removeValue(forKey: id) {
                await transaction.finish()
                call.resolve()
                return
            }
            for await result in Transaction.unfinished {
                if case .verified(let transaction) = result, transaction.id == id {
                    await transaction.finish()
                    break
                }
            }
            call.resolve()
        }
    }

    /// Points purchases the server hasn't confirmed yet.
    @objc func unfinished(_ call: CAPPluginCall) {
        Task {
            var ids: [String] = []
            for await result in Transaction.unfinished {
                if case .verified(let transaction) = result, transaction.productType == .consumable {
                    ids.append(String(transaction.id))
                }
            }
            call.resolve(["transactionIds": ids])
        }
    }
}

/// "Post to TikTok" (src/lib/native/tiktok-share.ts): TikTok doesn't list
/// itself in the iOS share sheet, so this saves the build's score card to
/// Photos and hands it to TikTok through TikTok's Share Kit, which opens
/// TikTok's editor with the card already in it. If Share Kit can't start
/// (an old TikTok, the app not yet approved for this account), it falls
/// back to just opening TikTok, where the card is the newest photo.
/// Asks only for add-only Photos access: it never reads the library.
/// Resolves { saved, opened, direct } and never rejects for a refusal, so
/// the web side can say exactly what happened.
@objc(TikTokSharePlugin)
public class TikTokSharePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TikTokSharePlugin"
    public let jsName = "TikTokShare"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "saveAndOpen", returnType: CAPPluginReturnPromise)
    ]

    /// TikTok's app schemes, global build first.
    private let schemes = ["snssdk1233://", "tiktok://", "snssdk1180://"]

    /// Where TikTok sends people back after posting. A universal link
    /// (applinks:sorza.net, limited to this path by the site's
    /// apple-app-site-association), so it opens this app; if it ever opens
    /// in Safari instead, that page bounces back to the app.
    private static let redirectURI = "https://sorza.net/tiktok-return"

    /// The SDK only holds its request weakly: kept here until TikTok
    /// answers, or the next share replaces it.
    private var pendingShare: TikTokShareRequest?

    @objc func saveAndOpen(_ call: CAPPluginCall) {
        guard let raw = call.getString("url"), let url = URL(string: raw), url.scheme == "https" else {
            call.reject("A card URL is required.")
            return
        }
        Task {
            guard let fetched = try? await URLSession.shared.data(from: url),
                  (fetched.1 as? HTTPURLResponse)?.statusCode == 200,
                  let image = UIImage(data: fetched.0) else {
                call.resolve(["saved": false, "opened": false, "reason": "download"])
                return
            }
            let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
            guard status == .authorized || status == .limited else {
                call.resolve(["saved": false, "opened": false, "reason": "photos"])
                return
            }
            var localIdentifier: String?
            do {
                try await PHPhotoLibrary.shared().performChanges {
                    let request = PHAssetChangeRequest.creationRequestForAsset(from: image)
                    localIdentifier = request.placeholderForCreatedAsset?.localIdentifier
                }
            } catch {
                call.resolve(["saved": false, "opened": false, "reason": "save"])
                return
            }
            if let id = localIdentifier, await self.shareThroughTikTok(id) {
                call.resolve(["saved": true, "opened": true, "direct": true])
                return
            }
            let opened = await self.openTikTok()
            call.resolve(["saved": true, "opened": opened, "direct": false])
        }
    }

    /// Hands the saved card to TikTok's editor. False when TikTok isn't
    /// installed (checked first: the SDK would otherwise show its own App
    /// Store page) or the SDK couldn't start the share.
    @MainActor private func shareThroughTikTok(_ localIdentifier: String) async -> Bool {
        let installed = schemes.contains { scheme in
            guard let url = URL(string: scheme) else { return false }
            return UIApplication.shared.canOpenURL(url)
        }
        guard installed else { return false }
        let request = TikTokShareRequest(
            localIdentifiers: [localIdentifier],
            mediaType: .image,
            redirectURI: Self.redirectURI
        )
        pendingShare = request
        let started = request.send { [weak self] _ in
            // Posted, saved as a draft or cancelled: SORZA does the same
            // either way (the points are for reaching TikTok), so the
            // answer only releases the request.
            self?.pendingShare = nil
        }
        if !started { pendingShare = nil }
        return started
    }

    @MainActor private func openTikTok() async -> Bool {
        for scheme in schemes {
            guard let url = URL(string: scheme) else { continue }
            if await UIApplication.shared.open(url) { return true }
        }
        return false
    }
}

/// Native-scrollview tweaks that make the wrapped WebView read as an app
/// instead of a browser tab:
/// - Disables rubber-band bounce (an overscroll past the top/bottom would
///   otherwise reveal blank canvas beyond the page — CSS's
///   overscroll-behavior doesn't reliably suppress this inside WKWebView).
/// - Hides the scroll indicator — the thin line on the right edge is a
///   correct, standard iOS scroll cue in general, but reads as "browser
///   scrollbar" specifically in this always-full-height single-page layout.
///
/// Also retries a stalled initial load — see scheduleStallCheck() below.
/// Since capacitor.config.ts points this app at a real remote URL rather
/// than bundling its own pages, EVERY launch is a real network request
/// before anything at all can appear, unlike a normal native app that
/// already has its UI on disk. A cold launch racing against the network
/// not being ready yet (radio still waking up, a Wi-Fi/cellular handoff
/// mid-flight) is a real, reported condition here — "can't connect" right
/// at launch — and stock Capacitor has no retry of its own for it; a
/// failed or stuck load just sits there.
///
/// This deliberately does NOT hook WKNavigationDelegate. An earlier version
/// tried overriding webView(_:didFailProvisionalNavigation:withError:) etc.
/// on this class, on the assumption CAPBridgeViewController implements
/// those as overridable methods — it does not (Capacitor conforms to
/// WKNavigationDelegate some other way; the compiler rejected `override`
/// outright and `webView` here resolves to the WKWebView? property, not a
/// method). Reaching further to make this class the navigationDelegate
/// itself would risk swallowing whatever Capacitor's own delegate does to
/// run its JS bridge — wrong in a way that fails silently at runtime
/// instead of at compile time, and worse than the bug being fixed. Polling
/// the public, KVO-free `isLoading` property instead is fully additive: it
/// cannot change what Capacitor itself observes or does with the webview.
/// Tells the home screen widget (the SorzaWidget extension) which car to
/// show, called from src/lib/native/home-widget.ts on app open. The car
/// id and the site's address go into the App Group both targets share;
/// the widget fetches the car's score and rank itself. A nil car (signed
/// out, or no cars yet) makes the widget invite them to add one.
@objc(HomeWidgetPlugin)
public class HomeWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HomeWidgetPlugin"
    public let jsName = "HomeWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setCar", returnType: CAPPluginReturnPromise)
    ]

    static let appGroup = "group.com.sorza.app"

    /// The app tells the widget which cars it can show (vehicleIds, in
    /// flip order) and which to start on (vehicleId). A car the person
    /// flipped to on the widget is kept as long as it's still theirs.
    @objc func setCar(_ call: CAPPluginCall) {
        guard let defaults = UserDefaults(suiteName: HomeWidgetPlugin.appGroup) else {
            call.resolve()
            return
        }
        let suggested = call.getString("vehicleId")
        var ids = (call.getArray("vehicleIds") ?? []).compactMap { $0 as? String }
        if ids.isEmpty, let suggested { ids = [suggested] }
        let current = defaults.string(forKey: "vehicleId")
        let shown: String? = current.flatMap { ids.contains($0) ? $0 : nil } ?? suggested ?? ids.first
        defaults.set(ids, forKey: "vehicleIds")
        defaults.set(shown, forKey: "vehicleId")
        if let site = call.getString("siteUrl"), site.hasPrefix("https://") {
            defaults.set(site, forKey: "siteUrl")
        }
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}

class MainViewController: CAPBridgeViewController {
    private static let retryURL = URL(string: "https://sorza.net")
    // Checked at 4s, 8s, 12s: long enough that a real but slow load isn't
    // punished on the first check, short enough that a genuinely stuck
    // launch doesn't leave someone staring at a blank screen for long.
    private static let stallCheckDelaysSeconds: [Double] = [4, 8, 12]

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(AppReviewPlugin())
        bridge?.registerPluginInstance(PointsStorePlugin())
        bridge?.registerPluginInstance(TikTokSharePlugin())
        bridge?.registerPluginInstance(HomeWidgetPlugin())
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        webView?.scrollView.bounces = false
        webView?.scrollView.alwaysBounceVertical = false
        webView?.scrollView.alwaysBounceHorizontal = false
        webView?.scrollView.showsVerticalScrollIndicator = false
        webView?.scrollView.showsHorizontalScrollIndicator = false
        scheduleStallChecks()
    }

    private func scheduleStallChecks() {
        for delay in Self.stallCheckDelaysSeconds {
            DispatchQueue.main.asyncAfter(deadline: .now() + delay) { [weak self] in
                self?.retryIfStillStuck()
            }
        }
    }

    /// Set once a SORZA page has been seen on screen; the remaining stall
    /// checks then do nothing.
    private var pageIsUp = false

    /// "Stuck" means the launch load is still in flight AND no SORZA page
    /// has appeared yet: the web view is still on its blank start document.
    /// isLoading alone isn't enough. It stays true until the page's load
    /// event, which on a slow connection comes many seconds after the page
    /// is up and in use (images, the feed's media). Retrying on isLoading
    /// alone reloaded the root, throwing people back onto the Feed from
    /// wherever they had tapped to, and the new load was usually still
    /// loading at the next check, so it could happen two or three times in
    /// a row (the perf probe shows two or three page boots seconds apart
    /// right after a cold open). A load that already finished, or a page
    /// that's up, is never touched.
    private func retryIfStillStuck() {
        guard !pageIsUp, let webView = webView, webView.isLoading else { return }
        let probe = "location.protocol === 'https:' && !!document.body && document.body.childElementCount > 0"
        webView.evaluateJavaScript(probe) { [weak self] result, _ in
            guard let self = self else { return }
            if (result as? Bool) == true {
                self.pageIsUp = true
                return
            }
            guard let webView = self.webView, webView.isLoading, let url = Self.retryURL else { return }
            webView.load(URLRequest(url: url))
        }
    }
}
