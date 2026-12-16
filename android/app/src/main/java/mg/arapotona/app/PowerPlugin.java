package mg.arapotona.app;

import android.content.Intent;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Battery optimisation: many phones delay or drop planned notifications of apps that are not
 * exempt. Only checked, and only asked from the notification settings when the user taps it.
 */
@CapacitorPlugin(name = "Power")
public class PowerPlugin extends Plugin {

    @PluginMethod
    public void status(PluginCall call) {
        PowerManager power = getContext().getSystemService(PowerManager.class);
        boolean exempt = power != null && power.isIgnoringBatteryOptimizations(getContext().getPackageName());
        call.resolve(new JSObject().put("exempt", exempt));
    }

    /** System dialog "Autoriser l'app à toujours fonctionner en arrière-plan ?". */
    @PluginMethod
    public void requestExemption(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
            intent.setData(Uri.parse("package:" + getContext().getPackageName()));
            getActivity().startActivity(intent);
        } catch (Exception e) {
            // Some vendors remove that dialog: fall back to the list of apps.
            getActivity().startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
        }
        call.resolve();
    }
}
