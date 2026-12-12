package app.kinsenas;

import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import androidx.core.content.IntentCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Logger;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * Receives files shared to Kinsenas from other apps (photos, screenshots, PDFs, CSVs). Each file is copied into
 * the app's own cache, so the web app can read it, and is deleted once the web app has taken it. Nothing leaves
 * the device.
 */
@CapacitorPlugin(name = "ShareInbox")
public class ShareInboxPlugin extends Plugin {

    private static final long MAX_BYTES = 25L * 1024 * 1024;
    private static final int MAX_FILES = 10;
    private JSArray pending = new JSArray();

    @Override
    public void load() {
        Intent intent = getActivity().getIntent();
        if (receive(intent)) {
            // Taken once: a later restart of the activity must not deliver the same share again.
            getActivity().setIntent(new Intent(Intent.ACTION_MAIN));
        }
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (receive(intent)) notifyListeners("shared", new JSObject(), true);
    }

    private boolean receive(Intent intent) {
        if (intent == null) return false;
        String action = intent.getAction();
        List<Uri> uris = new ArrayList<>();
        if (Intent.ACTION_SEND.equals(action)) {
            Uri uri = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri.class);
            if (uri != null) uris.add(uri);
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            ArrayList<Uri> list = IntentCompat.getParcelableArrayListExtra(intent, Intent.EXTRA_STREAM, Uri.class);
            if (list != null) uris.addAll(list);
        } else {
            return false;
        }
        File dir = new File(getContext().getCacheDir(), "shared");
        if (!dir.exists() && !dir.mkdirs()) return false;
        JSArray files = new JSArray();
        for (Uri uri : uris.subList(0, Math.min(uris.size(), MAX_FILES))) {
            try {
                JSObject file = copy(uri, dir);
                if (file != null) files.put(file);
            } catch (IOException | SecurityException error) {
                Logger.warn("ShareInbox", "A shared file could not be read: " + error.getMessage());
            }
        }
        if (files.length() == 0) return false;
        pending = files;
        return true;
    }

    private JSObject copy(Uri uri, File dir) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        String type = resolver.getType(uri);
        String name = displayName(resolver, uri);
        File out = File.createTempFile("share_", "_" + name.replaceAll("[^A-Za-z0-9._-]", "_"), dir);
        long total = 0;
        try (InputStream in = resolver.openInputStream(uri); OutputStream os = new FileOutputStream(out)) {
            if (in == null) {
                out.delete();
                return null;
            }
            byte[] buffer = new byte[16384];
            int read;
            while ((read = in.read(buffer)) != -1) {
                total += read;
                if (total > MAX_BYTES) {
                    os.close();
                    out.delete();
                    Logger.warn("ShareInbox", "A shared file is larger than 25 MB and was skipped.");
                    return null;
                }
                os.write(buffer, 0, read);
            }
        }
        JSObject file = new JSObject();
        file.put("path", out.getAbsolutePath());
        file.put("name", name);
        file.put("type", type == null ? "" : type);
        file.put("size", total);
        return file;
    }

    private String displayName(ContentResolver resolver, Uri uri) {
        String name = null;
        try (Cursor cursor = resolver.query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) name = cursor.getString(0);
        } catch (RuntimeException ignored) {
            // Some apps share streams without a name.
        }
        if (name == null || name.trim().isEmpty()) name = uri.getLastPathSegment();
        if (name == null || name.trim().isEmpty()) name = "shared-file";
        return name.length() > 120 ? name.substring(name.length() - 120) : name;
    }

    /** The files shared since the last call, then forgotten. */
    @PluginMethod
    public void take(PluginCall call) {
        JSObject result = new JSObject();
        result.put("files", pending);
        pending = new JSArray();
        call.resolve(result);
    }

    /** Deletes the cached copies once the web app has read them. */
    @PluginMethod
    public void clear(PluginCall call) {
        File dir = new File(getContext().getCacheDir(), "shared");
        File[] files = dir.listFiles();
        if (files != null) {
            for (File file : files) file.delete();
        }
        call.resolve();
    }
}
