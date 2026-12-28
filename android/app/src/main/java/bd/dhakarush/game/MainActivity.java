package bd.dhakarush.game;

import android.app.Activity;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Map;

/** Shows the game, which is packed in the app as a finished website, on the whole screen. */
public class MainActivity extends Activity {
    /** A made-up address. Everything under it comes from the app itself and never from the internet. */
    private static final String HOME = "game.dhakarush.invalid";
    private static final Map<String, String> TYPES = Map.of(
        "html", "text/html", "js", "text/javascript", "css", "text/css", "json", "application/json",
        "mp3", "audio/mpeg", "webp", "image/webp", "png", "image/png", "bin", "application/octet-stream", "md", "text/plain");

    private WebView web;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        open();
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
    }

    private void open() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.night));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                return HOME.equals(url.getHost()) ? fromApp(url.getPath()) : null;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !HOME.equals(request.getUrl().getHost());
            }
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // The phone ran out of memory. Start the game again instead of closing the app.
                view.destroy();
                open();
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("https://" + HOME + "/index.html");
    }

    private WebResourceResponse fromApp(String path) {
        try {
            InputStream file = getAssets().open(path.substring(1));
            String type = TYPES.getOrDefault(path.substring(path.lastIndexOf('.') + 1), "application/octet-stream");
            return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, file);
        } catch (IOException missing) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", Map.of(), new ByteArrayInputStream(new byte[0]));
        }
    }

    /** Back pauses or goes to the menu. On the first screen it closes the game. */
    private void back() {
        web.evaluateJavascript("(() => { const s = document.body.dataset.screen; if (s === 'title') return 'close';"
            + " if (s === 'over') document.getElementById('menu').click();"
            + " else document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })); })()",
            answer -> { if ("\"close\"".equals(answer)) finish(); });
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { back(); }

    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    /** The bars come back after a phone call or the keyboard, so they are hidden each time the game is in front. */
    @SuppressWarnings("deprecation")
    @Override public void onWindowFocusChanged(boolean front) {
        super.onWindowFocusChanged(front);
        if (!front) return;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars == null) return;
            bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            bars.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }
}
