// Hiru Calendar home screen widgets (WidgetKit). Setup on the Mac: docs/WIDGETS.md.
// Data: the snapshot the app writes to the App Group (app/src/widgets/snapshot.ts).
// Looks follow the Android widgets (res/values/widget_colors.xml): warm Hiru gradients,
// frosted panels, the Hiru logo, and the reader's own lagna for today.

import SwiftUI
import WidgetKit

private let appGroup = "group.lk.hirutv.calendar"

// MARK: - Colours (same values as Android's widget_colors.xml, light and night)

private extension Color {
    init(hex: UInt32, alpha: Double = 1) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255,
            opacity: alpha
        )
    }
}

private struct Palette {
    let warm: [Color]
    let festive: [Color]
    let header: [Color]
    let card: Color
    let text: Color
    let muted: Color
    let accent: Color
    let poyaText: Color
    let holidayText: Color
    let poyaFill: Color
    let holidayFill: Color
    let glass: Color
    let glassStroke: Color

    static func of(_ scheme: ColorScheme) -> Palette {
        scheme == .dark
            ? Palette(
                warm: [Color(hex: 0x7A4115), Color(hex: 0x5A2F10), Color(hex: 0x2E1A0B)],
                festive: [Color(hex: 0x8A6414), Color(hex: 0x7A3F14), Color(hex: 0x4E1D14)],
                header: [Color(hex: 0x8A4A14), Color(hex: 0xB5741F)],
                card: Color(hex: 0x1C1A17),
                text: Color(hex: 0xF2EEE6),
                muted: Color(hex: 0xA89E8E),
                accent: Color(hex: 0xF0A445),
                poyaText: Color(hex: 0xF0B25A),
                holidayText: Color(hex: 0xFF7B76),
                poyaFill: Color(hex: 0xD78F26, alpha: 0.30),
                holidayFill: Color(hex: 0xFEE604, alpha: 0.25),
                glass: Color.white.opacity(0.12),
                glassStroke: Color.white.opacity(0.15)
            )
            : Palette(
                warm: [Color(hex: 0xF08A24), Color(hex: 0xD9731C), Color(hex: 0x9E4E16)],
                festive: [Color(hex: 0xFFC93C), Color(hex: 0xF0861F), Color(hex: 0xC2412D)],
                header: [Color(hex: 0xE0761F), Color(hex: 0xF0B030)],
                card: Color.white,
                text: Color(hex: 0x1F1A12),
                muted: Color(hex: 0x8A7D69),
                accent: Color(hex: 0xD78F26),
                poyaText: Color(hex: 0xB8701A),
                holidayText: Color(hex: 0xC9302C),
                poyaFill: Color(hex: 0xD78F26, alpha: 0.20),
                holidayFill: Color(hex: 0xFEE604, alpha: 0.35),
                glass: Color.white.opacity(0.18),
                glassStroke: Color.white.opacity(0.20)
            )
    }

    static func tone(_ tone: String) -> Color {
        switch tone {
        case "caution": return Color(hex: 0xFFB0A8)
        case "mixed": return Color(hex: 0xFFE27A)
        default: return Color(hex: 0x7CF0A6)
        }
    }
}

// MARK: - Snapshot

struct Snapshot: Decodable {
    struct Special: Decodable {
        let d: String
        let t: String
        let m: Bool
        let n: String
    }

    struct Event: Decodable {
        let d: String
        let e: String?
        let n: String
    }

    struct Avurudu: Decodable {
        let title: String
        let at: Date
        let when: String
    }

    struct Lagna: Decodable {
        let d: String
        let sign: String
        let name: String
        let tone: String
        let toneLabel: String
        let text: String
    }

    let months: [String]
    let weekdays: [String]
    let weekdaysLong: [String]
    let labels: [String: String]
    let special: [Special]
    let events: [Event]
    let avurudu: Avurudu?
    let avuruduDone: Bool?
    /// Added with the Lagna tab; older apps don't write it.
    let lagna: [Lagna]?

    static func load() -> Snapshot? {
        guard let text = UserDefaults(suiteName: appGroup)?.string(forKey: "snapshot"),
              let data = text.data(using: .utf8) else { return nil }
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        return try? decoder.decode(Snapshot.self, from: data)
    }

