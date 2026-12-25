package com.ivory37.iptv;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import org.json.JSONObject;

/** Avisos de la guía. Se guardan para reprogramarlos cuando el dispositivo se reinicia. */
public class Reminders extends BroadcastReceiver {
    private static final String CHANNEL = "guia";

    static String idOf(Intent intent) {
        Uri data = intent == null ? null : intent.getData();
        return data != null && "ivoryreminder".equals(data.getScheme()) ? data.getSchemeSpecificPart() : null;
    }
    static void schedule(Context context, String id, String title, String channel, long start) {
        try {
            store(context).edit().putString(id, new JSONObject().put("title", title).put("channel", channel).put("start", start).toString()).apply();
            alarm(context, id, start);
        } catch (org.json.JSONException ignored) {}
    }
    static void cancel(Context context, String id) {
        store(context).edit().remove(id).apply();
        ((AlarmManager) context.getSystemService(Context.ALARM_SERVICE)).cancel(broadcast(context, id));
        ((NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(id, 1);
    }
    private static SharedPreferences store(Context context) { return context.getSharedPreferences("reminders", Context.MODE_PRIVATE); }
    private static PendingIntent broadcast(Context context, String id) {
        Intent intent = new Intent(context, Reminders.class).setData(Uri.fromParts("ivoryreminder", id, null));
        return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    private static void alarm(Context context, String id, long start) {
        ((AlarmManager) context.getSystemService(Context.ALARM_SERVICE))
            .setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, start - 60000, broadcast(context, id));
    }

    @Override public void onReceive(Context context, Intent intent) {
        SharedPreferences saved = store(context);
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) {
            for (String id : saved.getAll().keySet()) {
                try {
                    long start = new JSONObject(saved.getString(id, "{}")).getLong("start");
                    if (start > System.currentTimeMillis()) alarm(context, id, start);
                    else saved.edit().remove(id).apply();
                } catch (org.json.JSONException ignored) {}
            }
            return;
        }
        String id = idOf(intent), json = id == null ? null : saved.getString(id, null);
        if (json == null) return;
        saved.edit().remove(id).apply();
        try { show(context, id, new JSONObject(json)); } catch (org.json.JSONException ignored) {}
    }
    private static void show(Context context, String id, JSONObject reminder) {
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Recordatorios de TV", NotificationManager.IMPORTANCE_HIGH));
            builder = new Notification.Builder(context, CHANNEL);
        } else builder = new Notification.Builder(context);
        Intent open = new Intent(context, Player.class).setData(Uri.fromParts("ivoryreminder", id, null))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        manager.notify(id, 1, builder.setSmallIcon(android.R.drawable.ic_popup_reminder).setContentTitle(reminder.optString("title"))
            .setContentText("Empieza ahora en " + reminder.optString("channel")).setAutoCancel(true)
            .setContentIntent(PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
    }
}
