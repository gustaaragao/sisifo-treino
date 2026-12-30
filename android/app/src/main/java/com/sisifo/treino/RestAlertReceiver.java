package com.sisifo.treino;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

public class RestAlertReceiver extends BroadcastReceiver {

    public static final String CHANNEL_ALERT = "sisifo_rest_alert";
    public static final String CHANNEL_VIBRATE = "sisifo_rest_vibrate";
    public static final String CHANNEL_SILENT = "sisifo_rest_silent";
    public static final int NOTIFICATION_ID = 4101;

    public static final String EXTRA_LABEL = "label";
    public static final String EXTRA_SOUND = "sound";
    public static final String EXTRA_VIBRATE = "vibrate";

    private static final long[] VIBE_PATTERN = new long[]{0L, 220L, 100L, 220L, 100L, 320L};

    public static void ensureChannels(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        AudioAttributes audioAttrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();

        NotificationChannel alertChannel = new NotificationChannel(
                CHANNEL_ALERT,
                "Descanso (som e vibração)",
                NotificationManager.IMPORTANCE_HIGH
        );
        alertChannel.setDescription("Avisa quando o cronômetro de descanso termina.");
        alertChannel.enableVibration(true);
        alertChannel.setVibrationPattern(VIBE_PATTERN);
        alertChannel.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION), audioAttrs);
        nm.createNotificationChannel(alertChannel);

        NotificationChannel vibeChannel = new NotificationChannel(
                CHANNEL_VIBRATE,
                "Descanso (apenas vibração)",
                NotificationManager.IMPORTANCE_HIGH
        );
        vibeChannel.setDescription("Avisa com vibração quando o descanso termina.");
        vibeChannel.enableVibration(true);
        vibeChannel.setVibrationPattern(VIBE_PATTERN);
        vibeChannel.setSound(null, null);
        nm.createNotificationChannel(vibeChannel);

        NotificationChannel silentChannel = new NotificationChannel(
                CHANNEL_SILENT,
                "Descanso (silencioso)",
                NotificationManager.IMPORTANCE_DEFAULT
        );
        silentChannel.setDescription("Notificação silenciosa ao concluir descanso.");
        silentChannel.enableVibration(false);
        silentChannel.setSound(null, null);
        nm.createNotificationChannel(silentChannel);
    }

    public static void cancelNotification(Context context) {
        try {
            NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID);
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        ensureChannels(context);

        if (Build.VERSION.SDK_INT >= 33) {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                return;
            }
        }

        String label = intent != null ? intent.getStringExtra(EXTRA_LABEL) : null;
        if (label == null || label.trim().isEmpty()) {
            label = "Descanso";
        }
        boolean sound = intent == null || intent.getBooleanExtra(EXTRA_SOUND, true);
        boolean vibrate = intent == null || intent.getBooleanExtra(EXTRA_VIBRATE, true);

        String channelId = sound ? CHANNEL_ALERT : (vibrate ? CHANNEL_VIBRATE : CHANNEL_SILENT);

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent tapIntent = PendingIntent.getActivity(context, 0, openIntent, piFlags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("Descanso concluído!")
                .setContentText(label + " · Bora para a próxima série")
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setAutoCancel(true)
                .setContentIntent(tapIntent);

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            int defaults = 0;
            if (sound) defaults |= NotificationCompat.DEFAULT_SOUND;
            if (vibrate) {
                defaults |= NotificationCompat.DEFAULT_VIBRATE;
                builder.setVibrate(VIBE_PATTERN);
            }
            builder.setDefaults(defaults);
        }

        try {
            NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, builder.build());
        } catch (SecurityException ignored) {
        }
    }
}
