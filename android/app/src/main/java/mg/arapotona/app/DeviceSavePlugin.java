package mg.arapotona.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.zip.Deflater;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Copies files out of the app's private storage into shared storage (gallery, music, downloads)
 * through MediaStore, and writes the data export as a zip streamed file by file, so large videos
 * never sit in memory. Android 10+ only: MediaStore needs no storage permission there.
 */
@CapacitorPlugin(name = "DeviceSave")
public class DeviceSavePlugin extends Plugin {

    private static final String FOLDER = "Ara-Potona";

    /** { path (relative to Directory.Data), name, mimeType, collection: image|video|audio|download } */
    @PluginMethod
    public void saveFile(PluginCall call) {
        String path = call.getString("path");
        String name = call.getString("name");
        String mime = call.getString("mimeType", "application/octet-stream");
        String collection = call.getString("collection", "download");
        if (path == null || name == null) {
            call.reject("path and name are required");
            return;
        }
        getBridge().execute(() -> {
            try {
                File source = privateFile(path);
                Uri uri = write(collection, name, mime, out -> copy(source, out));
                call.resolve(new JSObject().put("uri", uri.toString()));
            } catch (Exception e) {
                call.reject("save failed", e);
            }
        });
    }

    /** { name, entries: [{ name, path } | { name, text }] }: one zip in Download/Ara-Potona. */
    @PluginMethod
    public void exportZip(PluginCall call) {
        String name = call.getString("name");
        JSArray entries = call.getArray("entries");
        if (name == null || entries == null) {
            call.reject("name and entries are required");
            return;
        }
        getBridge().execute(() -> {
            try {
                Uri uri = write("download", name, "application/zip", out -> {
                    ZipOutputStream zip = new ZipOutputStream(out);
                    // Photos and videos are already compressed: favour speed.
                    zip.setLevel(Deflater.BEST_SPEED);
                    for (int i = 0; i < entries.length(); i++) {
                        JSONObject entry = entries.getJSONObject(i);
                        zip.putNextEntry(new ZipEntry(entry.getString("name")));
                        if (entry.has("text")) {
                            zip.write(entry.getString("text").getBytes(StandardCharsets.UTF_8));
                        } else {
                            File file = privateFile(entry.getString("path"));
                            // A file deleted meanwhile must not cancel the whole export.
                            if (file.exists()) copy(file, zip);
                        }
                        zip.closeEntry();
                    }
                    zip.finish();
                });
                call.resolve(new JSObject().put("uri", uri.toString()));
            } catch (Exception e) {
                call.reject("export failed", e);
            }
        });
    }

    private interface Writer {
        void write(OutputStream out) throws IOException, JSONException;
    }

    private Uri write(String collection, String name, String mime, Writer writer) throws Exception {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            throw new UnsupportedOperationException("Android 10 or later is required");
        }
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, directory(collection) + "/" + FOLDER);
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri uri = resolver.insert(target(collection), values);
        if (uri == null) throw new IOException("MediaStore insert failed");
        try (OutputStream out = resolver.openOutputStream(uri)) {
            if (out == null) throw new IOException("Cannot open output");
            writer.write(out);
        } catch (Exception e) {
            resolver.delete(uri, null, null); // never leave a half-written file behind
            throw e;
        }
        values.clear();
        values.put(MediaStore.MediaColumns.IS_PENDING, 0);
        resolver.update(uri, values, null, null);
        return uri;
    }

    private static Uri target(String collection) {
        String volume = MediaStore.VOLUME_EXTERNAL_PRIMARY;
        switch (collection) {
            case "image":
                return MediaStore.Images.Media.getContentUri(volume);
            case "video":
                return MediaStore.Video.Media.getContentUri(volume);
            case "audio":
                return MediaStore.Audio.Media.getContentUri(volume);
            default:
                return MediaStore.Downloads.getContentUri(volume);
        }
    }

    private static String directory(String collection) {
        switch (collection) {
            case "image":
                return Environment.DIRECTORY_PICTURES;
            case "video":
                return Environment.DIRECTORY_MOVIES;
            case "audio":
                return Environment.DIRECTORY_MUSIC;
            default:
                return Environment.DIRECTORY_DOWNLOADS;
        }
    }

    /** A file under Directory.Data (filesDir); paths escaping it are refused. */
    private File privateFile(String relative) throws IOException {
        File root = getContext().getFilesDir().getCanonicalFile();
        File file = new File(root, relative).getCanonicalFile();
        if (!file.getPath().startsWith(root.getPath() + File.separator)) {
            throw new IOException("Path outside private storage");
        }
        return file;
    }

    private static void copy(File source, OutputStream out) throws IOException {
        try (InputStream in = new FileInputStream(source)) {
            byte[] buffer = new byte[64 * 1024];
            for (int n = in.read(buffer); n > 0; n = in.read(buffer)) out.write(buffer, 0, n);
        }
    }
}
