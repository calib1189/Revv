import AppIntents
import SwiftUI
import Vision
import WidgetKit

// The SORZA home screen and lock screen widget: your car, its SORZA
// score, tier and place on the leaderboard.
//
// The app tells it which car (HomeWidgetPlugin in MainViewController.swift
// writes the car id into the shared App Group); the widget fetches that
// car's details from /api/widget/car/[id] on its own schedule, already
// formatted by src/lib/widget/car.ts. The last good answer and photo are
// kept in the App Group, so a phone with no signal still shows the car.
//
// Interactive on iOS 17: with more than one car, a button flips to the
// next one (NextCarIntent) without opening the app. The score ring and
// rank open the leaderboard; anywhere else opens the car.
//
// This target is added to the Xcode project at build time by
// scripts/ios/add-widget-target.rb (run in the iOS TestFlight workflow).

private let appGroup = "group.com.sorza.app"
private let refreshMinutes = 30.0

// MARK: - Data

struct WidgetCar: Codable {
    let vehicleId: String
    let title: String
    let subtitle: String
    let username: String
    let photoUrl: String?
    let score: String?
    let tier: String?
    let tierColor: String?
    let rank: Int?
    let movement: String?
    let nextTier: String?
    let progress: Double?
    let fill: Double?
    let subscores: [Subscore]?

    struct Subscore: Codable, Hashable {
        let label: String
        let value: Int
    }
}

/// The car's photo, with where the car is in it (0–1 of the image, from
/// the top left) when Vision found it.
struct CarImage {
    let image: UIImage
    let focus: CGRect?
}

enum CarState {
    /// Signed out, or no car yet.
    case noCar
    case car(WidgetCar, CarImage?, CarPosition)
}

struct CarEntry: TimelineEntry {
    let date: Date
    let state: CarState
}

/// Everything is saved per car, so flipping between cars shows each one
/// straight away from what was saved last time.
private enum Store {
    static var defaults: UserDefaults? { UserDefaults(suiteName: appGroup) }

    static var vehicleIds: [String] { defaults?.stringArray(forKey: "vehicleIds") ?? [] }
    static var vehicleId: String? { defaults?.string(forKey: "vehicleId") }

    static func photoFile(_ id: String) -> URL? {
        FileManager.default
            .containerURL(forSecurityApplicationGroupIdentifier: appGroup)?
            .appendingPathComponent("widget-photo-\(id).jpg")
    }

    static func savedCar(_ id: String) -> WidgetCar? {
        guard let data = defaults?.data(forKey: "car-\(id)") else { return nil }
        return try? JSONDecoder().decode(WidgetCar.self, from: data)
    }

    /// When this car's details were last fetched.
    static func fetchedAt(_ id: String) -> Date? {
        defaults?.object(forKey: "fetchedAt-\(id)") as? Date
    }

    static func savedPhoto(for car: WidgetCar) -> CarImage? {
        let id = car.vehicleId
        guard car.photoUrl != nil,
              defaults?.string(forKey: "photoUrl-\(id)") == car.photoUrl,
              let file = photoFile(id),
              let data = try? Data(contentsOf: file),
              let image = UIImage(data: data) else { return nil }
        var focus: CGRect?
        if let box = defaults?.array(forKey: "photoFocus-\(id)") as? [Double], box.count == 4 {
            focus = CGRect(x: box[0], y: box[1], width: box[2], height: box[3])
        }
        return CarImage(image: image, focus: focus)
    }

    static func save(car: WidgetCar, data: Data) {
        defaults?.set(data, forKey: "car-\(car.vehicleId)")
        defaults?.set(Date(), forKey: "fetchedAt-\(car.vehicleId)")
    }

    static func save(photo: Data, for car: WidgetCar, url: String, focus: CGRect?) {
        let id = car.vehicleId
        guard let file = photoFile(id) else { return }
        try? photo.write(to: file, options: .atomic)
        defaults?.set(url, forKey: "photoUrl-\(id)")
        if let focus {
            defaults?.set([focus.minX, focus.minY, focus.width, focus.height].map { Double($0) }, forKey: "photoFocus-\(id)")
        } else {
            defaults?.removeObject(forKey: "photoFocus-\(id)")
        }
    }

