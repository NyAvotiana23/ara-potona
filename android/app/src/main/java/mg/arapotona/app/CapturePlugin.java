package mg.arapotona.app;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Intent;
import android.graphics.Bitmap;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.provider.MediaStore;
import android.webkit.MimeTypeMap;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.PickVisualMediaRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Videos from the phone's own camera app, and photos + videos from the system photo picker in one
 * go. Videos are copied natively into private storage (never across the JS bridge) with a poster
 * frame and their duration. Picked photos land in a cache folder: JS re-encodes them (resize, no
 * EXIF) like any other photo, so this plugin never decides how a photo is stored.
 */
@CapacitorPlugin(name = "Capture", permissions = { @Permission(alias = "camera", strings = { Manifest.permission.CAMERA }) })
public class CapturePlugin extends Plugin {

    private static final String PICK_CACHE = "pick";
    private static final int PICK_LIMIT = 20;
    private static final int THUMB_MAX = 480;

    /** The file the camera app is writing to, between the intent and its result. */
    private File pendingVideo;

    /** Opens the camera app in video mode. Resolves a video, or { cancelled: true }. */
    @PluginMethod
    public void video(PluginCall call) {
        // The app declares CAMERA, so Android refuses the capture intent until it is granted.
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "cameraAnswered");
            return;
        }
        startVideo(call);
    }

    @PermissionCallback
    private void cameraAnswered(PluginCall call) {
        if (getPermissionState("camera") == PermissionState.GRANTED) startVideo(call);
        else call.resolve(new JSObject().put("cancelled", true).put("denied", true));
    }

    private void startVideo(PluginCall call) {
        try {
            File out = mediaFile("media/videos", UUID.randomUUID() + ".mp4");
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", out);
            Intent intent = new Intent(MediaStore.ACTION_VIDEO_CAPTURE);
            intent.putExtra(MediaStore.EXTRA_OUTPUT, uri);
            intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            pendingVideo = out;
            startActivityForResult(call, intent, "videoTaken");
        } catch (Exception e) {
            call.reject("camera unavailable", e);
        }
    }

    @ActivityCallback
    private void videoTaken(PluginCall call, ActivityResult result) {
        if (call == null) return;
        File out = pendingVideo;
        pendingVideo = null;
        Intent data = result.getData();
        getBridge().execute(() -> {
            try {
                if (out == null || result.getResultCode() != Activity.RESULT_OK) {
                    if (out != null) //noinspection ResultOfMethodCallIgnored
                        out.delete();
                    call.resolve(new JSObject().put("cancelled", true));
                    return;
                }
                // Some camera apps ignore EXTRA_OUTPUT and hand back their own file instead.
                if (out.length() == 0 && data != null && data.getData() != null) copy(data.getData(), out);
                if (out.length() == 0) {
                    //noinspection ResultOfMethodCallIgnored
                    out.delete();
                    call.resolve(new JSObject().put("cancelled", true));
                    return;
                }
                call.resolve(video(out, "video/mp4"));
            } catch (Exception e) {
                call.reject("video failed", e);
            }
        });
    }

    /**
     * System photo picker, photos and videos together. Resolves { items: [...] }: a photo is
     * { kind: "photo", uri } (a cache file for JS to re-encode), a video is a stored video.
     */
    @PluginMethod
    public void pick(PluginCall call) {
        Intent intent = new ActivityResultContracts.PickMultipleVisualMedia(PICK_LIMIT).createIntent(
            getContext(),
            new PickVisualMediaRequest.Builder()
                .setMediaType(ActivityResultContracts.PickVisualMedia.ImageAndVideo.INSTANCE)
                .build()
        );
        startActivityForResult(call, intent, "picked");
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        List<Uri> uris = new ArrayList<>();
        if (result.getResultCode() == Activity.RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null) for (int i = 0; i < clip.getItemCount(); i++) uris.add(clip.getItemAt(i).getUri());
            else if (data.getData() != null) uris.add(data.getData());
        }
        getBridge().execute(() -> {
            JSArray items = new JSArray();
            File cache = new File(getContext().getCacheDir(), PICK_CACHE);
            deleteTree(cache); // photos of the previous pick were imported (or abandoned) by now
            ContentResolver resolver = getContext().getContentResolver();
            for (Uri uri : uris) {
                try {
                    String mime = resolver.getType(uri);
                    if (mime == null) mime = "application/octet-stream";
                    String ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime);
                    String name = UUID.randomUUID() + "." + (ext == null ? "bin" : ext);
                    if (mime.startsWith("video/")) {
                        File out = mediaFile("media/videos", name);
                        copy(uri, out);
                        items.put(video(out, mime));
                    } else {
                        if (!cache.isDirectory() && !cache.mkdirs()) throw new IOException("Cannot create cache");
                        File out = new File(cache, name);
                        copy(uri, out);
                        items.put(new JSObject().put("kind", "photo").put("uri", Uri.fromFile(out).toString()));
                    }
                } catch (Exception e) {
                    // One unreadable file must not lose the others: JS counts the gap.
                    items.put(new JSObject().put("kind", "failed"));
                }
            }
            call.resolve(new JSObject().put("items", items));
        });
    }

    /** { kind: "video", id, filePath, thumbnailPath, mimeType, sizeBytes, durationMs } */
    private JSObject video(File file, String mime) {
        String id = file.getName().replaceFirst("\\.[^.]+$", "");
        Long duration = null;
        String thumbnail = null;
        MediaMetadataRetriever retriever = new MediaMetadataRetriever();
        try {
            retriever.setDataSource(file.getPath());
            String ms = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
            if (ms != null) duration = Long.parseLong(ms);
            long at = Math.min(500_000L, duration == null ? 0 : duration * 500); // 0.5 s or mid-video
            Bitmap frame = retriever.getFrameAtTime(at, MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
            if (frame != null) {
                float scale = Math.min(1f, THUMB_MAX / (float) Math.max(frame.getWidth(), frame.getHeight()));
                Bitmap small = Bitmap.createScaledBitmap(
                    frame,
                    Math.max(1, Math.round(frame.getWidth() * scale)),
                    Math.max(1, Math.round(frame.getHeight() * scale)),
                    true
                );
                File thumb = mediaFile("media/thumbnails", id + ".jpg");
                try (OutputStream os = new FileOutputStream(thumb)) {
                    small.compress(Bitmap.CompressFormat.JPEG, 78, os);
                }
                thumbnail = "media/thumbnails/" + thumb.getName();
            }
        } catch (Exception ignored) {
            // A codec the phone cannot read still imports: it just has no preview.
        } finally {
            try {
                retriever.release();
            } catch (IOException ignored) {}
        }
        JSObject v = new JSObject()
            .put("kind", "video")
            .put("id", id)
            .put("filePath", "media/videos/" + file.getName())
            .put("mimeType", mime)
            .put("sizeBytes", file.length());
        v.put("thumbnailPath", thumbnail == null ? JSObject.NULL : thumbnail);
        v.put("durationMs", duration == null ? JSObject.NULL : duration);
        return v;
    }

    private File mediaFile(String folder, String name) throws IOException {
        File dir = new File(getContext().getFilesDir(), folder);
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Cannot create " + folder);
        return new File(dir, name);
    }

    private void copy(Uri from, File to) throws IOException {
        try (InputStream in = getContext().getContentResolver().openInputStream(from); OutputStream out = new FileOutputStream(to)) {
            if (in == null) throw new IOException("Cannot open " + from);
            byte[] buffer = new byte[64 * 1024];
            for (int n = in.read(buffer); n > 0; n = in.read(buffer)) out.write(buffer, 0, n);
        } catch (IOException e) {
            //noinspection ResultOfMethodCallIgnored
            to.delete(); // never keep half a video
            throw e;
        }
    }

    private static void deleteTree(File file) {
        File[] children = file.listFiles();
        if (children != null) for (File child : children) deleteTree(child);
        //noinspection ResultOfMethodCallIgnored
        file.delete();
    }
}
