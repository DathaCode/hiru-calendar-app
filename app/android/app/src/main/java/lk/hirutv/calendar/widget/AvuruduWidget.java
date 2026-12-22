package lk.hirutv.calendar.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import lk.hirutv.calendar.R;

/** Days (or, on the last day, hours) to the main Nekath time. Updated every 30 minutes. */
public class AvuruduWidget extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        render(context, manager, ids);
    }

    static void render(Context ctx, AppWidgetManager manager, int[] ids) {
        if (ids == null || ids.length == 0) return;
        WidgetData data = WidgetData.load(ctx);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_avurudu);
        v.setTextViewText(R.id.avurudu_label, data.label("avurudu", "Avurudu"));

        long left = data.avuruduAt - System.currentTimeMillis();
        if (data.avuruduAt > 0 && left > 0) {
            long minutes = left / 60_000;
            long days = minutes / (24 * 60);
            long hours = (minutes % (24 * 60)) / 60;
            boolean lastDay = days == 0;
            v.setTextViewText(R.id.avurudu_count, String.valueOf(lastDay ? Math.max(1, hours) : days));
            v.setTextViewText(R.id.avurudu_unit, lastDay ? data.label("hours", "hours") : data.label("days", "days"));
            v.setTextViewText(R.id.avurudu_title, data.avuruduTitle);
            v.setTextViewText(R.id.avurudu_when, data.avuruduWhen);
            v.setViewVisibility(R.id.avurudu_count_row, View.VISIBLE);
            v.setViewVisibility(R.id.avurudu_when, View.VISIBLE);
        } else {
            // Passed (until the app refreshes the snapshot) or nothing published yet.
            boolean greet = data.avuruduDone || data.avuruduAt > 0;
            v.setTextViewText(
                R.id.avurudu_title,
                greet ? data.label("happyNewYear", "Happy New Year!") : data.label("comingSoon", "")
            );
            v.setViewVisibility(R.id.avurudu_count_row, View.GONE);
            v.setViewVisibility(R.id.avurudu_when, View.GONE);
        }

        v.setOnClickPendingIntent(R.id.widget_root, WidgetUpdater.openApp(ctx, "avurudu", 103));
        manager.updateAppWidget(ids, v);
    }
}