    /// Moves the widget on to the person's next car, wrapping round.
    static func showNextCar() {
        let ids = vehicleIds
        guard ids.count > 1 else { return }
        let index = vehicleId.flatMap { ids.firstIndex(of: $0) } ?? -1
        defaults?.set(ids[(index + 1) % ids.count], forKey: "vehicleId")
    }
}

/// Small enough to sit well inside the widget's memory limit.
private func downscaled(_ image: UIImage, maxWidth: CGFloat = 700) -> UIImage {
    guard image.size.width > maxWidth else { return image }
    let size = CGSize(width: maxWidth, height: image.size.height * maxWidth / image.size.width)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    return UIGraphicsImageRenderer(size: size, format: format).image { _ in
        image.draw(in: CGRect(origin: .zero, size: size))
    }
}

/// Where the car is in the photo, found once when the photo is saved:
/// Apple's on-device saliency detection, which picks out the main
/// subject. Small specks (a sign, a cone) are ignored; what's left is
/// joined into one box. Nil when it finds nothing, and the photo is then
/// simply centred.
private func findCar(in image: UIImage) -> CGRect? {
    guard let cgImage = image.cgImage else { return nil }
    let request = VNGenerateObjectnessBasedSaliencyImageRequest()
    try? VNImageRequestHandler(cgImage: cgImage, options: [:]).perform([request])
    guard let objects = request.results?.first?.salientObjects else { return nil }
    let boxes = objects.map(\.boundingBox).filter { $0.width * $0.height >= 0.02 }
    guard var box = boxes.first else { return nil }
    for other in boxes.dropFirst() { box = box.union(other) }
    // Vision measures from the bottom left; the views from the top left.
    return CGRect(x: box.minX, y: 1 - box.maxY, width: box.width, height: box.height)
}

/// A car fetched this recently is shown as saved, with no network call:
/// that's what makes flipping between cars instant.
private let freshFor: TimeInterval = 10 * 60

private func loadState() async -> CarState {
    guard let defaults = Store.defaults,
          let vehicleId = Store.vehicleId else { return .noCar }
    let site = defaults.string(forKey: "siteUrl") ?? "https://sorza.net"

    var car = Store.savedCar(vehicleId)
    let fresh = Store.fetchedAt(vehicleId).map { Date().timeIntervalSince($0) < freshFor } ?? false
    if !fresh || car == nil, let url = URL(string: "\(site)/api/widget/car/\(vehicleId)") {
        var request = URLRequest(url: url, timeoutInterval: 12)
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let result = try? await URLSession.shared.data(for: request),
           (result.1 as? HTTPURLResponse)?.statusCode == 200,
           let latest = try? JSONDecoder().decode(WidgetCar.self, from: result.0),
           latest.vehicleId == vehicleId {
            car = latest
            Store.save(car: latest, data: result.0)
        }
    }
    guard let car else { return .noCar }

    var photo = Store.savedPhoto(for: car)
    if photo == nil, let photoUrl = car.photoUrl, let url = URL(string: photoUrl) {
        var request = URLRequest(url: url, timeoutInterval: 12)
        request.setValue("image/jpeg,image/png,image/*", forHTTPHeaderField: "Accept")
        if let result = try? await URLSession.shared.data(for: request),
           (result.1 as? HTTPURLResponse)?.statusCode == 200,
           let image = UIImage(data: result.0) {
            let small = downscaled(image)
            let focus = findCar(in: small)
            photo = CarImage(image: small, focus: focus)
            if let jpeg = small.jpegData(compressionQuality: 0.8) {
                Store.save(photo: jpeg, for: car, url: photoUrl, focus: focus)
            }
        }
    }
    return .car(car, photo, CarPosition.current)
}

/// Which of the person's cars is showing, for the flip button.
struct CarPosition {
    let index: Int
    let count: Int

    static var current: CarPosition {
        let ids = Store.vehicleIds
        let index = Store.vehicleId.flatMap { ids.firstIndex(of: $0) } ?? 0
        return CarPosition(index: index, count: max(ids.count, 1))
    }
}

/// The flip button: on to the person's next car, without opening the app.
@available(iOS 17.0, *)
struct NextCarIntent: AppIntent {
    static var title: LocalizedStringResource = "Next car"
    static var description = IntentDescription("Show your next car on the SORZA widget.")

