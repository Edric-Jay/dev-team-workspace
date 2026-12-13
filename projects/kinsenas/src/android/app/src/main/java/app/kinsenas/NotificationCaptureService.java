package app.kinsenas;

import android.app.Notification;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Notification capture (opt-in). Android lets this service see notifications only after the user grants
 * Kinsenas notification access. It keeps nothing unless capture is turned on in Kinsenas, and then only
 * notifications that mention a peso amount and are not codes (OTP, PIN, verification). What it keeps stays in
 * the app's private storage on this phone until the user adds or dismisses it in Kinsenas.
 */
public class NotificationCaptureService extends NotificationListenerService {

    static final String PREFS = "kinsenas_capture";
    static final String KEY_ENABLED = "enabled";
    static final String KEY_ITEMS = "items";
    static final String KEY_IGNORED = "ignored";
    static final int MAX_ITEMS = 100;

    private static final Pattern AMOUNT = Pattern.compile("(?:₱|\\bPHP|\\bPhp|\\bP)\\s?\\d[\\d,]*(?:\\.\\d{1,2})?");
    private static final Pattern CODE = Pattern.compile(
        "\\b(?:otp|one[- ]?time|verification|verify|passcode|pin|security code|auth(?:entication)? code|mpin)\\b",
        Pattern.CASE_INSENSITIVE);

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            capture(this, sbn);
        } catch (RuntimeException ignored) {
            // A notification that can't be read is skipped; capture must never crash the listener.
        }
    }

    static void capture(Context context, StatusBarNotification sbn) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!prefs.getBoolean(KEY_ENABLED, false)) return;
        String pkg = sbn.getPackageName();
        if (pkg == null || pkg.equals(context.getPackageName()) || sbn.isOngoing()) return;
        if (prefs.getStringSet(KEY_IGNORED, new HashSet<>()).contains(pkg)) return;
        Notification notification = sbn.getNotification();
        if (notification == null || (notification.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
        Bundle extras = notification.extras;
        if (extras == null) return;
        String title = text(extras.getCharSequence(Notification.EXTRA_TITLE));
        CharSequence big = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
        String body = text(big != null ? big : extras.getCharSequence(Notification.EXTRA_TEXT));
        String all = title + " " + body;
        if (!AMOUNT.matcher(all).find() || CODE.matcher(all).find()) return;

        try {
            JSONArray items = new JSONArray(prefs.getString(KEY_ITEMS, "[]"));
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.getJSONObject(i);
                if (pkg.equals(item.optString("pkg")) && body.equals(item.optString("text")) && title.equals(item.optString("title"))) return;
            }
            JSONObject item = new JSONObject();
            item.put("id", pkg + ":" + sbn.getPostTime() + ":" + Math.abs(all.hashCode()));
            item.put("pkg", pkg);
            item.put("app", appLabel(context, pkg));
            item.put("title", clip(title, 120));
            item.put("text", clip(body, 400));
            item.put("postedAt", sbn.getPostTime());
            JSONArray next = new JSONArray();
            int start = Math.max(0, items.length() - (MAX_ITEMS - 1));
            for (int i = start; i < items.length(); i++) next.put(items.get(i));
            next.put(item);
            prefs.edit().putString(KEY_ITEMS, next.toString()).apply();
            NotificationCapturePlugin.notifyCaptured();
        } catch (JSONException ignored) {
            prefs.edit().putString(KEY_ITEMS, "[]").apply();
        }
    }

    private static String text(CharSequence value) {
        return value == null ? "" : value.toString().replace('\n', ' ').trim();
    }

    private static String clip(String value, int max) {
        return value.length() > max ? value.substring(0, max) : value;
    }

    private static String appLabel(Context context, String pkg) {
        try {
            PackageManager pm = context.getPackageManager();
            ApplicationInfo info = pm.getApplicationInfo(pkg, 0);
            return pm.getApplicationLabel(info).toString();
        } catch (PackageManager.NameNotFoundException error) {
            return pkg;
        }
    }

    static Set<String> ignored(Context context) {
        return new HashSet<>(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getStringSet(KEY_IGNORED, new HashSet<>()));
    }
}
