package mg.arapotona.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.SystemClock;
import java.io.File;
import java.io.IOException;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The one voice note being recorded (AAC in .m4a), shared by RecorderPlugin and RecorderService.
 * It lives outside the WebView, so it keeps recording with the screen off or the app in the
 * background; the foreground service only keeps the process alive and shows the notification.
 *
 * A finished take is remembered as "unclaimed" until JS takes it into a memory form (claim). If
 * the app was gone when the user tapped Stop in the notification, the next launch offers it, so a
 * recording is never lost silently and never deleted without the user (AGENTS.md rule 4).
 */
final class Recording {

    private static final String PREFS = "recording";
    private static final String UNCLAIMED = "unclaimed";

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
    static JSONObject stop(Context context, boolean keep) {
        JSONObject result;
        synchronized (Recording.class) {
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
                forget(context);
                return null;
            }
            result = take(doneId, file, duration);
            remember(context, result);
        }
        Listener l = listener;
        if (l != null) l.stopped(result);
        return result;
    }

    static JSONObject unclaimed(Context context) {
        if (active()) return null;
        String json = prefs(context).getString(UNCLAIMED, null);
        if (json == null) return null;
        try {
            JSONObject take = new JSONObject(json);
            File file = new File(context.getFilesDir(), take.getString("filePath"));
            if (!file.isFile()) {
                forget(context);
                return null;
            }
            take.put("sizeBytes", file.length());
            return take;
        } catch (JSONException e) {
            forget(context);
            return null;
        }
    }

    static void forget(Context context) {
        prefs(context).edit().remove(UNCLAIMED).apply();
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
        prefs(context).edit().putString(UNCLAIMED, take.toString()).apply();
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
}