    func perform() async throws -> some IntentResult {
        Store.showNextCar()
        return .result()
    }
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> CarEntry {
        CarEntry(date: Date(), state: .car(.sample, nil, CarPosition(index: 0, count: 1)))
    }

    func getSnapshot(in context: Context, completion: @escaping (CarEntry) -> Void) {
        if context.isPreview {
            // The widget gallery: show their real car if it's saved,
            // otherwise the sample.
            if let id = Store.vehicleId, let car = Store.savedCar(id) {
                completion(CarEntry(date: Date(), state: .car(car, Store.savedPhoto(for: car), .current)))
            } else {
                completion(placeholder(in: context))
            }
            return
        }
        Task { completion(CarEntry(date: Date(), state: await loadState())) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<CarEntry>) -> Void) {
        Task {
            let entry = CarEntry(date: Date(), state: await loadState())
            let next = Date().addingTimeInterval(refreshMinutes * 60)
            completion(Timeline(entries: [entry], policy: .after(next)))
        }
    }
}

extension WidgetCar {
    static let sample = WidgetCar(
        vehicleId: "",
        title: "Your car",
        subtitle: "Rated by SORZA",
        username: "you",
        photoUrl: nil,
        score: "88.40",
        tier: "Emerald",
        tierColor: "#5be3a9",
        rank: 24,
        movement: "▲3",
        nextTier: "1.60 to Diamond",
        progress: 0.68,
        fill: 0.884,
        subscores: [
            .init(label: "Appearance", value: 91),
            .init(label: "Performance", value: 84),
            .init(label: "Fitment", value: 88),
            .init(label: "Interior", value: 72),
            .init(label: "Modifications", value: 86),
        ]
    )
}

// MARK: - Look

extension Color {
    init(hex: String?, fallback: Color = .white) {
        guard let hex, hex.hasPrefix("#"), hex.count == 7, let value = UInt32(hex.dropFirst(), radix: 16) else {
            self = fallback
            return
        }
        self.init(
            red: Double((value >> 16) & 0xff) / 255,
            green: Double((value >> 8) & 0xff) / 255,
            blue: Double(value & 0xff) / 255
        )
    }
}

private let ground = Color(red: 0.043, green: 0.043, blue: 0.051)
private let brand = Color(red: 1, green: 0.27, blue: 0.2)

private func deepLink(_ car: WidgetCar?) -> URL? {
    guard let car, !car.vehicleId.isEmpty else { return URL(string: "sorza://garage") }
    return URL(string: "sorza://garage?id=\(car.vehicleId)")
}

private let leaderboardLink = URL(string: "sorza://leaderboard")!

extension WidgetCar {
    var tint: Color { Color(hex: tierColor) }
}

/// Opens the leaderboard when tapped. Only used on the medium and large
/// widgets: iOS makes a small widget one tap target.
struct LeaderboardLink<Content: View>: View {
    @ViewBuilder let content: Content
    var body: some View {
        Link(destination: leaderboardLink) { content }
    }
}

/// "2/3 ›": flips to the person's next car. Only with more than one car,
/// and only on iOS 17, where widgets can have buttons.
struct NextCarButton: View {
    let position: CarPosition
    var body: some View {
        if position.count > 1 {
            if #available(iOS 17.0, *) {
                Button(intent: NextCarIntent()) {
                    HStack(spacing: 3) {
                        Text("\(position.index + 1)/\(position.count)")
                            .font(.system(size: 10, weight: .bold))
                            .monospacedDigit()
                        Image(systemName: "chevron.right")
                            .font(.system(size: 8, weight: .heavy))
                    }
                    .foregroundStyle(.white)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(.black.opacity(0.55), in: Capsule())
                    .overlay(Capsule().stroke(.white.opacity(0.2), lineWidth: 0.5))
                    .contentShape(Capsule())
                }
                .buttonStyle(.plain)
            }
        }
    }
}

/// The part of a widget the car should sit in: what's left once the
/// text, ring or score card is drawn over the photo. Fractions of the
/// widget, from the top left.
struct ClearArea {
    var x0: CGFloat = 0, x1: CGFloat = 1, y0: CGFloat = 0, y1: CGFloat = 1
    static let whole = ClearArea()
}