    func label(_ key: String, _ fallback: String) -> String {
        labels[key] ?? fallback
    }
}

// MARK: - Dates (the phone's own calendar day; Monday first)

private let calendar: Calendar = {
    var c = Calendar(identifier: .gregorian)
    c.firstWeekday = 2
    return c
}()

private let isoFormatter: DateFormatter = {
    let f = DateFormatter()
    f.calendar = Calendar(identifier: .gregorian)
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = .current
    f.dateFormat = "yyyy-MM-dd"
    return f
}()

private func isoDay(_ date: Date) -> String { isoFormatter.string(from: date) }

/// 0 = Monday … 6 = Sunday.
private func mondayIndex(_ date: Date) -> Int { (calendar.component(.weekday, from: date) + 5) % 7 }

private func daysFrom(_ from: Date, to iso: String) -> Int {
    guard let to = isoFormatter.date(from: iso) else { return 0 }
    return calendar.dateComponents([.day], from: calendar.startOfDay(for: from), to: to).day ?? 0
}

/// Names from the snapshot, or the phone's own before the app has run.
private struct Names {
    let months: [String]
    let weekdays: [String]
    let weekdaysLong: [String]

    init(_ s: Snapshot?) {
        let f = DateFormatter()
        let mondayFirst = { (list: [String]) in Array(list[1...]) + [list[0]] }
        months = s?.months ?? f.standaloneMonthSymbols
        weekdays = s?.weekdays ?? mondayFirst(f.shortStandaloneWeekdaySymbols)
        weekdaysLong = s?.weekdaysLong ?? mondayFirst(f.standaloneWeekdaySymbols)
    }

    func monthYear(_ d: Date) -> String {
        "\(months[calendar.component(.month, from: d) - 1]) \(calendar.component(.year, from: d))"
    }
}

private func relative(_ s: Snapshot?, from: Date, to iso: String) -> String {
    let n = daysFrom(from, to: iso)
    if n <= 0 { return s?.label("today", "Today") ?? "Today" }
    if n == 1 { return s?.label("tomorrow", "Tomorrow") ?? "Tomorrow" }
    return (s?.label("inDays", "In {n} days") ?? "In {n} days").replacingOccurrences(of: "{n}", with: "\(n)")
}

// MARK: - Timeline: one entry per hour for a day, so the date turns over at midnight

struct HiruEntry: TimelineEntry {
    let date: Date
    let snapshot: Snapshot?
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> HiruEntry {
        HiruEntry(date: Date(), snapshot: nil)
    }

    func getSnapshot(in context: Context, completion: @escaping (HiruEntry) -> Void) {
        completion(HiruEntry(date: Date(), snapshot: Snapshot.load()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<HiruEntry>) -> Void) {
        let snapshot = Snapshot.load()
        let now = Date()
        let hourStart = calendar.dateInterval(of: .hour, for: now)?.start ?? now
        var entries = [HiruEntry(date: now, snapshot: snapshot)]
        for h in 1...24 {
            if let d = calendar.date(byAdding: .hour, value: h, to: hourStart) {
                entries.append(HiruEntry(date: d, snapshot: snapshot))
            }
        }
        completion(Timeline(entries: entries, policy: .atEnd))
    }
}

// MARK: - Shared pieces

private let onWarm = Color.white
private let onWarmMuted = Color.white.opacity(0.88)

/// A frosted panel on the warm gradient (Android: widget_glass).
private struct Glass<Content: View>: View {
    let palette: Palette
    @ViewBuilder let content: Content

    var body: some View {
        content
            .padding(.horizontal, 10)
            .padding(.vertical, 8)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(palette.glass))
            .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(palette.glassStroke, lineWidth: 1))
    }
}

private struct Logo: View {
    var size: CGFloat = 22
    var body: some View {
        Image("HiruLogo")
            .resizable()
            .scaledToFit()
            .frame(width: size, height: size)
    }
}

private func gradient(_ colors: [Color]) -> LinearGradient {
    LinearGradient(colors: colors, startPoint: .topLeading, endPoint: .bottomTrailing)
}

// MARK: - Today

