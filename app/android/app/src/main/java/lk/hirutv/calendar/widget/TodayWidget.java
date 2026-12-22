package lk.hirutv.calendar.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.util.List;
import lk.hirutv.calendar.R;

/** Today: the date, today's Poya or holiday (or the next one), and the next Hiru event. */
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
        int dayColor = R.color.widget_text;
        if (!todays.isEmpty()) {
            WidgetData.Special s = todays.get(0);
            dayColor = s.poya ? R.color.widget_poya_text : R.color.widget_holiday_text;
            String badge = s.poya ? data.label("poya", "Poya") : data.label("holiday", "Holiday");
            if (s.merc) badge += " · " + data.label("merc", "Merc");
            v.setTextViewText(R.id.today_special, s.name);
            v.setTextViewText(R.id.today_special_sub, badge);
            v.setViewVisibility(R.id.today_special_sub, View.VISIBLE);
        } else {
            WidgetData.Special next = data.nextAfter(today);
            if (next != null) {
                v.setTextViewText(R.id.today_special, next.name);
                v.setTextViewText(R.id.today_special_sub, data.label("next", "Next") + " · " + data.relative(today, next.date));
                v.setViewVisibility(R.id.today_special_sub, View.VISIBLE);
            } else {
                v.setTextViewText(R.id.today_special, data.label("noSpecial", ""));
                v.setViewVisibility(R.id.today_special_sub, View.GONE);
            }
        }
        v.setTextColor(R.id.today_day, ctx.getColor(dayColor));

        WidgetData.Event event = data.nextEvent(today);
        if (event != null) {
            v.setTextViewText(R.id.today_event, "★ " + event.name + " · " + data.relative(today, event.date));
            v.setViewVisibility(R.id.today_event, View.VISIBLE);
        } else {
            v.setViewVisibility(R.id.today_event, View.GONE);
        }

        v.setOnClickPendingIntent(R.id.widget_root, WidgetUpdater.openApp(ctx, "calendar", 101));
        manager.updateAppWidget(ids, v);
    }
}
