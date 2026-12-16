package mg.arapotona.app;

import android.Manifest;
import android.content.Intent;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Voice notes recorded natively (see Recording), so they go on with the screen off. Emits
 * "stopped" with the take when the notification's Stop ends it.
 */
@CapacitorPlugin(name = "Recorder", permissions = { @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }) })
public class RecorderPlugin extends Plugin {

    @Override
    public void load() {
        Recording.listener = take -> notifyListeners("stopped", toJs(take));
    }

    @Override
    protected void handleOnDestroy() {
        Recording.listener = null;
    }

    /** Resolves { started: true } or { started: false } when the microphone is refused. */
    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "microphoneAnswered");
            return;
        }
        begin(call);
    }

    @PermissionCallback
    private void microphoneAnswered(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) begin(call);
        else call.resolve(new JSObject().put("started", false));
    }

    private void begin(PluginCall call) {
        try {
            Recording.start(getContext());
            ContextCompat.startForegroundService(getContext(), new Intent(getContext(), RecorderService.class));
            call.resolve(new JSObject().put("started", true));
        } catch (Exception e) {
            call.reject("recording failed", e);
        }
    }

    @PluginMethod
    public void pause(PluginCall call) {
        Recording.pause();
        RecorderService.refresh(getContext());
        call.resolve();
    }

    @PluginMethod
    public void resume(PluginCall call) {
        Recording.resume();
        RecorderService.refresh(getContext());
        call.resolve();
    }

    /** { keep }: resolves { take } (null when discarded or nothing was recorded). */
    @PluginMethod
    public void stop(PluginCall call) {
        JSONObject take = Recording.stop(getContext(), call.getBoolean("keep", true));
        RecorderService.refresh(getContext()); // lets the service see it is idle and leave
        call.resolve(new JSObject().put("take", take == null ? JSObject.NULL : toJs(take)));
    }

    /** { state: idle|recording|paused, elapsedMs }: the take survives the WebView reloading. */
    @PluginMethod
    public void status(PluginCall call) {
        String state = !Recording.active() ? "idle" : Recording.paused() ? "paused" : "recording";
        call.resolve(new JSObject().put("state", state).put("elapsedMs", Recording.elapsed()));
    }

    /** { take }: a finished recording no memory has taken yet, or null. */
    @PluginMethod
    public void unclaimed(PluginCall call) {
        JSONObject take = Recording.unclaimed(getContext());
        call.resolve(new JSObject().put("take", take == null ? JSObject.NULL : toJs(take)));
    }

    /** The take is in a memory form (and its draft) now: stop offering it at launch. */
    @PluginMethod
    public void claim(PluginCall call) {
        Recording.forget(getContext());
        call.resolve();
    }

    private static JSObject toJs(JSONObject take) {
        try {
            return JSObject.fromJSONObject(take);
        } catch (JSONException e) {
            return new JSObject();
        }
    }
}