/// How big to draw the photo and where, so the car lands in the middle of
/// the clear area. The photo always covers the whole widget (no edge ever
/// shows). Beyond that it zooms in, up to 1.6x, for two reasons: so a car
/// that's small in the shot fills about 85% of the clear area, and so
/// there's room to slide the car into the clear area at all. It never
/// zooms so far that any of the car is cut off by the widget's edge.
func photoLayout(image: CGSize, focus: CGRect?, in box: CGSize, clear: ClearArea) -> (size: CGSize, offset: CGPoint) {
    guard image.width > 0, image.height > 0, box.width > 0, box.height > 0 else { return (box, .zero) }
    let cover = max(box.width / image.width, box.height / image.height)
    let target = CGPoint(x: box.width * (clear.x0 + clear.x1) / 2, y: box.height * (clear.y0 + clear.y1) / 2)
    var center = CGPoint(x: 0.5, y: 0.5)
    var scale = cover
    if let focus, focus.width > 0, focus.height > 0 {
        center = CGPoint(x: min(max(focus.midX, 0), 1), y: min(max(focus.midY, 0), 1))
        let carW = focus.width * image.width
        let carH = focus.height * image.height
        let clearW = box.width * (clear.x1 - clear.x0)
        let clearH = box.height * (clear.y1 - clear.y0)
        // The car at 85% of the clear area.
        let fill = min(clearW * 0.85 / carW, clearH * 0.85 / carH)
        // Room to move the car's centre onto the target.
        let roomX = center.x < 1 && center.x > 0
            ? max((box.width - target.x) / ((1 - center.x) * image.width), target.x / (center.x * image.width))
            : cover
        let roomY = center.y < 1 && center.y > 0
            ? max((box.height - target.y) / ((1 - center.y) * image.height), target.y / (center.y * image.height))
            : cover
        // The whole car still inside the widget.
        let fits = min(box.width / carW, box.height / carH)
        let ceiling = min(cover * 1.6, max(cover, fits))
        scale = min(max(cover, fill, roomX, roomY), ceiling)
    }
    let size = CGSize(width: image.width * scale, height: image.height * scale)
    let x = min(0, max(box.width - size.width, target.x - center.x * size.width))
    let y = min(0, max(box.height - size.height, target.y - center.y * size.height))
    return (size, CGPoint(x: x, y: y))
}

/// The photo framed on the car (photoLayout), or a quiet dark fill
/// without one.
struct CarPhoto: View {
    let photo: CarImage?
    var clear: ClearArea = .whole
    var body: some View {
        GeometryReader { geo in
            if let photo {
                let layout = photoLayout(image: photo.image.size, focus: photo.focus, in: geo.size, clear: clear)
                Image(uiImage: photo.image)
                    .resizable()
                    .frame(width: layout.size.width, height: layout.size.height)
                    .offset(x: layout.offset.x, y: layout.offset.y)
                    .frame(width: geo.size.width, height: geo.size.height, alignment: .topLeading)
                    .clipped()
            } else {
                LinearGradient(colors: [Color(white: 0.16), ground], startPoint: .top, endPoint: .bottom)
            }
        }
    }
}

/// One soft scrim along the bottom, just enough for white text to read
/// over any photo. Nothing fades sideways: the car is the picture.
struct BottomScrim: View {
    var from: CGFloat = 0.45
    var body: some View {
        LinearGradient(
            stops: [.init(color: .clear, location: from), .init(color: .black.opacity(0.72), location: 1)],
            startPoint: .top,
            endPoint: .bottom
        )
    }
}

/// The solid card the numbers sit on.
struct ScoreCard<Content: View>: View {
    @ViewBuilder let content: Content
    var body: some View {
        content
            .padding(12)
            .background(ground.opacity(0.8), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(.white.opacity(0.1), lineWidth: 0.5))
    }
}

extension View {
    func textOnPhoto() -> some View { shadow(color: .black.opacity(0.55), radius: 3, y: 1) }
}

/// The real SORZA wordmark (SorzaWordmark.png, rendered from the same
/// SVG the posters and cards use), white with the red A accent.
struct Wordmark: View {
    var height: CGFloat = 7.5
    var body: some View {
        if let image = UIImage(named: "SorzaWordmark") {
            Image(uiImage: image)
                .resizable()
                .interpolation(.high)
                .scaledToFit()
                .frame(height: height)
                .textOnPhoto()
        } else {
            Text("SORZA")
                .font(.system(size: 9, weight: .black))
                .tracking(1.8)
                .foregroundStyle(.white)
                .textOnPhoto()
        }
    }
}

