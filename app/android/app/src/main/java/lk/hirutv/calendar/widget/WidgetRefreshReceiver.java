package lk.hirutv.calendar.widget;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Midnight alarm, phone restart, clock or time zone change: redraw the widgets. */
public class WidgetRefreshReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        WidgetUpdater.updateAll(context);
    }
}
