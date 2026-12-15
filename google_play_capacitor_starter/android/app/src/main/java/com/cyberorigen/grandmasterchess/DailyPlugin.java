package com.cyberorigen.grandmasterchess;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import androidx.activity.result.ActivityResult;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.FileProvider;
import android.content.ClipData;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Bridge for the opt-in "your turn" alerts of daily games. The page keeps the games; this stores what the check needs. */
@CapacitorPlugin(name = "Daily", permissions = { @Permission(alias = "notify", strings = { Manifest.permission.POST_NOTIFICATIONS }) })
public class DailyPlugin extends Plugin {

    /** Ask for permission to notify. Resolves { granted }. */
    @PluginMethod
    public void ask(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notify") != PermissionState.GRANTED) {
            requestPermissionForAlias("notify", call, "asked");
            return;
        }
        asked(call);
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        call.resolve(r);
    }

    /** { url, title, turn, end, games:[{code,id,color,seen,name}] } : only games with alerts switched on. */
    @PluginMethod
    public void sync(PluginCall call) {
        Context c = getContext();
        try {
            JSONObject next = new JSONObject(call.getData().toString());
            SharedPreferences p = c.getSharedPreferences(DailyCheckJob.PREFS, Context.MODE_PRIVATE);
            JSONObject old = new JSONObject(p.getString("cfg", "{}"));
            JSONArray games = next.optJSONArray("games"), before = old.optJSONArray("games");
            for (int i = 0; games != null && i < games.length(); i++) {
                JSONObject g = games.getJSONObject(i);
                for (int k = 0; before != null && k < before.length(); k++) {
                    JSONObject o = before.getJSONObject(k);
                    // never go back to an older move count than the check has already seen
                    if (!o.optString("code").equals(g.optString("code"))) continue;
                    g.put("seen", Math.max(g.optInt("seen"), o.optInt("seen")));
                    g.put("joined", g.optBoolean("joined") || o.optBoolean("joined"));
                    g.put("drawSeen", g.optBoolean("drawSeen") || o.optBoolean("drawSeen"));
                    if (o.has("warned")) g.put("warned", o.optLong("warned"));
                }
            }
            p.edit().putString("cfg", next.toString()).apply();
            DailyCheckJob.schedule(c, games != null && games.length() > 0);
            call.resolve();
        } catch (Exception e) {
            call.reject("sync failed");
        }
    }

    /** Keeps the screen from sleeping while a live game is on. { on } Needs no permission. */
    @PluginMethod
    public void keepAwake(PluginCall call) {
        boolean on = call.getBoolean("on", false);
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
        call.resolve();
    }

    /** Android's share panel: the WebView has no navigator.share. { title, text } */
    @PluginMethod
    public void share(PluginCall call) {
        Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
        try {
            // leave this app out of the list: it takes shared text, but not its own
            Intent chooser = Intent.createChooser(send, call.getString("title", ""))
                .putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, new android.content.ComponentName[] { new android.content.ComponentName(getContext(), MainActivity.class) });
            getActivity().startActivity(chooser);
            call.resolve();
        } catch (Exception e) {
            call.reject("share failed");
        }
    }

    /** Android's "save to" screen, for the backup file. { name, text } resolves { saved }. */
    @PluginMethod
    public void saveFile(PluginCall call) {
        Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json").putExtra(Intent.EXTRA_TITLE, call.getString("name", "backup.json"));
        try {
            startActivityForResult(call, create, "saved");
        } catch (Exception e) {
            call.reject("save failed");
        }
    }

    @ActivityCallback
    private void saved(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject r = new JSObject();
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) { r.put("saved", false); call.resolve(r); return; }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(uri)) {
            out.write(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
            r.put("saved", true);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("save failed");
        }
    }

    /** Shares a file (a game as .pgn, or a picture of the board). { name, mime, text | base64, message, title } */
    @PluginMethod
    public void shareFile(PluginCall call) {
        try {
            Context c = getContext();
            File dir = new File(c.getCacheDir(), "share");
            if (!dir.exists() && !dir.mkdirs()) { call.reject("share failed"); return; }
            File[] old = dir.listFiles();
            if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 3600000L) f.delete();
            String name = call.getString("name", "chess.txt").replaceAll("[^A-Za-z0-9._-]", "_");
            File file = new File(dir, name);
            String base64 = call.getString("base64");
            try (OutputStream out = new FileOutputStream(file)) {
                out.write(base64 != null ? Base64.decode(base64, Base64.DEFAULT) : call.getString("text", "").getBytes(StandardCharsets.UTF_8));
            }
            Uri uri = FileProvider.getUriForFile(c, c.getPackageName() + ".fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND).setType(call.getString("mime", "text/plain")).putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(ClipData.newRawUri(name, uri));
            String message = call.getString("message", "");
            if (!message.isEmpty()) send.putExtra(Intent.EXTRA_TEXT, message);
            getActivity().startActivity(Intent.createChooser(send, call.getString("title", "")).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
            call.resolve();
        } catch (Exception e) {
            call.reject("share failed");
        }
    }

    /** What another app shared with us, or a tapped invite, once. { kind: none|invite|text|image|big, ... } */
    @PluginMethod
    public void consumeShared(PluginCall call) {
        JSObject r = new JSObject();
        String invite = MainActivity.invite, text = MainActivity.sharedText;
        Uri uri = MainActivity.sharedUri;
        MainActivity.invite = null; MainActivity.sharedText = null; MainActivity.sharedUri = null;
        r.put("kind", "none");
        try {
            if (invite != null) { r.put("kind", "invite"); r.put("code", invite); }
            else if (text != null) { r.put("kind", "text"); r.put("text", text); }
            else if (uri != null && "content".equals(uri.getScheme())
                    // never read through our own provider: that would let another app point us at our own files
                    && !(getContext().getPackageName() + ".fileprovider").equals(uri.getAuthority())) {
                String mime = getContext().getContentResolver().getType(uri);
                boolean image = mime != null && mime.startsWith("image/");
                byte[] bytes = readAll(uri, image ? 12000000 : 500000);
                if (bytes == null) r.put("kind", "big");
                else if (image) { r.put("kind", "image"); r.put("data", "data:" + mime + ";base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)); }
                else { r.put("kind", "text"); r.put("text", new String(bytes, StandardCharsets.UTF_8)); }
            }
            call.resolve(r);
        } catch (Exception e) {
            call.reject("could not read");
        }
    }

    private byte[] readAll(Uri uri, int max) throws java.io.IOException {
        try (InputStream in = getContext().getContentResolver().openInputStream(uri)) {
            if (in == null) throw new java.io.IOException("no stream");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[65536];
            for (int n; (n = in.read(buf)) > 0; ) { out.write(buf, 0, n); if (out.size() > max) return null; }
            return out.toByteArray();
        }
    }

    /** Deletes the camera photos taken for "Take a photo", once the page has read them. */
    @PluginMethod
    public void clearPhotos(PluginCall call) {
        File dir = getContext().getExternalFilesDir(android.os.Environment.DIRECTORY_PICTURES);
        File[] files = dir == null ? null : dir.listFiles();
        if (files != null) for (File f : files) if (f.getName().startsWith("JPEG_")) f.delete();
        call.resolve();
    }

    /** The daily puzzle reminder. { on, time "HH:MM", done: the date it was last solved, title, text } */
    @PluginMethod
    public void reminder(PluginCall call) {
        Context c = getContext();
        String[] time = call.getString("time", "19:00").split(":");
        int hour = 19, minute = 0;
        try { hour = Integer.parseInt(time[0]); minute = Integer.parseInt(time[1]); } catch (Exception ignored) { /* keep 19:00 */ }
        c.getSharedPreferences(PuzzleReminder.PREFS, Context.MODE_PRIVATE).edit()
            .putBoolean("on", call.getBoolean("on", false)).putInt("hour", hour).putInt("minute", minute)
            .putString("done", call.getString("done", "")).putString("title", call.getString("title", "")).putString("text", call.getString("text", "")).apply();
        PuzzleReminder.schedule(c);
        call.resolve();
    }

    /** What a tapped notification asks to open, once. */
    @PluginMethod
    public void consumeOpen(PluginCall call) {
        JSObject r = new JSObject();
        r.put("code", MainActivity.openCode == null ? "" : MainActivity.openCode);
        r.put("puzzle", MainActivity.openPuzzle);
        MainActivity.openCode = null;
        MainActivity.openPuzzle = false;
        call.resolve(r);
    }
}
