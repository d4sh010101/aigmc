package com.cyberorigen.grandmasterchess;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONObject;

/** About every 30 minutes, asks the relay whether it is the player's turn in a daily game with alerts on. */
public class DailyCheckJob extends JobService {
    static final String PREFS = "daily";
    private static final String CHANNEL = "turns";
    private static final int JOB_ID = 4101;
    private static final long PERIOD_MS = 30 * 60 * 1000L;

    static void schedule(Context c, boolean wanted) {
        JobScheduler s = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (!wanted) { s.cancel(JOB_ID); return; }
        if (s.getPendingJob(JOB_ID) != null) return;           // rescheduling would restart the wait
        s.schedule(new JobInfo.Builder(JOB_ID, new ComponentName(c, DailyCheckJob.class))
            .setPeriodic(PERIOD_MS)
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPersisted(true)                                // survives a restart of the phone
            .build());
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        new Thread(() -> {
            try { check(getApplicationContext()); } catch (Exception ignored) { /* try again next time */ }
            jobFinished(params, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) { return false; }

    private static void check(Context c) throws Exception {
        if (MainActivity.visible) return;                      // the player is looking at the app
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String before = p.getString("cfg", "{}");
        JSONObject cfg = new JSONObject(before);
        JSONArray games = cfg.optJSONArray("games");
        if (games == null) return;
        String url = cfg.getString("url");
        for (int i = 0; i < games.length(); i++) {
            JSONObject g = games.getJSONObject(i);
            if (g.optBoolean("done")) continue;
            JSONObject reply;
            try { reply = fetch(url + "/daily/" + g.getString("code"), g.getString("id")); } catch (Exception e) { continue; }
            JSONObject s = reply.optJSONObject("g");
            if (s == null) { if ("noroom".equals(reply.optString("e"))) g.put("done", true); continue; }
            int moves = s.getJSONArray("moves").length();
            String name = g.optString("name");
            if (!s.optString("result").isEmpty()) {
                notify(c, g.getString("code"), cfg.optString("title"), cfg.optString("endTitle", cfg.optString("title")), cfg.optString("end").replace("{name}", name));
                g.put("done", true);
            } else if (moves > g.optInt("seen") && moves % 2 == g.getInt("color")) {
                notify(c, g.getString("code"), cfg.optString("title"), cfg.optString("title"), cfg.optString("turn").replace("{name}", name));
                g.put("seen", moves);
            }
        }
        // the app may have saved newer settings while the check ran; keep those
        if (before.equals(p.getString("cfg", "{}"))) p.edit().putString("cfg", cfg.toString()).apply();
    }

    private static JSONObject fetch(String url, String id) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        try {
            h.setConnectTimeout(15000);
            h.setReadTimeout(15000);
            h.setRequestMethod("POST");
            h.setDoOutput(true);
            try (OutputStream o = h.getOutputStream()) {
                o.write(new JSONObject().put("op", "get").put("id", id).toString().getBytes(StandardCharsets.UTF_8));
            }
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            try (InputStream in = h.getInputStream()) {
                byte[] buf = new byte[4096];
                for (int n; (n = in.read(buf)) > 0 && b.size() < 100000; ) b.write(buf, 0, n);
            }
            return new JSONObject(b.toString("UTF-8"));
        } finally {
            h.disconnect();
        }
    }

    private static void notify(Context c, String code, String channelName, String title, String text) {
        NotificationManagerCompat m = NotificationManagerCompat.from(c);
        if (!m.areNotificationsEnabled()) return;
        if (Build.VERSION.SDK_INT >= 26) {
            c.getSystemService(NotificationManager.class)
                .createNotificationChannel(new NotificationChannel(CHANNEL, channelName, NotificationManager.IMPORTANCE_DEFAULT));
        }
        Intent open = new Intent(c, MainActivity.class)
            .putExtra("daily", code)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Notification n = new NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_daily)
            .setContentTitle(title)
            .setContentText(text)
            .setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(c, code.hashCode(), open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
            .build();
        try { m.notify(code.hashCode(), n); } catch (SecurityException ignored) { /* permission withdrawn */ }
    }
}
