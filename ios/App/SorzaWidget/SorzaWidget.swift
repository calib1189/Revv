import SwiftUI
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
    let subscores: [Subscore]?

    struct Subscore: Codable, Hashable {
        let label: String
        let value: Int
    }
}

enum CarState {
    /// Signed out, or no car yet.
    case noCar
    case car(WidgetCar, UIImage?)
}

struct CarEntry: TimelineEntry {
    let date: Date
    let state: CarState
}

private enum Store {
    static var defaults: UserDefaults? { UserDefaults(suiteName: appGroup) }

    static var photoFile: URL? {
        FileManager.default
            .containerURL(forSecurityApplicationGroupIdentifier: appGroup)?
            .appendingPathComponent("widget-car-photo.jpg")
    }

    static func savedCar() -> WidgetCar? {
        guard let data = defaults?.data(forKey: "car") else { return nil }
        return try? JSONDecoder().decode(WidgetCar.self, from: data)
    }

    static func savedPhoto(for car: WidgetCar) -> UIImage? {
        guard car.photoUrl != nil,
              defaults?.string(forKey: "photoUrl") == car.photoUrl,
              let file = photoFile,
              let data = try? Data(contentsOf: file) else { return nil }
        return UIImage(data: data)
    }

    static func save(car: WidgetCar, data: Data) {
        defaults?.set(data, forKey: "car")
    }

