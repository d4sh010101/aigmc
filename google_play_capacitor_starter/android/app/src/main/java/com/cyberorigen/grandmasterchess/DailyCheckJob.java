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

/** About every 30 minutes, asks the relay what is new in the daily games with alerts on. */
public class DailyCheckJob extends JobService {
    static final String PREFS = "daily";
    private static final String CHANNEL = "turns";
    private static final int JOB_ID = 4101;
    private static final long PERIOD_MS = 30 * 60 * 1000L;
    private static final long WARN_MS = 6 * 60 * 60 * 1000L;      // the page uses the same six hours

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
                notify(c, "turn", cfg, g, cfg.optString("endTitle"), cfg.optString("end"), name);
                g.put("done", true);
                continue;
            }
            int color = g.getInt("color");
            boolean started = s.optBoolean("started"), mine = started && moves % 2 == color;
            // the friend's name is only known once they have joined
            JSONObject opp = s.optJSONObject("opp");
            if (name.isEmpty() || !g.optBoolean("joined")) name = opp == null ? name : opp.optString("name", name);
            if (started && !g.optBoolean("joined")) {
                if (color == 0 && moves == 0) notify(c, "turn", cfg, g, cfg.optString("joinTitle"), cfg.optString("join"), name);
                g.put("joined", true);
            }
            if (mine && moves > g.optInt("seen")) {
                notify(c, "turn", cfg, g, cfg.optString("title"), cfg.optString("turn"), name);
                g.put("seen", moves);
            }
            boolean offered = !s.isNull("drawBy") && s.optInt("drawBy", -1) == (color ^ 1);
            if (offered && !g.optBoolean("drawSeen")) notify(c, "draw", cfg, g, cfg.optString("drawTitle"), cfg.optString("draw"), name);
            g.put("drawSeen", offered);
            // one warning for each move's deadline, in its last hours
            long deadline = s.optLong("deadline"), left = deadline - s.optLong("now", System.currentTimeMillis());
            if (mine && deadline > 0 && left > 0 && left <= WARN_MS && g.optLong("warned") != deadline) {
                notify(c, "late", cfg, g, cfg.optString("lateTitle"), cfg.optString("late"), name);
                g.put("warned", deadline);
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

    private static void notify(Context c, String tag, JSONObject cfg, JSONObject g, String title, String text, String name) {
        String code = g.optString("code"), channelName = cfg.optString("title");
        if (title.isEmpty() || text.isEmpty()) return;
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
            .setContentText(text.replace("{name}", name))
            .setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(c, code.hashCode(), open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
            .build();
        try { m.notify(tag, code.hashCode(), n); } catch (SecurityException ignored) { /* permission withdrawn */ }
    }
}