struct TodayView: View {
    let entry: HiruEntry
    @Environment(\.colorScheme) private var scheme
    @Environment(\.widgetFamily) private var family

    private var palette: Palette { Palette.of(scheme) }
    private var names: Names { Names(entry.snapshot) }
    private var iso: String { isoDay(entry.date) }
    private var todays: [Snapshot.Special] { entry.snapshot?.special.filter { $0.d == iso } ?? [] }
    private var nextSpecial: Snapshot.Special? { entry.snapshot?.special.first { $0.d > iso } }
    private var nextEvent: Snapshot.Event? { entry.snapshot?.events.first { ($0.e ?? $0.d) >= iso } }
    private var lagna: Snapshot.Lagna? { entry.snapshot?.lagna?.first { $0.d == iso } }

    var body: some View {
        switch family {
        case .systemSmall:
            VStack(alignment: .leading, spacing: 6) {
                header(compact: true)
                Spacer(minLength: 0)
                specialPanel(lines: 2)
            }
        case .systemMedium:
            HStack(alignment: .top, spacing: 10) {
                VStack(alignment: .leading, spacing: 6) {
                    header(compact: false)
                    Spacer(minLength: 0)
                    eventLine
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                if let lagna {
                    lagnaPanel(lagna, lines: 3)
                        .frame(maxWidth: .infinity)
                } else {
                    specialPanel(lines: 3)
                        .frame(maxWidth: .infinity)
                }
            }
        default:
            VStack(alignment: .leading, spacing: 10) {
                header(compact: false)
                specialPanel(lines: 2)
                if let lagna { lagnaPanel(lagna, lines: 6) }
                Spacer(minLength: 0)
                eventLine
            }
        }
    }

    private func header(compact: Bool) -> some View {
        HStack(alignment: .top, spacing: 8) {
            Text("\(calendar.component(.day, from: entry.date))")
                .font(.system(size: compact ? 40 : 46, weight: .heavy, design: .rounded))
                .foregroundColor(onWarm)
                .minimumScaleFactor(0.7)
            VStack(alignment: .leading, spacing: 1) {
                Text(names.weekdaysLong[mondayIndex(entry.date)])
                    .font(.system(size: compact ? 14 : 16, weight: .bold))
                    .foregroundColor(onWarm)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                Text(names.monthYear(entry.date))
                    .font(.system(size: 12, weight: .medium))
                    .foregroundColor(onWarmMuted)
                    .lineLimit(1)
            }
            .padding(.top, compact ? 6 : 8)
            Spacer(minLength: 0)
            Logo(size: compact ? 20 : 24)
        }
    }

    @ViewBuilder
    private func specialPanel(lines: Int) -> some View {
        let snap = entry.snapshot
        if let s = todays.first {
            Glass(palette: palette) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(badge(s).uppercased())
                        .font(.system(size: 10, weight: .heavy))
                        .foregroundColor(onWarmMuted)
                    Text(s.n)
                        .font(.system(size: 14, weight: .bold))
                        .foregroundColor(onWarm)
                        .lineLimit(lines)
                }
            }
        } else if let next = nextSpecial {
            Glass(palette: palette) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("\(snap?.label("next", "Next") ?? "Next") · \(relative(snap, from: entry.date, to: next.d))".uppercased())
                        .font(.system(size: 10, weight: .heavy))
                        .foregroundColor(onWarmMuted)
                        .lineLimit(1)
                    Text(next.n)
                        .font(.system(size: 14, weight: .bold))
                        .foregroundColor(onWarm)
                        .lineLimit(lines)
                }
            }
        } else if let s = snap {
            Text(s.label("noSpecial", ""))
                .font(.system(size: 13))
                .foregroundColor(onWarmMuted)
        }
    }

    private func lagnaPanel(_ l: Snapshot.Lagna, lines: Int) -> some View {
        Link(destination: URL(string: "hirucalendar://open/lagna")!) {
            Glass(palette: palette) {
                VStack(alignment: .leading, spacing: 3) {
                    HStack(spacing: 6) {
                        Text("\(l.sign)  \(l.name)")
                            .font(.system(size: 13, weight: .bold))
                            .foregroundColor(onWarm)
                            .lineLimit(1)
                            .minimumScaleFactor(0.8)
                        Spacer(minLength: 0)
                    }
                    Text("● \(l.toneLabel)")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(Palette.tone(l.tone))
                        .lineLimit(1)
                    Text(l.text)
                        .font(.system(size: 12))
                        .foregroundColor(onWarmMuted)
                        .lineLimit(lines)
                }
            }
        }
    }

    @ViewBuilder
    private var eventLine: some View {
        if let ev = nextEvent {
            Text("★ \(ev.n) · \(relative(entry.snapshot, from: entry.date, to: ev.d))")
                .font(.system(size: 11, weight: .semibold))
                .foregroundColor(onWarmMuted)
                .lineLimit(1)
        }
    }

    private func badge(_ s: Snapshot.Special) -> String {
        let snap = entry.snapshot
        var text = s.t == "poya" ? (snap?.label("poya", "Poya") ?? "Poya") : (snap?.label("holiday", "Holiday") ?? "Holiday")
        if s.m { text += " · \(snap?.label("merc", "Merc") ?? "Merc")" }
        return text
    }
}