    static func save(photo: Data, url: String) {
        guard let file = photoFile else { return }
        try? photo.write(to: file, options: .atomic)
        defaults?.set(url, forKey: "photoUrl")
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

private func loadState() async -> CarState {
    guard let defaults = Store.defaults,
          let vehicleId = defaults.string(forKey: "vehicleId") else { return .noCar }
    let site = defaults.string(forKey: "siteUrl") ?? "https://sorza.net"

    var car = Store.savedCar().flatMap { $0.vehicleId == vehicleId ? $0 : nil }
    if let url = URL(string: "\(site)/api/widget/car/\(vehicleId)") {
        var request = URLRequest(url: url, timeoutInterval: 12)
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let result = try? await URLSession.shared.data(for: request),
           (result.1 as? HTTPURLResponse)?.statusCode == 200,
           let fresh = try? JSONDecoder().decode(WidgetCar.self, from: result.0) {
            car = fresh
            Store.save(car: fresh, data: result.0)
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
            photo = small
            if let jpeg = small.jpegData(compressionQuality: 0.8) {
                Store.save(photo: jpeg, url: photoUrl)
            }
        }
    }
    return .car(car, photo)
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> CarEntry {
        CarEntry(date: Date(), state: .car(.sample, nil))
    }

    func getSnapshot(in context: Context, completion: @escaping (CarEntry) -> Void) {
        if context.isPreview {
            // The widget gallery: show their real car if it's saved,
            // otherwise the sample.
            if let car = Store.savedCar() {
                completion(CarEntry(date: Date(), state: .car(car, Store.savedPhoto(for: car))))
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

extension WidgetCar {
    var tint: Color { Color(hex: tierColor) }
}

/// The photo, cropped to fill, or a quiet dark fill without one.
struct CarPhoto: View {
    let photo: UIImage?
    var body: some View {
        GeometryReader { geo in
            if let photo {
                Image(uiImage: photo)
                    .resizable()
                    .scaledToFill()
                    .frame(width: geo.size.width, height: geo.size.height)
                    .clipped()
            } else {
                LinearGradient(colors: [Color(white: 0.16), ground], startPoint: .top, endPoint: .bottom)
            }
        }
    }
}

/// The dark panel behind the numbers, lit from one corner in the tier's
/// colour, so a Diamond car's widget looks different from a Gold one's.
struct TierGlow: View {
    let car: WidgetCar
    var at: UnitPoint = .topTrailing
    var body: some View {
        ZStack {
            ground
            RadialGradient(colors: [car.tint.opacity(0.28), .clear], center: at, startRadius: 0, endRadius: 260)
        }
    }
}

struct Wordmark: View {
    var body: some View {
        Text("SORZA")
            .font(.system(size: 9, weight: .black))
            .tracking(1.8)
            .foregroundStyle(.white.opacity(0.9))
    }
}

struct MicroLabel: View {
    let text: String
    var body: some View {
        Text(text)
            .font(.system(size: 8, weight: .black))
            .tracking(1.4)
            .foregroundStyle(.white.opacity(0.45))
    }
}

struct RankChip: View {
    let car: WidgetCar
    var body: some View {
        if let rank = car.rank {
            HStack(spacing: 3) {
                Text("#\(rank)").font(.system(size: 11, weight: .bold)).monospacedDigit()
                if let movement = car.movement {
                    Text(movement)
                        .font(.system(size: 9, weight: .bold))
                        .foregroundStyle(movement.hasPrefix("▼") ? Color(red: 1, green: 0.45, blue: 0.42) : Color(red: 0.37, green: 0.89, blue: 0.6))
                }
            }
            .foregroundStyle(.white)
            .padding(.horizontal, 7)
            .padding(.vertical, 2.5)
            .background(.black.opacity(0.42), in: Capsule())
            .overlay(Capsule().stroke(.white.opacity(0.15), lineWidth: 0.5))
        }
    }
}

struct TierLabel: View {
    let car: WidgetCar
    var body: some View {
        if let tier = car.tier {
            Text(tier.uppercased())
                .font(.system(size: 9, weight: .black))
                .tracking(1.4)
                .foregroundStyle(car.tint)
                .shadow(color: car.tint.opacity(0.5), radius: 5)
        } else {
            Text("TAP TO RATE")
                .font(.system(size: 9, weight: .black))
                .tracking(1.4)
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
    var height: CGFloat = 3
    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(.white.opacity(0.15))
                Capsule()
                    .fill(LinearGradient(colors: [car.tint.opacity(0.65), car.tint], startPoint: .leading, endPoint: .trailing))
                    .frame(width: max(height, geo.size.width * CGFloat(car.progress ?? 0)))
                    .shadow(color: car.tint.opacity(0.8), radius: 4)
            }
        }
        .frame(height: height)
        .opacity(car.score == nil ? 0 : 1)
    }
}

struct NextTierText: View {
    let car: WidgetCar
    var body: some View {
        if car.score != nil {
            Text(car.nextTier ?? "Top tier")
                .font(.system(size: 9.5, weight: .semibold))
                .foregroundStyle(.white.opacity(0.55))
                .lineLimit(1)
        }
    }
}

struct SmallCarView: View {
    let car: WidgetCar
    let photo: UIImage?
    var body: some View {
        ZStack {
            CarPhoto(photo: photo)
            LinearGradient(
                stops: [
                    .init(color: .black.opacity(0.45), location: 0),
                    .init(color: .clear, location: 0.32),
                    .init(color: .clear, location: 0.42),
                    .init(color: .black.opacity(0.92), location: 1),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Wordmark()
                    Spacer(minLength: 4)
                    RankChip(car: car)
                }
                Spacer(minLength: 0)
                TierLabel(car: car)
                ScoreText(car: car, size: 34)
                TierBar(car: car).padding(.top, 4)
            }
            .padding(12)
        }
    }
}

struct MediumCarView: View {
    let car: WidgetCar
    let photo: UIImage?
    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                TierGlow(car: car)
                CarPhoto(photo: photo)
                    .frame(width: geo.size.width * 0.56)
                    .overlay(
                        LinearGradient(
                            stops: [.init(color: .clear, location: 0.55), .init(color: ground, location: 1)],
                            startPoint: .leading,
                            endPoint: .trailing
                        )
                    )
                    .overlay(
                        LinearGradient(
                            stops: [
                                .init(color: .black.opacity(0.4), location: 0),
                                .init(color: .clear, location: 0.3),
                                .init(color: .clear, location: 0.5),
                                .init(color: .black.opacity(0.85), location: 1),
                            ],
                            startPoint: .top,
                            endPoint: .bottom
                        )
                    )
                HStack(spacing: 0) {
                    VStack(alignment: .leading, spacing: 2) {
                        Wordmark()
                        Spacer(minLength: 0)
                        Text(car.title)
                            .font(.system(size: 15, weight: .bold))
                            .foregroundStyle(.white)
                            .lineLimit(2)
                            .minimumScaleFactor(0.8)
                        Text("@\(car.username)")
                            .font(.system(size: 10.5, weight: .medium))
                            .foregroundStyle(.white.opacity(0.65))
                            .lineLimit(1)
                    }
                    .padding(.trailing, 14)
                    .frame(width: geo.size.width * 0.56 - 12, alignment: .leading)
                    VStack(alignment: .leading, spacing: 4) {
                        HStack {
                            Spacer(minLength: 0)
                            RankChip(car: car)
                        }
                        Spacer(minLength: 0)
                        MicroLabel(text: "SORZA SCORE")
                        ScoreText(car: car, size: 36)
                        TierLabel(car: car)
                        TierBar(car: car).padding(.top, 4)
                        NextTierText(car: car)
                    }
                }
                .padding(12)
                .padding(.trailing, 2)
            }
        }
    }
}

struct LargeCarView: View {
    let car: WidgetCar
    let photo: UIImage?
    var body: some View {
        ZStack {
            TierGlow(car: car, at: .bottomTrailing)
            VStack(spacing: 0) {
                ZStack {
                    CarPhoto(photo: photo)
                    LinearGradient(
                        stops: [
                            .init(color: .black.opacity(0.45), location: 0),
                            .init(color: .clear, location: 0.3),
                            .init(color: .clear, location: 0.55),
                            .init(color: ground, location: 1),
                        ],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                    VStack(alignment: .leading, spacing: 1) {
                        HStack {
                            Wordmark()
                            Spacer(minLength: 4)
                            RankChip(car: car)
                        }
                        Spacer(minLength: 0)
                        Text(car.title)
                            .font(.system(size: 17, weight: .bold))
                            .foregroundStyle(.white)
                            .lineLimit(1)
                        Text("\(car.subtitle) · @\(car.username)")
                            .font(.system(size: 11, weight: .medium))
                            .foregroundStyle(.white.opacity(0.65))
                            .lineLimit(1)
                    }
                    .padding(14)
                }
                .frame(maxHeight: .infinity)
                .layoutPriority(1)

                HStack(alignment: .top, spacing: 16) {
                    VStack(alignment: .leading, spacing: 4) {
                        MicroLabel(text: "SORZA SCORE")
                        ScoreText(car: car, size: 38)
                        TierLabel(car: car)
                        Spacer(minLength: 0)
                        TierBar(car: car)
                        NextTierText(car: car)
                    }
                    .frame(width: 118, alignment: .leading)
                    VStack(spacing: 0) {
                        ForEach(car.subscores ?? [], id: \.self) { sub in
                            VStack(spacing: 3) {
                                HStack {
                                    Text(sub.label).font(.system(size: 10, weight: .semibold)).foregroundStyle(.white.opacity(0.7))
                                    Spacer(minLength: 4)
                                    Text("\(sub.value)").font(.system(size: 10, weight: .bold)).monospacedDigit().foregroundStyle(.white)
                                }
                                GeometryReader { geo in
                                    ZStack(alignment: .leading) {
                                        Capsule().fill(.white.opacity(0.12))
                                        Capsule()
                                            .fill(car.tint.opacity(0.55 + Double(sub.value) / 100 * 0.45))
                                            .frame(width: geo.size.width * CGFloat(min(100, max(0, sub.value))) / 100)
                                    }
                                }
                                .frame(height: 3)
                            }
                            .frame(maxHeight: .infinity)
                        }
                    }
                }
                .frame(height: 150)
                .padding(.horizontal, 14)
                .padding(.bottom, 14)
                .padding(.top, 6)
            }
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
        case .car(let car, _):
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
        if case .car(let car, _) = state, let score = car.score, let value = Double(score) {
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
        if case .car(let car, _) = state, let score = car.score {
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
        if case .car(let car, _) = entry.state { return deepLink(car) }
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
            case .car(let car, let photo):
                switch family {
                case .systemSmall: SmallCarView(car: car, photo: photo)
                case .systemLarge: LargeCarView(car: car, photo: photo)
                default: MediumCarView(car: car, photo: photo)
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