private func movementColor(_ movement: String) -> Color {
    movement.hasPrefix("▼") ? Color(red: 1, green: 0.45, blue: 0.42) : Color(red: 0.37, green: 0.89, blue: 0.6)
}

struct RankChip: View {
    let car: WidgetCar
    var body: some View {
        if let rank = car.rank {
            HStack(spacing: 3) {
                Text("#\(rank)").font(.system(size: 11, weight: .bold)).monospacedDigit()
                if let movement = car.movement {
                    Text(movement).font(.system(size: 9, weight: .bold)).foregroundStyle(movementColor(movement))
                }
            }
            .foregroundStyle(.white)
            .padding(.horizontal, 7)
            .padding(.vertical, 2.5)
            .background(.black.opacity(0.55), in: Capsule())
            .overlay(Capsule().stroke(.white.opacity(0.2), lineWidth: 0.5))
        }
    }
}

struct TierLabel: View {
    let car: WidgetCar
    var body: some View {
        if let tier = car.tier {
            HStack(spacing: 4) {
                Circle().fill(car.tint).frame(width: 5, height: 5)
                Text(tier.uppercased())
                    .font(.system(size: 9, weight: .black))
                    .tracking(1.3)
            }
            .foregroundStyle(car.tint)
        } else {
            Text("TAP TO RATE")
                .font(.system(size: 9, weight: .black))
                .tracking(1.3)
                .foregroundStyle(brand)
        }
    }
}

struct ScoreText: View {
    let car: WidgetCar
    let size: CGFloat
    var body: some View {
        Text(car.score ?? "Not rated")
            .font(.system(size: car.score == nil ? size * 0.6 : size, weight: .bold))
            .monospacedDigit()
            .tracking(car.score == nil ? 0 : -1)
            .foregroundStyle(.white)
            .lineLimit(1)
            .minimumScaleFactor(0.6)
    }
}

/// How far through the tier the car is, in the tier's colour.
struct TierBar: View {
    let car: WidgetCar
    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(.white.opacity(0.15))
                Capsule().fill(car.tint).frame(width: max(3, geo.size.width * CGFloat(car.progress ?? 0)))
            }
        }
        .frame(height: 3)
        .opacity(car.score == nil ? 0 : 1)
    }
}

struct SmallCarView: View {
    let car: WidgetCar
    let photo: CarImage?
    let position: CarPosition
    var body: some View {
        ZStack {
            CarPhoto(photo: photo, clear: ClearArea(y1: 0.72))
            BottomScrim(from: 0.45)
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Wordmark()
                    Spacer(minLength: 4)
                    RankChip(car: car)
                }
                Spacer(minLength: 0)
                ScoreText(car: car, size: 32).textOnPhoto()
                HStack(alignment: .center) {
                    TierLabel(car: car).textOnPhoto()
                    Spacer(minLength: 4)
                    NextCarButton(position: position)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(12)
        }
    }
}