// MARK: - Month

struct MonthView: View {
    let entry: HiruEntry
    @Environment(\.colorScheme) private var scheme

    private var palette: Palette { Palette.of(scheme) }
    private var names: Names { Names(entry.snapshot) }

    /// 42 cells, Monday first; nil outside this month.
    private var cells: [Date?] {
        let first = calendar.date(from: calendar.dateComponents([.year, .month], from: entry.date)) ?? entry.date
        let offset = mondayIndex(first)
        let count = calendar.range(of: .day, in: .month, for: first)?.count ?? 30
        return (0..<42).map { i in
            let day = i - offset
            guard day >= 0, day < count else { return nil }
            return calendar.date(byAdding: .day, value: day, to: first)
        }
    }

    var body: some View {
        let all = cells
        let rows = all[35...].contains { $0 != nil } ? 6 : 5
        VStack(spacing: 0) {
            // Gradient header with the logo (Android: widget_month_header).
            HStack(spacing: 8) {
                Logo(size: 22)
                Text(names.monthYear(entry.date))
                    .font(.system(size: 17, weight: .heavy))
                    .foregroundColor(onWarm)
                    .lineLimit(1)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 10)
            .background(gradient(palette.header))

            VStack(spacing: 3) {
                HStack(spacing: 3) {
                    ForEach(0..<7, id: \.self) { i in
                        Text(names.weekdays[i])
                            .font(.system(size: 11, weight: .bold))
                            .foregroundColor(i >= 5 ? palette.holidayText : palette.muted)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                            .frame(maxWidth: .infinity)
                    }
                }
                .padding(.bottom, 2)
                ForEach(0..<rows, id: \.self) { r in
                    HStack(spacing: 3) {
                        ForEach(0..<7, id: \.self) { c in
                            cell(all[r * 7 + c], weekend: c >= 5)
                        }
                    }
                }
            }
            .padding(.horizontal, 10)
            .padding(.top, 8)
            .padding(.bottom, 10)
        }
    }

