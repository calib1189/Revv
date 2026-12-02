import UIKit
import Capacitor
import TikTokOpenSDKCore

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        // MainViewController, not the bare CAPBridgeViewController — this
        // was the bug. Main.storyboard names MainViewController as the
        // scene's initial view controller, but a UISceneDelegate that
        // implements willConnectTo(_:) and sets window.rootViewController
        // itself (as this one does) takes over entirely; the storyboard's
        // own choice of class is never consulted once that happens. Every
        // customization in MainViewController.swift — disabling
        // rubber-band bounce, hiding the scroll indicator, the retry
        // behavior added below — was silently dead code until this line
        // named the right class explicitly.
        window?.rootViewController = MainViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    // TikTok's answer to a Share Kit post (TikTokSharePlugin) comes back
    // as a link; the SDK takes the ones that are its own, and everything
    // else goes to Capacitor as before.
    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        let rest = URLContexts.filter { !TikTokURLHandler.handleOpenURL($0.url) }
        guard !rest.isEmpty else { return }
        SceneDelegateProxy.shared.scene(scene, openURLContexts: rest)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        if TikTokURLHandler.handleOpenURL(userActivity.webpageURL) { return }
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
