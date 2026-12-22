package lk.hirutv.calendar.widget;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import java.time.LocalDate;
import java.time.ZoneId;
import lk.hirutv.calendar.MainActivity;

/** Redraws every widget and keeps a refresh scheduled for just after midnight. */
public final class WidgetUpdater {

    static final String ACTION_REFRESH = "lk.hirutv.calendar.widget.REFRESH";

    private WidgetUpdater() {}

    public static void updateAll(Context ctx) {
        AppWidgetManager manager = AppWidgetManager.getInstance(ctx);
        TodayWidget.render(ctx, manager, manager.getAppWidgetIds(new ComponentName(ctx, TodayWidget.class)));
        MonthWidget.render(ctx, manager, manager.getAppWidgetIds(new ComponentName(ctx, MonthWidget.class)));
        AvuruduWidget.render(ctx, manager, manager.getAppWidgetIds(new ComponentName(ctx, AvuruduWidget.class)));
        scheduleMidnight(ctx);
    }

    /** An inexact alarm is enough: a minute or two after midnight is fine for a calendar. */
    static void scheduleMidnight(Context ctx) {
        AlarmManager alarms = ctx.getSystemService(AlarmManager.class);
        if (alarms == null) return;
        Intent intent = new Intent(ctx, WidgetRefreshReceiver.class).setAction(ACTION_REFRESH);
        PendingIntent pending = PendingIntent.getBroadcast(
            ctx,
            0,
            intent,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );
        long at = LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli() + 60_000;
        alarms.set(AlarmManager.RTC, at, pending);
    }

    /** Opens the app at a screen; the web layer reads hirucalendar://open/<screen> (WidgetSync.tsx). */
    static PendingIntent openApp(Context ctx, String screen, int requestCode) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse("hirucalendar://open/" + screen), ctx, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            ctx,
            requestCode,
            intent,
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );
    }
}
