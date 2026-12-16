package mg.arapotona.app;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.zip.Deflater;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Copies files out of the app's private storage into shared storage (gallery, music, downloads)
 * through MediaStore, writes the data export as a zip streamed file by file, so large videos
 * never sit in memory, and unpacks a picked backup the same way. Android 10+ only: MediaStore
 * needs no storage permission there, and the system file picker needs none either.
 */
@CapacitorPlugin(name = "DeviceSave")
public class DeviceSavePlugin extends Plugin {

    private static final String FOLDER = "Ara-Potona";
    /** Where a picked backup is unpacked, under Directory.Data; emptied before each import. */
    private static final String IMPORT_DIR = "import";
    /** Free space kept for the database and the app while a backup is unpacked. */
    private static final long RESERVED_BYTES = 200L * 1024 * 1024;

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
                Uri uri = write(collection, name, mime, out -> copy(source, out, null));
                call.resolve(new JSObject().put("uri", uri.toString()));
            } catch (Exception e) {
                call.reject("save failed", e);
            }
        });
    }

    /**
     * { name, entries: [{ name, path } | { name, text }], checksums? }: one zip in
     * Download/Ara-Potona. With `checksums`, a last entry of that name lists the SHA-256 of every
     * other entry, so an import can tell a damaged file from a good one.
     */
    @PluginMethod
    public void exportZip(PluginCall call) {
        String name = call.getString("name");
        String checksums = call.getString("checksums");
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
                    JSONObject sums = new JSONObject();
                    for (int i = 0; i < entries.length(); i++) {
                        JSONObject entry = entries.getJSONObject(i);
                        String entryName = entry.getString("name");
                        MessageDigest digest = sha256();
                        zip.putNextEntry(new ZipEntry(entryName));
                        if (entry.has("text")) {
                            byte[] bytes = entry.getString("text").getBytes(StandardCharsets.UTF_8);
                            zip.write(bytes);
                            digest.update(bytes);
                        } else {
                            File file = privateFile(entry.getString("path"));
                            // A file deleted meanwhile must not cancel the whole export.
                            if (file.exists()) copy(file, zip, digest);
                        }
                        zip.closeEntry();
                        sums.put(entryName, hex(digest.digest()));
                    }
                    if (checksums != null) {
                        JSONObject list = new JSONObject().put("algorithm", "SHA-256").put("files", sums);
                        zip.putNextEntry(new ZipEntry(checksums));
                        zip.write(list.toString(2).getBytes(StandardCharsets.UTF_8));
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

    /**
     * Lets the user pick a backup zip with the system picker, then unpacks it into
     * Directory.Data/import. Resolves { cancelled: true } or { dir, sha256: { entry: hex } }.
     */
    @PluginMethod
    public void importZip(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(
            Intent.EXTRA_MIME_TYPES,
            new String[] { "application/zip", "application/x-zip-compressed", "application/octet-stream" }
        );
        startActivityForResult(call, intent, "backupPicked");
    }

    @ActivityCallback
    private void backupPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            call.resolve(new JSObject().put("cancelled", true));
            return;
        }
        Uri uri = data.getData();
        getBridge().execute(() -> {
            try {
                File dir = privateFile(IMPORT_DIR);
                deleteTree(dir);
                if (!dir.mkdirs()) throw new IOException("Cannot create import folder");
                String prefix = dir.getCanonicalPath() + File.separator;
                // A zip can unpack to far more than its size: stop before the phone is full.
                long budget = dir.getUsableSpace() - RESERVED_BYTES;
                long written = 0;
                JSObject sums = new JSObject();
                try (
                    InputStream in = getContext().getContentResolver().openInputStream(uri);
                    ZipInputStream zip = new ZipInputStream(in)
                ) {
                    byte[] buffer = new byte[64 * 1024];
                    for (ZipEntry entry = zip.getNextEntry(); entry != null; entry = zip.getNextEntry()) {
                        if (entry.isDirectory()) continue;
                        File out = new File(dir, entry.getName()).getCanonicalFile();
                        // Zip slip: an entry named ../x must not land outside the import folder.
                        if (!out.getPath().startsWith(prefix)) throw new IOException("Entry outside import folder");
                        File parent = out.getParentFile();
                        if (parent != null && !parent.isDirectory() && !parent.mkdirs()) {
                            throw new IOException("Cannot create folder");
                        }
                        MessageDigest digest = sha256();
                        try (OutputStream os = new FileOutputStream(out)) {
                            for (int n = zip.read(buffer); n > 0; n = zip.read(buffer)) {
                                written += n;
                                if (written > budget) throw new IOException("Not enough free space");
                                os.write(buffer, 0, n);
                                digest.update(buffer, 0, n);
                            }
                        }
                        sums.put(entry.getName(), hex(digest.digest()));
                    }
                }
                call.resolve(new JSObject().put("dir", IMPORT_DIR).put("sha256", sums));
            } catch (Exception e) {
                deleteTree(new File(getContext().getFilesDir(), IMPORT_DIR)); // no half-unpacked zip left
                call.reject("import failed", e);
            }
        });
    }

    /** Keeps the album WebView alive until the print framework has read it. */
    private WebView printView;

    /**
     * { html, name }: opens the system print dialog on that page, where "Enregistrer au format
     * PDF" makes the album. Relative URLs resolve inside the private files folder (the photos);
     * JavaScript stays off in that WebView. Resolves once the dialog is shown.
     */
    @PluginMethod
    public void printHtml(PluginCall call) {
        String html = call.getString("html");
        String name = call.getString("name", "Ara-Potona");
        if (html == null) {
            call.reject("html is required");
            return;
        }
        getActivity().runOnUiThread(() -> {
            WebView view = new WebView(getActivity());
            view.getSettings().setJavaScriptEnabled(false);
            view.getSettings().setAllowFileAccess(true);
            view.setWebViewClient(new WebViewClient() {
                @Override
                public void onPageFinished(WebView page, String url) {
                    PrintManager printer = (PrintManager) getActivity().getSystemService(android.content.Context.PRINT_SERVICE);
                    printer.print(
                        name,
                        page.createPrintDocumentAdapter(name),
                        new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build()
                    );
                    call.resolve();
                }
            });
            printView = view;
            String base = "file://" + getContext().getFilesDir().getAbsolutePath() + "/";
            view.loadDataWithBaseURL(base, html, "text/html", "utf-8", null);
        });
    }

    private static void deleteTree(File file) {
        File[] children = file.listFiles();
        if (children != null) for (File child : children) deleteTree(child);
        //noinspection ResultOfMethodCallIgnored
        file.delete();
    }

    private static MessageDigest sha256() {
        try {
            return MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e); // guaranteed on every Android version
        }
    }

    private static String hex(byte[] bytes) {
        StringBuilder out = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) out.append(String.format("%02x", b));
        return out.toString();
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

    private static void copy(File source, OutputStream out, MessageDigest digest) throws IOException {
        try (InputStream in = new FileInputStream(source)) {
            byte[] buffer = new byte[64 * 1024];
            for (int n = in.read(buffer); n > 0; n = in.read(buffer)) {
                out.write(buffer, 0, n);
                if (digest != null) digest.update(buffer, 0, n);
            }
        }
    }
}
