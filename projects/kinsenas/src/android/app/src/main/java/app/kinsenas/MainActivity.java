package app.kinsenas;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ShareInboxPlugin.class);
        registerPlugin(HomeWidgetPlugin.class);
        // Only the capture edition declares the notification listener (see build.gradle).
        if (BuildConfig.CAPTURE) registerPlugin(NotificationCapturePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
