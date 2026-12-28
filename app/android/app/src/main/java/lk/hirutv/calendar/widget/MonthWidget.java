package lk.hirutv.calendar.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import lk.hirutv.calendar.R;

/** This month: a Monday-first grid with Poya days, holidays and today marked. */
public class MonthWidget extends AppWidgetProvider {

    private static final int CELLS = 42;

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        render(context, manager, ids);
        WidgetUpdater.scheduleMidnight(context);
    }

    static void render(Context ctx, AppWidgetManager manager, int[] ids) {
        if (ids == null || ids.length == 0) return;
        WidgetData data = WidgetData.load(ctx);
        LocalDate today = LocalDate.now();
        LocalDate first = today.withDayOfMonth(1);
        LocalDate start = first.minusDays(first.getDayOfWeek().getValue() - 1);
        String pkg = ctx.getPackageName();
        RemoteViews v = new RemoteViews(pkg, R.layout.widget_month);

        v.setTextViewText(R.id.month_title, data.monthYear(today));
        for (int i = 0; i < 7; i++) {
            v.setTextViewText(ctx.getResources().getIdentifier("wd_" + i, "id", pkg), data.weekdays[i]);
        }

        for (int i = 0; i < CELLS; i++) {
            int id = ctx.getResources().getIdentifier("cell_" + i, "id", pkg);
            LocalDate d = start.plusDays(i);
            boolean inMonth = d.getMonth() == today.getMonth();
            if (!inMonth) {
                v.setTextViewText(id, "");
                v.setInt(id, "setBackgroundResource", 0);
                continue;
            }
            List<WidgetData.Special> specials = data.on(d);
            boolean poya = false;
            boolean holiday = false;
            for (WidgetData.Special s : specials) {
                if (s.poya) poya = true;
                else holiday = true;
            }
            int bg = 0;
            if (d.equals(today)) bg = R.drawable.widget_cell_today;
            else if (poya) bg = R.drawable.widget_cell_poya;
            else if (holiday) bg = R.drawable.widget_cell_holiday;
            boolean weekend = d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY;

            v.setTextViewText(id, String.valueOf(d.getDayOfMonth()));
            v.setInt(id, "setBackgroundResource", bg);
            int color = d.equals(today) ? R.color.widget_on_warm
                : weekend || holiday ? R.color.widget_weekend_text
                : poya ? R.color.widget_poya_text : R.color.widget_text;
            v.setTextColor(id, ctx.getColor(color));
        }

        // Hide the sixth row when the month fits in five weeks.
        boolean sixRows = start.plusDays(35).getMonth() == today.getMonth();
        v.setViewVisibility(R.id.month_row_5, sixRows ? View.VISIBLE : View.GONE);

        v.setOnClickPendingIntent(R.id.widget_root, WidgetUpdater.openApp(ctx, "calendar", 102));
        manager.updateAppWidget(ids, v);
    }
}
