package mg.arapotona.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.SystemClock;
import java.io.File;
import java.io.IOException;
import java.util.Map;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The one voice note being recorded (AAC in .m4a), shared by RecorderPlugin and RecorderService.
 * It lives outside the WebView, so it keeps recording with the screen off or the app in the
 * background; the foreground service only keeps the process alive and shows the notification.
 *
 * A finished take is remembered as "unclaimed" until JS takes it into a memory form (claim). If
 * the app was gone when the user tapped Stop in the notification, the next launch offers it, so a
 * recording is never lost silently and never deleted without the user (AGENTS.md rule 4). Each
 * take has its own entry: starting a new one must not make an older unclaimed one unreachable.
 */
final class Recording {

    private static final String PREFS = "recording";
    private static final String UNCLAIMED = "unclaimed"; // + ":" + id; bare key up to v0.4.1

    /** Told only about takes JS did not end itself: those it gets from its own stop() call. */
    interface Listener {
        void stopped(JSONObject take);
    }

    static Listener listener;

    private static MediaRecorder recorder;
    private static String id;
    private static long elapsedBefore; // ms recorded before the last resume
    private static long since; // elapsedRealtime of the last start/resume, 0 while paused

    private Recording() {}

    static synchronized boolean active() {
        return recorder != null;
    }

    static synchronized boolean paused() {
        return recorder != null && since == 0;
    }

    static synchronized long elapsed() {
        return elapsedBefore + (since == 0 ? 0 : SystemClock.elapsedRealtime() - since);
    }

    static synchronized String id() {
        return id;
    }

    static synchronized void start(Context context) throws IOException {
        if (recorder != null) throw new IllegalStateException("already recording");
        File dir = new File(context.getFilesDir(), "media/audio");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Cannot create audio folder");
        String newId = java.util.UUID.randomUUID().toString();
        File file = new File(dir, newId + ".m4a");
        MediaRecorder r = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? new MediaRecorder(context) : new MediaRecorder();
        try {
            r.setAudioSource(MediaRecorder.AudioSource.MIC);
            r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            r.setAudioChannels(1);
            r.setAudioSamplingRate(44_100);
            r.setAudioEncodingBitRate(96_000);
            r.setOutputFile(file.getPath());
            r.prepare();
            r.start();
        } catch (IOException | RuntimeException e) {
            r.release();
            //noinspection ResultOfMethodCallIgnored
            file.delete();
            throw e;
        }
        recorder = r;
        id = newId;
        elapsedBefore = 0;
        since = SystemClock.elapsedRealtime();
        // Written now: if the process dies mid-take, the next launch still knows the file exists.
        remember(context, take(newId, file, null));
    }

    static synchronized void pause() {
        if (recorder == null || since == 0) return;
        recorder.pause();
        elapsedBefore = elapsed();
        since = 0;
    }

    static synchronized void resume() {
        if (recorder == null || since != 0) return;
        recorder.resume();
        since = SystemClock.elapsedRealtime();
    }

    /** Ends the take. `keep` false deletes it (the user's own "discard"). Null when idle. */
    static synchronized JSONObject stop(Context context, boolean keep) {
        if (recorder == null) return null;
        long duration = elapsed();
        File file = new File(context.getFilesDir(), "media/audio/" + id + ".m4a");
        boolean ok = true;
        try {
            recorder.stop();
        } catch (RuntimeException e) {
            ok = false; // stopped right after start: no audio was written
        }
        recorder.release();
        recorder = null;
        String doneId = id;
        id = null;
        since = 0;
        elapsedBefore = 0;
        if (!keep || !ok) {
            //noinspection ResultOfMethodCallIgnored
            file.delete();
            forget(context, doneId);
            return null;
        }
        JSONObject result = take(doneId, file, duration);
        remember(context, result);
        return result;
    }

    static JSONObject unclaimed(Context context) {
        if (active()) return null;
        for (Map.Entry<String, ?> entry : prefs(context).getAll().entrySet()) {
            try {
                JSONObject take = new JSONObject(String.valueOf(entry.getValue()));
                File file = new File(context.getFilesDir(), take.getString("filePath"));
                if (file.isFile()) return take.put("sizeBytes", file.length());
            } catch (JSONException e) {
                // Unreadable entry: dropped below, like one whose file is gone.
            }
            prefs(context).edit().remove(entry.getKey()).apply();
        }
        return null;
    }

    static void forget(Context context, String takeId) {
        SharedPreferences prefs = prefs(context);
        SharedPreferences.Editor editor = prefs.edit().remove(UNCLAIMED + ":" + takeId);
        // The single entry written up to v0.4.1, if it is this take.
        if (prefs.getString(UNCLAIMED, "").contains(takeId)) editor.remove(UNCLAIMED);
        editor.apply();
    }

    private static JSONObject take(String takeId, File file, Long durationMs) {
        try {
            return new JSONObject()
                .put("id", takeId)
                .put("filePath", "media/audio/" + file.getName())
                .put("mimeType", "audio/mp4")
                .put("sizeBytes", file.length())
                .put("durationMs", durationMs == null ? JSONObject.NULL : durationMs);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void remember(Context context, JSONObject take) {
        prefs(context).edit().putString(UNCLAIMED + ":" + take.optString("id"), take.toString()).apply();
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
}
