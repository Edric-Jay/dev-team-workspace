package app.kinsenas;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.lang.ref.WeakReference;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The web app's side of notification capture (see NotificationCaptureService). */
@CapacitorPlugin(name = "NotificationCapture")
public class NotificationCapturePlugin extends Plugin {

    private static WeakReference<NotificationCapturePlugin> current = new WeakReference<>(null);

    @Override
    public void load() {
        current = new WeakReference<>(this);
    }

    static void notifyCaptured() {
        NotificationCapturePlugin plugin = current.get();
        if (plugin != null) plugin.notifyListeners("captured", new JSObject());
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(NotificationCaptureService.PREFS, Context.MODE_PRIVATE);
    }

    /** access: Android notification access granted to Kinsenas; enabled: capture turned on in Kinsenas. */
    @PluginMethod
    public void status(PluginCall call) {
        JSObject result = new JSObject();
        result.put("access", NotificationManagerCompat.getEnabledListenerPackages(getContext()).contains(getContext().getPackageName()));
        result.put("enabled", prefs().getBoolean(NotificationCaptureService.KEY_ENABLED, false));
        JSArray ignored = new JSArray();
        for (String pkg : NotificationCaptureService.ignored(getContext())) ignored.put(pkg);
        result.put("ignored", ignored);
        call.resolve(result);
    }

    /** Turning capture off also deletes everything captured. */
    @PluginMethod
    public void setEnabled(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        SharedPreferences.Editor editor = prefs().edit().putBoolean(NotificationCaptureService.KEY_ENABLED, enabled);
        if (!enabled) editor.putString(NotificationCaptureService.KEY_ITEMS, "[]");
        editor.apply();
        call.resolve();
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void list(PluginCall call) {
        JSObject result = new JSObject();
        try {
            result.put("items", new JSArray(prefs().getString(NotificationCaptureService.KEY_ITEMS, "[]")));
        } catch (JSONException error) {
            result.put("items", new JSArray());
        }
        call.resolve(result);
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String id = call.getString("id", "");
        keepWhere(item -> !id.equals(item.optString("id")));
        call.resolve();
    }

    /** Stops capturing from one app and deletes what was captured from it. */
    @PluginMethod
    public void ignoreApp(PluginCall call) {
        String pkg = call.getString("pkg", "");
        if (pkg == null || pkg.isEmpty()) {
            call.reject("No app given.");
            return;
        }
        Set<String> ignored = NotificationCaptureService.ignored(getContext());
        ignored.add(pkg);
        prefs().edit().putStringSet(NotificationCaptureService.KEY_IGNORED, ignored).apply();
        keepWhere(item -> !pkg.equals(item.optString("pkg")));
        call.resolve();
    }

    @PluginMethod
    public void unignoreApp(PluginCall call) {
        Set<String> ignored = NotificationCaptureService.ignored(getContext());
        ignored.remove(call.getString("pkg", ""));
        prefs().edit().putStringSet(NotificationCaptureService.KEY_IGNORED, ignored).apply();
        call.resolve();
    }

    private interface Keep {
        boolean test(JSONObject item);
    }

    private void keepWhere(Keep keep) {
        try {
            JSONArray items = new JSONArray(prefs().getString(NotificationCaptureService.KEY_ITEMS, "[]"));
            JSONArray next = new JSONArray();
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.getJSONObject(i);
                if (keep.test(item)) next.put(item);
            }
            prefs().edit().putString(NotificationCaptureService.KEY_ITEMS, next.toString()).apply();
        } catch (JSONException error) {
            prefs().edit().putString(NotificationCaptureService.KEY_ITEMS, "[]").apply();
        }
    }
}
