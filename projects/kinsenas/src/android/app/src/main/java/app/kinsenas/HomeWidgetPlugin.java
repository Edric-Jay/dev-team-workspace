package app.kinsenas;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Lets the web app put its summary on the home screen widget (see KinsenasWidget), and hands it the widget's
 * quick actions ("expense", "scan") when one opens the app.
 */
@CapacitorPlugin(name = "HomeWidget")
public class HomeWidgetPlugin extends Plugin {

    private String pendingAction = null;

    @Override
    public void load() {
        pendingAction = actionOf(getActivity().getIntent());
        if (pendingAction != null) getActivity().getIntent().removeExtra(KinsenasWidget.ACTION_EXTRA);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        String action = actionOf(intent);
        if (action == null) return;
        intent.removeExtra(KinsenasWidget.ACTION_EXTRA);
        pendingAction = action;
        notifyListeners("action", new JSObject(), true);
    }

    private static String actionOf(Intent intent) {
        if (intent == null) return null;
        String action = intent.getStringExtra(KinsenasWidget.ACTION_EXTRA);
        return "expense".equals(action) || "scan".equals(action) ? action : null;
    }

    /** The quick action waiting since the app opened, then forgotten; null when there is none. */
    @PluginMethod
    public void takeAction(PluginCall call) {
        JSObject result = new JSObject();
        result.put("action", pendingAction);
        pendingAction = null;
        call.resolve(result);
    }

    @PluginMethod
    public void update(PluginCall call) {
        Context context = getContext();
        SharedPreferences.Editor editor = context.getSharedPreferences(KinsenasWidget.PREFS, Context.MODE_PRIVATE).edit();
        editor.putString("label", text(call, "label", 40));
        editor.putString("amount", text(call, "amount", 40));
        editor.putString("detail", text(call, "detail", 80));
        editor.putString("next", text(call, "next", 120));
        editor.apply();
        KinsenasWidget.refresh(context);
        call.resolve();
    }

    private static String text(PluginCall call, String key, int max) {
        String value = call.getString(key, "");
        if (value == null) return "";
        return value.length() > max ? value.substring(0, max) : value;
    }
}
