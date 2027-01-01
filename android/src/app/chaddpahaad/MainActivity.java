package app.chaddpahaad;

import android.app.Activity;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Log;
import android.view.Display;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/**
 * Runs the game full screen from files inside the app, and gives it what a browser cannot:
 * real vibration strength and a fast gyroscope.
 */
public class MainActivity extends Activity implements SensorEventListener {
    static final String TAG = "ChaddPahaad";
    static final String HOST = "appassets.androidplatform.net"; // reserved for in-app content; never leaves the phone
    static final String HOME = "https://" + HOST + "/index.html";
    static final long BOOT_LIMIT_MS = 45000;

    WebView web;
    Vibrator vibrator;
    SensorManager sensors;
    Sensor gyro;
    final Handler main = new Handler(Looper.getMainLooper());
    boolean ready, wantSensors, resumed, safe;
    int restarts;
    volatile float gx, gy, gz;

    final Runnable watchdog = new Runnable() { @Override public void run() { if (!ready) recover("no answer in " + BOOT_LIMIT_MS / 1000 + " s"); } };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        steady();
        vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        sensors = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        gyro = sensors == null ? null : sensors.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        open();
    }

    /** Ask for an even 60 Hz and for clock speeds the phone can hold, instead of a fast start that overheats into stutter. */
    @SuppressWarnings("deprecation")
    void steady() {
        WindowManager.LayoutParams p = getWindow().getAttributes();
        Display.Mode now = getWindowManager().getDefaultDisplay().getMode(), best = null;
        for (Display.Mode m : getWindowManager().getDefaultDisplay().getSupportedModes())
            if (m.getPhysicalWidth() == now.getPhysicalWidth() && m.getPhysicalHeight() == now.getPhysicalHeight() && Math.abs(m.getRefreshRate() - 60f) < 1.5f) best = m;
        if (best != null) p.preferredDisplayModeId = best.getModeId();
        p.preferredRefreshRate = 60f;
        getWindow().setAttributes(p);
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null && pm.isSustainedPerformanceModeSupported()) getWindow().setSustainedPerformanceMode(true);
    }

    /** Build the WebView and load the game. Called again if the drawing process dies. */
    void open() {
        ready = false;
        try { web = new WebView(this); } catch (RuntimeException e) { message("Chadd Pahaad needs Android System WebView. Install or enable it in the Play Store, then open the game again."); return; }
        web.setBackgroundColor(Color.rgb(11, 15, 19));
        web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        web.setVerticalScrollBarEnabled(false); web.setHorizontalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setHapticFeedbackEnabled(false);
        web.setLongClickable(false);
        web.setOnLongClickListener(new View.OnLongClickListener() { @Override public boolean onLongClick(View v) { return true; } });
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        web.addJavascriptInterface(new Bridge(), "ChaddNative");
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) { Log.i(TAG, m.messageLevel() + " " + m.message() + " @" + m.lineNumber()); return true; }
        });
        web.setWebViewClient(new Files());
        setContentView(web);
        immersive();
        web.requestFocus();
        web.loadUrl(HOME + (safe ? "?webgl" : ""));
        main.removeCallbacks(watchdog);
        main.postDelayed(watchdog, BOOT_LIMIT_MS);
    }

    /** First failure: try again with WebGL instead of WebGPU. Repeated failures: say so. */
    void recover(String why) {
        Log.w(TAG, "Restarting the view: " + why);
        main.removeCallbacks(watchdog);
        if (web != null) { WebView w = web; web = null; setContentView(new View(this)); w.destroy(); }
        safe = true;
        if (++restarts > 3) message("The game could not start its 3D view. Update Android System WebView and Chrome in the Play Store, then open the game again.");
        else open();
    }

    void message(String text) {
        TextView t = new TextView(this);
        t.setText(text); t.setTextColor(Color.rgb(244, 239, 227)); t.setTextSize(18); t.setGravity(Gravity.CENTER); t.setPadding(80, 40, 80, 40);
        t.setBackgroundColor(Color.rgb(11, 15, 19)); setContentView(t);
    }

    @SuppressWarnings("deprecation")
    void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean focus) { super.onWindowFocusChanged(focus); if (focus) immersive(); }

    @Override protected void onResume() {
        super.onResume(); resumed = true;
        if (web != null) { web.onResume(); web.resumeTimers(); }
        listen();
    }

    @Override protected void onPause() {
        resumed = false; listen();
        if (vibrator != null) vibrator.cancel();
        if (web != null) { web.onPause(); web.pauseTimers(); }
        super.onPause();
    }

    @Override protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        if (web != null) { setContentView(new View(this)); web.destroy(); web = null; }
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        if (web == null || !ready) { finish(); return; }
        web.evaluateJavascript("!!(window.__back && __back())", new ValueCallback<String>() {
            @Override public void onReceiveValue(String used) { if (!"true".equals(used)) moveTaskToBack(true); }
        });
    }

    // --- Gyroscope: only while driving, never in the background
    void listen() {
        if (gyro == null) return;
        sensors.unregisterListener(this); gx = gy = gz = 0;
        if (resumed && wantSensors) sensors.registerListener(this, gyro, SensorManager.SENSOR_DELAY_GAME);
    }
    @Override public void onSensorChanged(SensorEvent e) { gx = e.values[0]; gy = e.values[1]; gz = e.values[2]; }
    @Override public void onAccuracyChanged(Sensor s, int a) { }

    /** Everything the page may call. Methods run on a background thread. */
    class Bridge {
        @JavascriptInterface public boolean hasAmplitude() { return vibrator != null && vibrator.hasAmplitudeControl(); }

        @JavascriptInterface public void vibrate(String times, String levels) {
            if (vibrator == null || !vibrator.hasVibrator()) return;
            try {
                String[] a = times.split(","); long[] t = new long[a.length]; long sum = 0;
                for (int i = 0; i < a.length; i++) { t[i] = Math.max(0, Math.min(2000, Long.parseLong(a[i].trim()))); sum += t[i]; }
                if (sum == 0) return;
                int[] l = null; String[] b = levels.isEmpty() ? new String[0] : levels.split(",");
                if (b.length == t.length && vibrator.hasAmplitudeControl()) { l = new int[b.length]; for (int i = 0; i < b.length; i++) l[i] = Math.max(0, Math.min(255, Integer.parseInt(b[i].trim()))); }
                VibrationEffect e = l == null ? VibrationEffect.createWaveform(t, -1) : VibrationEffect.createWaveform(t, l, -1);
                vibrator.vibrate(e, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            } catch (RuntimeException e) { Log.w(TAG, "vibrate " + times + " | " + levels, e); }
        }
        @JavascriptInterface public void stopVibration() { if (vibrator != null) vibrator.cancel(); }
        @JavascriptInterface public String gyro() { return gx + "," + gy + "," + gz; }
        @JavascriptInterface public void sensors(final boolean on) { main.post(new Runnable() { @Override public void run() { wantSensors = on; listen(); } }); }
        @JavascriptInterface public void ready(final String kind) { Log.i(TAG, "READY " + kind); main.post(new Runnable() { @Override public void run() { ready = true; main.removeCallbacks(watchdog); } }); }
        @JavascriptInterface public void failed(final String why) { main.post(new Runnable() { @Override public void run() { if (safe) { ready = true; main.removeCallbacks(watchdog); } else recover(why); } }); }
    }

    /** Serves the game's files out of the app package and refuses everything else. */
    class Files extends WebViewClient {
        final Map<String, String> types = new HashMap<String, String>();
        Files() { types.put("html", "text/html"); types.put("js", "text/javascript"); types.put("css", "text/css"); types.put("png", "image/png"); types.put("webp", "image/webp"); types.put("svg", "image/svg+xml"); types.put("woff2", "font/woff2"); types.put("webmanifest", "application/manifest+json"); types.put("txt", "text/plain"); }

        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            if ("data".equals(r.getUrl().getScheme()) || "blob".equals(r.getUrl().getScheme())) return null;
            String p = r.getUrl().getPath(), type = p == null ? null : types.get(p.substring(p.lastIndexOf('.') + 1));
            if (HOST.equals(r.getUrl().getHost()) && type != null && !p.contains("..")) {
                try {
                    Map<String, String> h = new HashMap<String, String>(); h.put("Cache-Control", "no-store");
                    boolean text = type.startsWith("text") || type.endsWith("json") || type.endsWith("xml");
                    return new WebResourceResponse(type, text ? "utf-8" : null, 200, "OK", h, getAssets().open("www" + p));
                } catch (IOException e) { Log.w(TAG, "Missing file " + p); }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { if (v == web) recover(d.didCrash() ? "drawing process crashed" : "drawing process was stopped to free memory"); return true; }
    }
}
