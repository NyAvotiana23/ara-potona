package mg.arapotona.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import org.json.JSONObject;

/**
 * Foreground service (type microphone) that keeps a voice note recording with the screen off.
 * Its notification is generic (no memory content on the lock screen) and has one Stop button;
 * tapping it brings the app back. Pause and resume stay in the app.
 */
public class RecorderService extends Service {

    static final String ACTION_STOP = "mg.arapotona.app.recording.STOP";
    static final String ACTION_REFRESH = "mg.arapotona.app.recording.REFRESH";
    private static final String CHANNEL = "ara-potona-recording";
    private static final int NOTIFICATION_ID = 7001;

    /** The take this instance was started for. */
    private String takeId;

    /** Updates the notification (paused / recording) or lets the service leave once idle. */
    static void refresh(Context context) {
        try {
            context.startService(new Intent(context, RecorderService.class).setAction(ACTION_REFRESH));
        } catch (IllegalStateException e) {
            // App in the background and service already gone: nothing to refresh.
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        if (ACTION_STOP.equals(action)) finishTake();
        boolean active = Recording.active();
        // No action = startForegroundService: Android kills the app if startForeground does not
        // follow, even when the take was already stopped in between (two quick taps).
        if (active || action == null) {
            ServiceCompat.startForeground(
                this,
                NOTIFICATION_ID,
                notification(),
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.R ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE : 0
            );
        }
        if (active) {
            takeId = Recording.id();
        } else {
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
            stopSelf(startId); // not stopSelf(): a new take may have asked for the service meanwhile
        }
        return START_NOT_STICKY;
    }

    /** Ends the take from outside the app's own Stop button, and hands it to the open form. */
    private void finishTake() {
        JSONObject take = Recording.stop(this, true);
        Recording.Listener listener = Recording.listener;
        if (take != null && listener != null) listener.stopped(take);
    }

    /** Swiped away from recents: finish the file properly rather than leave it unreadable. */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        finishTake();
        stopSelf();
    }

    @Override
    public void onDestroy() {
        // The system is tearing us down: an .m4a is only readable once stopped. A newer take has
        // its own service instance and must go on.
        if (takeId != null && takeId.equals(Recording.id())) finishTake();
        super.onDestroy();
    }

    private Notification notification() {
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager.getNotificationChannel(CHANNEL) == null) {
            manager.createNotificationChannel(
                new NotificationChannel(CHANNEL, getString(R.string.recording_channel), NotificationManager.IMPORTANCE_LOW)
            );
        }
        int immutable = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent open = PendingIntent.getActivity(
            this,
            0,
            new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            immutable
        );
        PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, RecorderService.class).setAction(ACTION_STOP), immutable);
        boolean paused = Recording.paused();
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_ara)
            .setContentTitle(getString(paused ? R.string.recording_paused : R.string.recording_title))
            .setContentIntent(open)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .addAction(0, getString(R.string.recording_stop), stop);
        if (!paused) {
            // Running clock in the notification, without waking the app every second.
            builder.setUsesChronometer(true).setWhen(System.currentTimeMillis() - Recording.elapsed()).setShowWhen(true);
        }
        return builder.build();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
