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
                    if (o.optString("code").equals(g.optString("code"))) g.put("seen", Math.max(g.optInt("seen"), o.optInt("seen")));
                }
            }
            p.edit().putString("cfg", next.toString()).apply();
            DailyCheckJob.schedule(c, games != null && games.length() > 0);
            call.resolve();
        } catch (Exception e) {
            call.reject("sync failed");
        }
    }

    /** Android's share panel: the WebView has no navigator.share. { title, text } */
    @PluginMethod
    public void share(PluginCall call) {
        Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
        try {
            getActivity().startActivity(Intent.createChooser(send, call.getString("title", "")));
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

    /** The code of the game whose notification was tapped, once. */
    @PluginMethod
    public void consumeOpen(PluginCall call) {
        JSObject r = new JSObject();
        r.put("code", MainActivity.openCode == null ? "" : MainActivity.openCode);
        MainActivity.openCode = null;
        call.resolve(r);
    }
}
