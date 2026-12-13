package ar.amiritmo.app;

import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static java.lang.ref.WeakReference<MainActivity> actual;

    /** Si la app está abierta, que sume ya lo que dejó Elena. */
    static void avisarElena() {
        final MainActivity a = actual == null ? null : actual.get();
        if (a == null) return;
        a.runOnUiThread(() -> a.getBridge().getWebView().evaluateJavascript("window.SA&&window.SA.desdeElena&&window.SA.desdeElena()", null));
    }

    public class ElenaJs {
        @JavascriptInterface
        public String tomar() {
            return ElenaReceiver.tomar(MainActivity.this);
        }
    }

    // Alto (en dp = px de CSS) de la barra de estado / muesca: la app se dibuja detrás y el título necesita dejarle lugar.
    private volatile float topDp = 0f;

    public class InsetsJs {
        @JavascriptInterface
        public float top() {
            return topDp;
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(StepCounterPlugin.class);
        registerPlugin(HealthSyncPlugin.class);
        registerPlugin(GoogleLoginPlugin.class);
        super.onCreate(savedInstanceState);
        final float density = getResources().getDisplayMetrics().density;
        View raiz = getWindow().getDecorView();
        ViewCompat.setOnApplyWindowInsetsListener(raiz, (v, insets) -> {
            Insets barras = insets.getInsets(WindowInsetsCompat.Type.statusBars() | WindowInsetsCompat.Type.displayCutout());
            topDp = barras.top / density;
            return ViewCompat.onApplyWindowInsets(v, insets);
        });
        ViewCompat.requestApplyInsets(raiz);
        getBridge().getWebView().addJavascriptInterface(new InsetsJs(), "AndroidInsets");
        getBridge().getWebView().addJavascriptInterface(new ElenaJs(), "AndroidElena");
        actual = new java.lang.ref.WeakReference<>(this);
    }
}
