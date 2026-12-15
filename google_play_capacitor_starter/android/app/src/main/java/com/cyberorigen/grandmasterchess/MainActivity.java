package com.cyberorigen.grandmasterchess;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private long lastBack = 0;

    static volatile String openCode = null;   // daily game whose notification was tapped
    static volatile boolean openPuzzle = false; // the puzzle reminder was tapped
    static volatile boolean visible = false;
    // something another app shared with us, or a tapped invite link, until the page asks for it
    static volatile Uri sharedUri = null;
    static volatile String sharedText = null;
    static volatile String invite = null;       // "live:CODE" or "daily:CODE"

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DailyPlugin.class);
        if (savedInstanceState == null) remember(getIntent());
        super.onCreate(savedInstanceState);
        // Back asks the page first: it closes a sheet, leaves a review or goes back a tab.
        // If the page has nothing to close, the first press shows "press back again" and a second one within 2 s exits.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() == null || getBridge().getWebView() == null) { finish(); return; }
                getBridge().getWebView().evaluateJavascript(
                    "(function(){try{return window.__gmBack?window.__gmBack():'exit'}catch(e){return 'exit'}})()",
                    value -> {
                        if (value != null && value.contains("handled")) return;
                        long now = System.currentTimeMillis();
                        if (now - lastBack < 2000) { finish(); } else { lastBack = now; }
                    });
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        remember(intent);
        super.onNewIntent(intent);
        tellPage();
    }

    // the page may already be on screen, so it is told that something arrived
    private void tellPage() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        getBridge().getWebView().post(() -> getBridge().getWebView().evaluateJavascript("window.__gmShared && window.__gmShared()", null));
    }

    @Override
    public void onResume() { super.onResume(); visible = true; }

    @Override
    public void onPause() { visible = false; super.onPause(); }

    private void rememberShared(Intent intent) {
        if (intent == null || (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        String action = intent.getAction();
        Uri data = intent.getData();
        if (Intent.ACTION_SEND.equals(action)) {
            Uri stream = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if (stream != null) sharedUri = stream;
            else if (text != null && text.length() <= 500000) sharedText = text.toString();
        } else if (Intent.ACTION_VIEW.equals(action) && data != null) {
            if ("content".equals(data.getScheme())) { sharedUri = data; return; }
            // grandmasterchess://join/CODE, or https://<relay>/j/CODE (live) and /d/CODE (daily)
            String code = data.getLastPathSegment();
            boolean daily = "daily".equals(data.getHost()) || (data.getPath() != null && data.getPath().startsWith("/d/"));
            String path = data.getPath();
            if (path != null && path.matches("/k/[A-Z2-9]{12}/[A-Za-z0-9_-]{20,2000}")) invite = "club:" + path;       // a club's join link
            else if (code != null && code.matches("[A-Z2-9]{6}")) invite = (daily ? "daily:" : "live:") + code;
        }
    }

    private void remember(Intent intent) {
        rememberShared(intent);
        String code = intent == null ? null : intent.getStringExtra("daily");
        if (code != null && code.matches("[A-Z2-9]{6}")) openCode = code;
        if (intent != null && intent.getBooleanExtra("puzzle", false) && (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) openPuzzle = true;
    }
}