    @ViewBuilder
    private func cell(_ date: Date?, weekend: Bool) -> some View {
        if let date {
            let iso = isoDay(date)
            let specials = entry.snapshot?.special.filter { $0.d == iso } ?? []
            let poya = specials.contains { $0.t == "poya" }
            let holiday = specials.contains { $0.t == "holiday" }
            let isToday = iso == isoDay(entry.date)
            let textColor: Color = isToday ? onWarm
                : poya ? palette.poyaText
                : (weekend || holiday) ? palette.holidayText
                : palette.text
            ZStack {
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .fill(isToday ? AnyShapeStyle(gradient(palette.warm))
                          : poya ? AnyShapeStyle(palette.poyaFill)
                          : holiday ? AnyShapeStyle(palette.holidayFill)
                          : AnyShapeStyle(Color.clear))
                Text("\(calendar.component(.day, from: date))")
                    .font(.system(size: 14, weight: isToday || poya ? .heavy : .medium, design: .rounded))
                    .foregroundColor(textColor)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
            Color.clear.frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }
}

// MARK: - Avurudu countdown

struct AvuruduView: View {
    let entry: HiruEntry

    var body: some View {
        let s = entry.snapshot
        ZStack {
            // Faint logo behind the countdown (Android: widget_avurudu).
            Logo(size: 110).opacity(0.12)
            VStack(spacing: 3) {
                Text((s?.label("avurudu", "Avurudu") ?? "Avurudu").uppercased())
                    .font(.system(size: 11, weight: .heavy))
                    .tracking(1)
                    .foregroundColor(onWarmMuted)
                if let target = s?.avurudu, target.at > entry.date {
                    let days = calendar.dateComponents([.day], from: entry.date, to: target.at).day ?? 0
                    if days > 0 {
                        HStack(alignment: .lastTextBaseline, spacing: 4) {
                            Text("\(days)")
                                .font(.system(size: 50, weight: .heavy, design: .rounded))
                                .foregroundColor(onWarm)
                                .minimumScaleFactor(0.6)
                            Text(s?.label("days", "days") ?? "days")
                                .font(.system(size: 13, weight: .bold))
                                .foregroundColor(onWarmMuted)
                        }
                    } else {
                        // Last day: a live countdown.
                        Text(target.at, style: .timer)
                            .font(.system(size: 28, weight: .heavy, design: .rounded))
                            .foregroundColor(onWarm)
                            .multilineTextAlignment(.center)
                    }
                    Text(target.title)
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundColor(onWarm)
                        .multilineTextAlignment(.center)
                        .lineLimit(2)
                    Text(target.when)
                        .font(.system(size: 10))
                        .foregroundColor(onWarmMuted)
                        .lineLimit(1)
                } else {
                    let greet = (s?.avuruduDone ?? false) || s?.avurudu != nil
                    Text(greet ? (s?.label("happyNewYear", "Happy New Year!") ?? "") : (s?.label("comingSoon", "") ?? ""))
                        .font(.system(size: 15, weight: .bold))
                        .foregroundColor(onWarm)
                        .multilineTextAlignment(.center)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

// MARK: - Backgrounds

private enum Backdrop {
    case warm, festive, card
}

private struct BackdropView: View {
    let kind: Backdrop
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let p = Palette.of(scheme)
        switch kind {
        case .warm: gradient(p.warm)
        case .festive: gradient(p.festive)
        case .card: p.card
        }
    }
}

private extension View {
    /// iOS 17 draws the background itself (and removes it in StandBy and tinted modes);
    /// iOS 16 needs our own padding and background.
    @ViewBuilder
    func hiruWidgetBackground(_ kind: Backdrop, padded: Bool = true) -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            containerBackground(for: .widget) { BackdropView(kind: kind) }
        } else if padded {
            padding().background(BackdropView(kind: kind))
        } else {
            background(BackdropView(kind: kind))
        }
    }
}

// MARK: - Widgets

struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "HiruToday", provider: Provider()) { entry in
            TodayView(entry: entry)
                .hiruWidgetBackground(.warm)
                .widgetURL(URL(string: "hirucalendar://open/calendar"))
        }
        .configurationDisplayName("Today")
        .description("Today's date, Poya days, holidays, your lagna and the next Hiru event.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

struct MonthWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "HiruMonth", provider: Provider()) { entry in
            MonthView(entry: entry)
                .hiruWidgetBackground(.card, padded: false)
                .widgetURL(URL(string: "hirucalendar://open/calendar"))
        }
        .configurationDisplayName("This month")
        .description("This month with Poya days and holidays marked.")
        .supportedFamilies([.systemLarge])
        // The gradient header runs edge to edge; the view pads its own grid.
        // Back-deployed: has no effect before iOS 17, where there are no margins.
        .contentMarginsDisabled()
    }
}

struct AvuruduWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "HiruAvurudu", provider: Provider()) { entry in
            AvuruduView(entry: entry)
                .hiruWidgetBackground(.festive)
                .widgetURL(URL(string: "hirucalendar://open/avurudu"))
        }
        .configurationDisplayName("Avurudu countdown")
        .description("Days to the Sinhala and Tamil New Year.")
        .supportedFamilies([.systemSmall])
    }
}

@main
struct HiruWidgets: WidgetBundle {
    var body: some Widget {
        TodayWidget()
        MonthWidget()
        AvuruduWidget()
    }
}
