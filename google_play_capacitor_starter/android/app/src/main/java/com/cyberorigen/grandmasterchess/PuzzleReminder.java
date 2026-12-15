package com.cyberorigen.grandmasterchess;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.util.Calendar;

/** The opt-in daily puzzle reminder. Works offline: one inexact alarm a day, set again after it rings or the phone restarts. */
public class PuzzleReminder extends BroadcastReceiver {
    static final String PREFS = "remind";
    private static final String CHANNEL = "puzzle";
    private static final String RING = "com.cyberorigen.grandmasterchess.PUZZLE_REMINDER";
    private static final int ID = 4102;

    /** Sets the next alarm from what is stored, or removes it when the reminder is off. */
    static void schedule(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent ring = PendingIntent.getBroadcast(c, ID, new Intent(c, PuzzleReminder.class).setAction(RING),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (!p.getBoolean("on", false)) { am.cancel(ring); return; }
        Calendar next = Calendar.getInstance();
        next.set(Calendar.HOUR_OF_DAY, p.getInt("hour", 19));
        next.set(Calendar.MINUTE, p.getInt("minute", 0));
        next.set(Calendar.SECOND, 0);
        next.set(Calendar.MILLISECOND, 0);
        if (next.getTimeInMillis() <= System.currentTimeMillis()) next.add(Calendar.DATE, 1);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), ring);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        if (RING.equals(intent.getAction())) ring(c);
        schedule(c);                       // the next day, or again after a restart, an update or a clock change
    }

    private static void ring(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        Calendar now = Calendar.getInstance();
        // the same date format the page uses for "solved today"
        String today = now.get(Calendar.YEAR) + "-" + (now.get(Calendar.MONTH) + 1) + "-" + now.get(Calendar.DAY_OF_MONTH);
        NotificationManagerCompat m = NotificationManagerCompat.from(c);
        if (!p.getBoolean("on", false) || today.equals(p.getString("done", "")) || MainActivity.visible || !m.areNotificationsEnabled()) return;
        String title = p.getString("title", "");
        if (Build.VERSION.SDK_INT >= 26) {
            c.getSystemService(NotificationManager.class)
                .createNotificationChannel(new NotificationChannel(CHANNEL, title, NotificationManager.IMPORTANCE_DEFAULT));
        }
        Intent open = new Intent(c, MainActivity.class).putExtra("puzzle", true)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Notification n = new NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_daily)
            .setContentTitle(title)
            .setContentText(p.getString("text", ""))
            .setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(c, ID, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
            .build();
        try { m.notify(ID, n); } catch (SecurityException ignored) { /* permission withdrawn */ }
    }
}
