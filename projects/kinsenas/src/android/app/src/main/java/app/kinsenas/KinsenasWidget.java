package app.kinsenas;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

/**
 * Home screen widget: left to spend this payday, days to the next payday and the next bill. The app writes a
 * short summary through the HomeWidget plugin whenever its data changes; the widget only shows it. Tapping it
 * opens Kinsenas; "+ Expense" and "Scan receipt" open the matching form.
 */
public class KinsenasWidget extends AppWidgetProvider {

    static final String PREFS = "kinsenas_widget";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, views(context));
    }

    static final String ACTION_EXTRA = "app.kinsenas.WIDGET_ACTION";

    /** Opens Kinsenas with a quick action ("expense" or "scan") for the HomeWidget plugin to hand to the web app. */
    private static PendingIntent action(Context context, int requestCode, String action) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        intent.putExtra(ACTION_EXTRA, action);
        return PendingIntent.getActivity(context, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void refresh(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, KinsenasWidget.class));
        for (int id : ids) manager.updateAppWidget(id, views(context));
    }

    private static RemoteViews views(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.kinsenas_widget);
        views.setTextViewText(R.id.widget_label, prefs.getString("label", context.getString(R.string.widget_label)));
        views.setTextViewText(R.id.widget_amount, prefs.getString("amount", context.getString(R.string.widget_empty)));
        views.setTextViewText(R.id.widget_detail, prefs.getString("detail", ""));
        views.setTextViewText(R.id.widget_next, prefs.getString("next", ""));
        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pending = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.widget_root, pending);
        views.setOnClickPendingIntent(R.id.widget_add, action(context, 1, "expense"));
        views.setOnClickPendingIntent(R.id.widget_scan, action(context, 2, "scan"));
        return views;
    }
}
