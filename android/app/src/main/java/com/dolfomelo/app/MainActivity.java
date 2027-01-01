package com.dolfomelo.app;

import android.os.Bundle;
import android.content.res.Configuration;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private boolean wasStopped = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        applyImmersiveMode();
    }

    // Immersive gameplay on phones and tablets. A system swipe temporarily
    // reveals the status/navigation bars, retaining Android's escape gesture.
    private void applyImmersiveMode() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        controller.hide(WindowInsetsCompat.Type.systemBars());
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applyImmersiveMode();
    }

    @Override
    public void onConfigurationChanged(Configuration configuration) {
        super.onConfigurationChanged(configuration);
        applyImmersiveMode();
    }

    // onStop represents going off-screen, not losing focus to a transient dialog.
    // The visibilitychange listener in the WebView provides a second signal.
    @Override
    public void onStop() {
        wasStopped = true;
        if (getBridge() != null) {
            getBridge().triggerWindowJSEvent("aramar:native-background");
        }
        super.onStop();
    }

    @Override
    public void onResume() {
        super.onResume();
        applyImmersiveMode();
        if (wasStopped) {
            wasStopped = false;
            if (getBridge() != null) {
                getBridge().triggerWindowJSEvent("aramar:native-resume");
            }
        }
    }
}
