package com.dolfomelo.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private boolean wasStopped = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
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
        if (wasStopped) {
            wasStopped = false;
            if (getBridge() != null) {
                getBridge().triggerWindowJSEvent("aramar:native-resume");
            }
        }
    }
}
