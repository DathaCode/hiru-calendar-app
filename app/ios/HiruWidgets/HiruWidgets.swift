// Hiru Calendar home screen widgets (WidgetKit). Setup on the Mac: docs/WIDGETS.md.
// Data: the snapshot the app writes to the App Group (app/src/widgets/snapshot.ts).

import SwiftUI
import WidgetKit

private let appGroup = "group.lk.hirutv.calendar"
private let hiruOrange = Color(red: 0.843, green: 0.561, blue: 0.149)
private let holidayRed = Color(red: 0.79, green: 0.19, blue: 0.17)
private let poyaFill = Color(red: 0.843, green: 0.561, blue: 0.149).opacity(0.25)
private let holidayFill = Color(red: 0.996, green: 0.902, blue: 0.016).opacity(0.35)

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

    let months: [String]
    let weekdays: [String]
    let weekdaysLong: [String]
    let labels: [String: String]
    let special: [Special]
    let events: [Event]
    let avurudu: Avurudu?
    let avuruduDone: Bool?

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

// MARK: - Today

struct TodayView: View {
    let entry: HiruEntry

    private var names: Names { Names(entry.snapshot) }
    private var iso: String { isoDay(entry.date) }
    private var todays: [Snapshot.Special] { entry.snapshot?.special.filter { $0.d == iso } ?? [] }
    private var nextSpecial: Snapshot.Special? { entry.snapshot?.special.first { $0.d > iso } }
    private var nextEvent: Snapshot.Event? { entry.snapshot?.events.first { ($0.e ?? $0.d) >= iso } }

    private var dayColor: Color {
        guard let s = todays.first else { return .primary }
        return s.t == "poya" ? hiruOrange : holidayRed
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(alignment: .center, spacing: 8) {
                Text("\(calendar.component(.day, from: entry.date))")
                    .font(.system(size: 38, weight: .bold))
                    .foregroundColor(dayColor)
                VStack(alignment: .leading, spacing: 0) {
                    Text(names.weekdaysLong[mondayIndex(entry.date)]).font(.headline).lineLimit(1)
                    Text(names.monthYear(entry.date)).font(.caption).foregroundColor(.secondary).lineLimit(1)
                }
            }
            Spacer(minLength: 2)
            if let s = todays.first {
                Text(s.n).font(.subheadline.bold()).lineLimit(2)
                Text(badge(s)).font(.caption).foregroundColor(hiruOrange)
            } else if let next = nextSpecial {
                Text(next.n).font(.subheadline.bold()).lineLimit(2)
                Text("\(entry.snapshot?.label("next", "Next") ?? "Next") · \(relative(entry.snapshot, from: entry.date, to: next.d))")
                    .font(.caption).foregroundColor(hiruOrange).lineLimit(1)
            } else if let s = entry.snapshot {
                Text(s.label("noSpecial", "")).font(.subheadline).foregroundColor(.secondary)
            }
            if let ev = nextEvent {
                Text("★ \(ev.n) · \(relative(entry.snapshot, from: entry.date, to: ev.d))")
                    .font(.caption2).foregroundColor(.secondary).lineLimit(1)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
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
        VStack(alignment: .leading, spacing: 4) {
            Text(names.monthYear(entry.date)).font(.headline).foregroundColor(hiruOrange)
            HStack(spacing: 2) {
                ForEach(0..<7, id: \.self) { i in
                    Text(names.weekdays[i]).font(.caption2)
                        .foregroundColor(i >= 5 ? holidayRed : .secondary)
                        .frame(maxWidth: .infinity)
                }
            }
            ForEach(0..<rows, id: \.self) { r in
                HStack(spacing: 2) {
                    ForEach(0..<7, id: \.self) { c in
                        cell(all[r * 7 + c], weekend: c >= 5)
                    }
                }
            }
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
            Text("\(calendar.component(.day, from: date))")
                .font(.system(size: 13, weight: isToday ? .bold : .regular))
                .foregroundColor(weekend || holiday ? holidayRed : .primary)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(RoundedRectangle(cornerRadius: 6).fill(poya ? poyaFill : holiday ? holidayFill : .clear))
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(isToday ? hiruOrange : .clear, lineWidth: 2))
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
        VStack(spacing: 4) {
            Text((s?.label("avurudu", "Avurudu") ?? "Avurudu").uppercased())
                .font(.caption.bold()).foregroundColor(hiruOrange)
            if let target = s?.avurudu, target.at > entry.date {
                let days = calendar.dateComponents([.day], from: entry.date, to: target.at).day ?? 0
                if days > 0 {
                    HStack(alignment: .lastTextBaseline, spacing: 4) {
                        Text("\(days)").font(.system(size: 40, weight: .bold))
                        Text(s?.label("days", "days") ?? "days").font(.caption).foregroundColor(.secondary)
                    }
                } else {
                    // Last day: a live countdown.
                    Text(target.at, style: .timer).font(.system(size: 28, weight: .bold)).multilineTextAlignment(.center)
                }
                Text(target.title).font(.caption).multilineTextAlignment(.center).lineLimit(2)
                Text(target.when).font(.caption2).foregroundColor(.secondary).lineLimit(1)
            } else {
                let greet = (s?.avuruduDone ?? false) || s?.avurudu != nil
                Text(greet ? (s?.label("happyNewYear", "Happy New Year!") ?? "") : (s?.label("comingSoon", "") ?? ""))
                    .font(.subheadline).multilineTextAlignment(.center)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

// MARK: - Widgets

private extension View {
    /// iOS 17 needs a container background; earlier versions use padding and a plain background.
    @ViewBuilder
    func hiruWidgetBackground() -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            containerBackground(for: .widget) { Color(UIColor.systemBackground) }
        } else {
            padding().background(Color(UIColor.systemBackground))
        }
    }
}

struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "HiruToday", provider: Provider()) { entry in
            TodayView(entry: entry)
                .hiruWidgetBackground()
                .widgetURL(URL(string: "hirucalendar://open/calendar"))
        }
        .configurationDisplayName("Today")
        .description("Today's date, Poya days, holidays and the next Hiru event.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

struct MonthWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "HiruMonth", provider: Provider()) { entry in
            MonthView(entry: entry)
                .hiruWidgetBackground()
                .widgetURL(URL(string: "hirucalendar://open/calendar"))
        }
        .configurationDisplayName("This month")
        .description("This month with Poya days and holidays marked.")
        .supportedFamilies([.systemLarge])
    }
}

struct AvuruduWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "HiruAvurudu", provider: Provider()) { entry in
            AvuruduView(entry: entry)
                .hiruWidgetBackground()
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
