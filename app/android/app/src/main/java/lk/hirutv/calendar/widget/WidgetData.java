package lk.hirutv.calendar.widget;

import android.content.Context;
import android.content.SharedPreferences;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.TextStyle;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The widget snapshot written by the app (see app/src/widgets/snapshot.ts), parsed.
 * When the app has never run there is no snapshot: widgets then show the date only.
 */
final class WidgetData {

    static final String PREFS = "hiru_widget";
    static final String KEY = "snapshot";

    static final class Special {
        final LocalDate date;
        final boolean poya;
        final boolean merc;
        final String name;

        Special(LocalDate date, boolean poya, boolean merc, String name) {
            this.date = date;
            this.poya = poya;
            this.merc = merc;
            this.name = name;
        }
    }

    static final class Event {
        final LocalDate date;
        final LocalDate end;
        final String name;

        Event(LocalDate date, LocalDate end, String name) {
            this.date = date;
            this.end = end;
            this.name = name;
        }
    }

    static final class LagnaEntry {
        final LocalDate date;
        final String sign;
        final String name;
        /** good, mixed or caution */
        final String tone;
        final String toneLabel;
        final String text;

        LagnaEntry(LocalDate date, String sign, String name, String tone, String toneLabel, String text) {
            this.date = date;
            this.sign = sign;
            this.name = name;
            this.tone = tone;
            this.toneLabel = toneLabel;
            this.text = text;
        }
    }

    final String[] months = new String[12];
    /** Monday first. */
    final String[] weekdays = new String[7];
    final String[] weekdaysLong = new String[7];
    final List<Special> special = new ArrayList<>();
    final List<Event> events = new ArrayList<>();
    final List<LagnaEntry> lagna = new ArrayList<>();
    final String avuruduTitle;
    final String avuruduWhen;
    /** Epoch millis of the countdown target; 0 when there is none. */
    final long avuruduAt;
    final boolean avuruduDone;
    private final JSONObject labels;

    private WidgetData(JSONObject json) throws JSONException {
        JSONArray m = json.optJSONArray("months");
        JSONArray w = json.optJSONArray("weekdays");
        JSONArray wl = json.optJSONArray("weekdaysLong");
        for (int i = 0; i < 12; i++) {
            String fallback = java.time.Month.of(i + 1).getDisplayName(TextStyle.FULL, Locale.getDefault());
            months[i] = m != null ? m.optString(i, fallback) : fallback;
        }
        for (int i = 0; i < 7; i++) {
            java.time.DayOfWeek day = java.time.DayOfWeek.of(i + 1);
            String shortName = day.getDisplayName(TextStyle.SHORT, Locale.getDefault());
            String longName = day.getDisplayName(TextStyle.FULL, Locale.getDefault());
            weekdays[i] = w != null ? w.optString(i, shortName) : shortName;
            weekdaysLong[i] = wl != null ? wl.optString(i, longName) : longName;
        }
        labels = json.optJSONObject("labels") != null ? json.optJSONObject("labels") : new JSONObject();

        JSONArray s = json.optJSONArray("special");
        if (s != null) {
            for (int i = 0; i < s.length(); i++) {
                JSONObject o = s.getJSONObject(i);
                special.add(new Special(LocalDate.parse(o.getString("d")), "poya".equals(o.optString("t")), o.optBoolean("m"), o.optString("n")));
            }
        }
        JSONArray e = json.optJSONArray("events");
        if (e != null) {
            for (int i = 0; i < e.length(); i++) {
                JSONObject o = e.getJSONObject(i);
                LocalDate date = LocalDate.parse(o.getString("d"));
                String end = o.optString("e", "");
                events.add(new Event(date, end.isEmpty() ? date : LocalDate.parse(end), o.optString("n")));
            }
        }
        JSONObject a = json.optJSONObject("avurudu");
        if (a != null) {
            avuruduTitle = a.optString("title");
            avuruduWhen = a.optString("when");
            avuruduAt = Instant.parse(a.getString("at")).toEpochMilli();
        } else {
            avuruduTitle = "";
            avuruduWhen = "";
            avuruduAt = 0;
        }
        avuruduDone = json.optBoolean("avuruduDone");

        JSONArray l = json.optJSONArray("lagna");
        if (l != null) {
            for (int i = 0; i < l.length(); i++) {
                JSONObject o = l.getJSONObject(i);
                lagna.add(new LagnaEntry(LocalDate.parse(o.getString("d")), o.optString("sign"), o.optString("name"),
                        o.optString("tone"), o.optString("toneLabel"), o.optString("text")));
            }
        }
    }

    /** Date-only data used before the app has written a snapshot. */
    private static WidgetData empty() {
        try {
            return new WidgetData(new JSONObject());
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    static WidgetData load(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String json = prefs.getString(KEY, null);
        if (json == null) return empty();
        try {
            return new WidgetData(new JSONObject(json));
        } catch (Exception e) {
            return empty();
        }
    }

    String label(String key, String fallback) {
        return labels.optString(key, fallback);
    }

    String monthYear(LocalDate d) {
        return months[d.getMonthValue() - 1] + " " + d.getYear();
    }

    String weekdayLong(LocalDate d) {
        return weekdaysLong[d.getDayOfWeek().getValue() - 1];
    }

    List<Special> on(LocalDate d) {
        List<Special> out = new ArrayList<>();
        for (Special s : special) if (s.date.equals(d)) out.add(s);
        return out.isEmpty() ? Collections.emptyList() : out;
    }

    Special nextAfter(LocalDate d) {
        for (Special s : special) if (s.date.isAfter(d)) return s;
        return null;
    }

    /** The user's lagna reading for a day, or null. */
    LagnaEntry lagnaOn(LocalDate d) {
        for (LagnaEntry e : lagna) if (e.date.equals(d)) return e;
        return null;
    }

    Event nextEvent(LocalDate d) {
        for (Event e : events) if (!e.end.isBefore(d)) return e;
        return null;
    }

    /** "Today", "Tomorrow", "In 5 days" in the app's language. */
    String relative(LocalDate from, LocalDate to) {
        long n = ChronoUnit.DAYS.between(from, to);
        if (n <= 0) return label("today", "Today");
        if (n == 1) return label("tomorrow", "Tomorrow");
        return label("inDays", "In {n} days").replace("{n}", String.valueOf(n));
    }
}