/// The app's score ring (Pulse): the tier's colour, filled to the score
/// out of 100 (a full ring is a perfect 100), the rest a faint track,
/// with the score inside in the same colour. It sits straight on the
/// photo, on a soft shadow so it reads over a bright one.
struct ScoreRing: View {
    let car: WidgetCar
    var body: some View {
        GeometryReader { geo in
            let size = min(geo.size.width, geo.size.height)
            let line = size * 0.067
            ZStack {
                Circle().stroke(.white.opacity(0.25), lineWidth: line)
                if car.score != nil {
                    Circle()
                        .trim(from: 0, to: CGFloat(max(0.02, car.fill ?? 0)))
                        .stroke(car.tint, style: StrokeStyle(lineWidth: line, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                }
                VStack(spacing: 3) {
                    Text(car.score ?? "Not rated")
                        .font(.system(size: car.score == nil ? size * 0.13 : size * 0.22, weight: .bold))
                        .monospacedDigit()
                        .tracking(-0.8)
                        .foregroundStyle(car.score == nil ? .white : car.tint)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                    Text((car.tier ?? "TAP TO RATE").uppercased())
                        .font(.system(size: 8, weight: .black))
                        .tracking(1.3)
                        .foregroundStyle(car.tier == nil ? brand : .white.opacity(0.6))
                }
                .padding(line * 1.6)
            }
            .shadow(color: .black.opacity(0.6), radius: 6)
            .padding(line / 2)
            .frame(width: size, height: size)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }
}

struct MediumCarView: View {
    let car: WidgetCar
    let photo: CarImage?
    let position: CarPosition
    var body: some View {
        ZStack {
            CarPhoto(photo: photo, clear: ClearArea(x1: 0.58))
            BottomScrim(from: 0.5)
            HStack(spacing: 8) {
                VStack(alignment: .leading, spacing: 1) {
                    HStack {
                        Wordmark()
                        Spacer(minLength: 4)
                        LeaderboardLink { RankChip(car: car) }
                    }
                    Spacer(minLength: 0)
                    NextCarButton(position: position)
                        .padding(.bottom, 5)
                    Text(car.title)
                        .font(.system(size: 16, weight: .bold))
                        .foregroundStyle(.white)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                        .textOnPhoto()
                    Text("@\(car.username)")
                        .font(.system(size: 10.5, weight: .medium))
                        .foregroundStyle(.white.opacity(0.75))
                        .lineLimit(1)
                        .textOnPhoto()
                }
                .padding(6)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)

                LeaderboardLink { ScoreRing(car: car) }
                    .padding(4)
                    .frame(width: 138)
                    .frame(maxHeight: .infinity)
            }
            .padding(10)
        }
    }
}

struct LargeCarView: View {
    let car: WidgetCar
    let photo: CarImage?
    let position: CarPosition
    var body: some View {
        ZStack {
            CarPhoto(photo: photo, clear: ClearArea(y1: 0.52))
            BottomScrim(from: 0.3)
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 6) {
                    Wordmark()
                    Spacer(minLength: 4)
                    NextCarButton(position: position)
                    LeaderboardLink { RankChip(car: car) }
                }
                .padding(6)
                Spacer(minLength: 0)
                VStack(alignment: .leading, spacing: 1) {
                    Text(car.title)
                        .font(.system(size: 18, weight: .bold))
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    Text("\(car.subtitle) · @\(car.username)")
                        .font(.system(size: 11, weight: .medium))
                        .foregroundStyle(.white.opacity(0.75))
                        .lineLimit(1)
                }
                .textOnPhoto()
                .padding(.horizontal, 6)
                .padding(.bottom, 8)

                ScoreCard {
                    HStack(alignment: .top, spacing: 16) {
                        VStack(alignment: .leading, spacing: 6) {
                            LeaderboardLink { ScoreText(car: car, size: 34) }
                            TierLabel(car: car)
                            Spacer(minLength: 0)
                            TierBar(car: car)
                            if car.score != nil {
                                Text(car.nextTier ?? "Top tier")
                                    .font(.system(size: 9, weight: .semibold))
                                    .foregroundStyle(.white.opacity(0.55))
                                    .lineLimit(1)
                            }
                        }
                        .frame(width: 104, alignment: .leading)
                        VStack(spacing: 7) {
                            ForEach(car.subscores ?? [], id: \.self) { sub in
                                HStack(spacing: 8) {
                                    Text(sub.label)
                                        .font(.system(size: 10, weight: .semibold))
                                        .foregroundStyle(.white.opacity(0.7))
                                        .lineLimit(1)
                                        .frame(width: 74, alignment: .leading)
                                    GeometryReader { geo in
                                        ZStack(alignment: .leading) {
                                            Capsule().fill(.white.opacity(0.12))
                                            Capsule()
                                                .fill(car.tint)
                                                .frame(width: geo.size.width * CGFloat(min(100, max(0, sub.value))) / 100)
                                        }
                                    }
                                    .frame(height: 3)
                                    Text("\(sub.value)")
                                        .font(.system(size: 10, weight: .bold))
                                        .monospacedDigit()
                                        .foregroundStyle(.white)
                                        .frame(width: 18, alignment: .trailing)
                                }
                            }
                        }
                    }
                    .frame(height: 96)
                }
            }
            .padding(10)
        }
    }
}

struct NoCarView: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Wordmark()
            Spacer(minLength: 0)
            Text("Add your car")
                .font(.system(size: 17, weight: .bold))
                .foregroundStyle(.white)
            Text("Open SORZA and get it rated.")
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(.white.opacity(0.65))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .padding(14)
        .background(
            RadialGradient(colors: [brand.opacity(0.25), .clear], center: .topTrailing, startRadius: 0, endRadius: 220)
        )
    }
}

