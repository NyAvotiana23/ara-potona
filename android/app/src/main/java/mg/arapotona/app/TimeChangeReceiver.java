package mg.arapotona.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import com.capacitorjs.plugins.localnotifications.LocalNotificationRestoreReceiver;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * One-shot notifications are stored as absolute instants. After a timezone or clock change, move
 * each pending one back to its intended wall-clock time, then let the plugin re-arm everything.
 * Relies on the plugin's storage ("NOTIFICATION_STORE", one JSON string per id): check on upgrade.
 */
public class TimeChangeReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        SharedPreferences store = context.getSharedPreferences("NOTIFICATION_STORE", Context.MODE_PRIVATE);
        SimpleDateFormat local = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.US);
        SimpleDateFormat utc = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        utc.setTimeZone(TimeZone.getTimeZone("UTC"));
        SharedPreferences.Editor editor = store.edit();

        for (Map.Entry<String, ?> entry : store.getAll().entrySet()) {
            try {
                JSONObject json = new JSONObject(String.valueOf(entry.getValue()));
                JSONObject schedule = json.optJSONObject("schedule");
                JSONObject extra = json.optJSONObject("extra");
                if (schedule == null || extra == null || !schedule.has("at") || !extra.has("localAt")) continue;
                // Already delivered: moving it forward would ring it a second time.
                if (!utc.parse(schedule.getString("at")).after(new Date())) continue;
                schedule.put("at", utc.format(local.parse(extra.getString("localAt"))));
                editor.putString(entry.getKey(), json.toString());
            } catch (JSONException | ParseException ignored) {
                // Unreadable entry: leave it as it is.
            }
        }
        editor.commit();
        new LocalNotificationRestoreReceiver().onReceive(context, intent);
    }
}
