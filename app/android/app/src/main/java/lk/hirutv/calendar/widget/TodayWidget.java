package lk.hirutv.calendar.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.util.List;
import lk.hirutv.calendar.R;

/** Today: the date, today's Poya or holiday (or the next one), the next Hiru event and the user's lagna. */
public class TodayWidget extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        render(context, manager, ids);
        WidgetUpdater.scheduleMidnight(context);
    }

    static void render(Context ctx, AppWidgetManager manager, int[] ids) {
        if (ids == null || ids.length == 0) return;
        WidgetData data = WidgetData.load(ctx);
        LocalDate today = LocalDate.now();
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_today);

        v.setTextViewText(R.id.today_day, String.valueOf(today.getDayOfMonth()));
        v.setTextViewText(R.id.today_weekday, data.weekdayLong(today));
        v.setTextViewText(R.id.today_month, data.monthYear(today));

        List<WidgetData.Special> todays = data.on(today);
        if (!todays.isEmpty()) {
            WidgetData.Special s = todays.get(0);
            String badge = data.label("today", "Today") + " · "
                + (s.poya ? data.label("poya", "Poya") : data.label("holiday", "Holiday"));
            if (s.merc) badge += " · " + data.label("merc", "Merc");
            v.setTextViewText(R.id.today_special, s.name);
            v.setTextViewText(R.id.today_special_sub, badge);
            v.setViewVisibility(R.id.today_special_box, View.VISIBLE);
        } else {
            WidgetData.Special next = data.nextAfter(today);
            if (next != null) {
                v.setTextViewText(R.id.today_special, next.name);
                v.setTextViewText(R.id.today_special_sub, data.label("next", "Next") + " · " + data.relative(today, next.date));
                v.setViewVisibility(R.id.today_special_box, View.VISIBLE);
            } else {
                // No snapshot yet (app never opened): just the date.
                v.setViewVisibility(R.id.today_special_box, View.GONE);
            }
        }

        WidgetData.Event event = data.nextEvent(today);
        if (event != null) {
            v.setTextViewText(R.id.today_event, "★  " + event.name + " · " + data.relative(today, event.date));
            v.setViewVisibility(R.id.today_event, View.VISIBLE);
        } else {
            v.setViewVisibility(R.id.today_event, View.GONE);
        }

        WidgetData.LagnaEntry lagna = data.lagnaOn(today);
        if (lagna != null) {
            v.setTextViewText(R.id.today_lagna_name, lagna.sign + "  " + lagna.name);
            v.setTextViewText(R.id.today_lagna_tone, "● " + lagna.toneLabel);
            int tone = "caution".equals(lagna.tone) ? R.color.widget_tone_caution
                : "mixed".equals(lagna.tone) ? R.color.widget_tone_mixed : R.color.widget_tone_good;
            v.setTextColor(R.id.today_lagna_tone, ctx.getColor(tone));
            v.setTextViewText(R.id.today_lagna_text, lagna.text);
            v.setViewVisibility(R.id.today_lagna_box, View.VISIBLE);
            v.setOnClickPendingIntent(R.id.today_lagna_box, WidgetUpdater.openApp(ctx, "lagna", 104));
        } else {
            v.setViewVisibility(R.id.today_lagna_box, View.GONE);
        }

        v.setOnClickPendingIntent(R.id.widget_root, WidgetUpdater.openApp(ctx, "calendar", 101));
        manager.updateAppWidget(ids, v);
    }
}