// Lock screen.

struct RectangularView: View {
    let state: CarState
    var body: some View {
        switch state {
        case .noCar:
            VStack(alignment: .leading) {
                Text("SORZA").font(.system(size: 12, weight: .heavy))
                Text("Add your car").font(.system(size: 13, weight: .semibold))
            }
        case .car(let car, _, _):
            VStack(alignment: .leading, spacing: 0) {
                Text((["SORZA", car.tier?.uppercased()].compactMap { $0 }).joined(separator: " · "))
                    .font(.system(size: 10, weight: .black))
                    .tracking(1.2)
                    .opacity(0.75)
                HStack(alignment: .firstTextBaseline, spacing: 5) {
                    Text(car.score ?? "Not rated").font(.system(size: 22, weight: .bold)).monospacedDigit()
                    if let rank = car.rank { Text("#\(rank)").font(.system(size: 13, weight: .bold)).monospacedDigit() }
                    if let movement = car.movement { Text(movement).font(.system(size: 11, weight: .bold)) }
                }
                Text(car.title).font(.system(size: 12, weight: .medium)).lineLimit(1)
            }
            .widgetAccentable()
        }
    }
}

struct CircularView: View {
    let state: CarState
    var body: some View {
        if case .car(let car, _, _) = state, let score = car.score, let value = Double(score) {
            Gauge(value: value, in: 0...100) {
                Text("SORZA")
            } currentValueLabel: {
                VStack(spacing: -1) {
                    Text(String(Int(value.rounded(.down)))).font(.system(size: 18, weight: .bold)).monospacedDigit()
                    Text("SORZA").font(.system(size: 6, weight: .black)).tracking(0.8)
                }
            }
            .gaugeStyle(.accessoryCircularCapacity)
        } else {
            ZStack {
                AccessoryWidgetBackground()
                Text("S").font(.system(size: 20, weight: .heavy))
            }
        }
    }
}

struct InlineView: View {
    let state: CarState
    var body: some View {
        if case .car(let car, _, _) = state, let score = car.score {
            Text(["SORZA \(score)", car.rank.map { "#\($0)" }, car.tier].compactMap { $0 }.joined(separator: " · "))
        } else {
            Text("SORZA: add your car")
        }
    }
}

struct SorzaWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: CarEntry

    var body: some View {
        content
            .widgetURL(link)
            .widgetBackground(ground)
    }

    private var link: URL? {
        if case .car(let car, _, _) = entry.state { return deepLink(car) }
        return deepLink(nil)
    }

    @ViewBuilder private var content: some View {
        switch family {
        case .accessoryRectangular: RectangularView(state: entry.state)
        case .accessoryCircular: CircularView(state: entry.state)
        case .accessoryInline: InlineView(state: entry.state)
        default:
            switch entry.state {
            case .noCar: NoCarView()
            case .car(let car, let photo, let position):
                switch family {
                case .systemSmall: SmallCarView(car: car, photo: photo, position: position)
                case .systemLarge: LargeCarView(car: car, photo: photo, position: position)
                default: MediumCarView(car: car, photo: photo, position: position)
                }
            }
        }
    }
}

extension View {
    /// iOS 17 asks every widget to name its background; earlier versions
    /// just draw it.
    @ViewBuilder func widgetBackground(_ color: Color) -> some View {
        if #available(iOS 17.0, *) {
            containerBackground(color, for: .widget)
        } else {
            background(color)
        }
    }
}

extension WidgetConfiguration {
    /// The photo runs to the widget's edges on iOS 17, which otherwise
    /// adds its own margins.
    func edgeToEdge() -> some WidgetConfiguration {
        if #available(iOS 17.0, *) {
            return contentMarginsDisabled()
        }
        return self
    }
}

struct SorzaCarWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SorzaCarWidget", provider: Provider()) { entry in
            SorzaWidgetView(entry: entry)
        }
        .configurationDisplayName("My car")
        .description("Your car's SORZA score, tier, rating breakdown and place on the leaderboard.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryCircular, .accessoryInline])
        .edgeToEdge()
    }
}

@main
struct SorzaWidgetBundle: WidgetBundle {
    var body: some Widget {
        SorzaCarWidget()
    }
}
