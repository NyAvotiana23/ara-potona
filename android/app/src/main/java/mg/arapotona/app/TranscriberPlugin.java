package mg.arapotona.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * Voice note transcription on the phone (Whisper). The model is downloaded once, only when the
 * user asks, checked against a pinned SHA-256, and kept in private storage. No audio and no text
 * ever leaves the phone: the download is the only network use, and it carries nothing personal.
 */
@CapacitorPlugin(name = "Transcriber")
public class TranscriberPlugin extends Plugin {

    // ponytail: one model, "base" quantised (57 MB): fair French on mid-range phones. Offer
    // "small" (~190 MB) as an option if users ask for better accuracy.
    private static final String MODEL_URL =
        "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin";
    private static final String MODEL_SHA256 = "422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898";
    private static final long MODEL_BYTES = 59_707_625L;

    private volatile boolean downloading;

    private File model() {
        return new File(getContext().getFilesDir(), "models/ggml-base-q5_1.bin");
    }

    /** { supported, installed, bytes }: `bytes` is the download size. */
    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(
            new JSObject()
                .put("supported", Whisper.SUPPORTED)
                .put("installed", model().isFile())
                .put("bytes", MODEL_BYTES)
        );
    }

    /** Downloads the model; emits "progress" { received, total }. */
    @PluginMethod
    public void download(PluginCall call) {
        if (downloading) {
            call.reject("already downloading");
            return;
        }
        downloading = true;
        getBridge().execute(() -> {
            File target = model();
            File part = new File(target.getPath() + ".part");
            try {
                File dir = target.getParentFile();
                if (dir != null && !dir.isDirectory() && !dir.mkdirs()) throw new IOException("mkdir");
                HttpURLConnection http = (HttpURLConnection) new URL(MODEL_URL).openConnection();
                http.setConnectTimeout(20_000);
                http.setReadTimeout(30_000);
                if (http.getResponseCode() != 200) throw new IOException("HTTP " + http.getResponseCode());
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                long received = 0;
                int lastPercent = -1;
                try (InputStream in = http.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                    byte[] buffer = new byte[64 * 1024];
                    for (int n = in.read(buffer); n > 0; n = in.read(buffer)) {
                        out.write(buffer, 0, n);
                        digest.update(buffer, 0, n);
                        received += n;
                        int percent = (int) (received * 100 / MODEL_BYTES);
                        if (percent != lastPercent) {
                            lastPercent = percent;
                            notifyListeners("progress", new JSObject().put("received", received).put("total", MODEL_BYTES));
                        }
                    }
                } finally {
                    http.disconnect();
                }
                if (received != MODEL_BYTES || !MODEL_SHA256.equals(hex(digest.digest()))) {
                    throw new IOException("Model checksum mismatch");
                }
                if (!part.renameTo(target)) throw new IOException("rename");
                call.resolve();
            } catch (Exception e) {
                //noinspection ResultOfMethodCallIgnored
                part.delete();
                call.reject("download failed", e);
            } finally {
                downloading = false;
            }
        });
    }

    /** Frees the space taken by the model; transcriptions already made stay. */
    @PluginMethod
    public void remove(PluginCall call) {
        //noinspection ResultOfMethodCallIgnored
        model().delete();
        call.resolve();
    }

    /** { path } (relative to Directory.Data) → { text }. */
    @PluginMethod
    public void transcribe(PluginCall call) {
        String path = call.getString("path");
        if (path == null) {
            call.reject("path is required");
            return;
        }
        if (!Whisper.SUPPORTED || !model().isFile()) {
            call.reject("unavailable");
            return;
        }
        getBridge().execute(() -> {
            try {
                File root = getContext().getFilesDir().getCanonicalFile();
                File audio = new File(root, path).getCanonicalFile();
                if (!audio.getPath().startsWith(root.getPath() + File.separator)) {
                    throw new IOException("Path outside private storage");
                }
                call.resolve(new JSObject().put("text", Whisper.transcribe(model(), audio)));
            } catch (Exception e) {
                call.reject("transcription failed", e);
            }
        });
    }

    private static String hex(byte[] bytes) {
        StringBuilder out = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) out.append(String.format("%02x", b));
        return out.toString();
    }
}
