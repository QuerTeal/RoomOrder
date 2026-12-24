package kr.dogdive.roomorder;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/** Default process only, so room processes never see the report key. A lost report is replaced by the next one. */
final class StatusReporter {
    private static final ExecutorService worker = Executors.newSingleThreadExecutor();
    private StatusReporter() { }
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("status_report", Context.MODE_PRIVATE); }
    static String reportUrl() { return StatusPolicy.reportUrl(BuildConfig.STATUS_URL, BuildConfig.DEBUG); }
    static void report(Context context, Bundle state) {
        Context c = context.getApplicationContext();
        worker.execute(() -> send(c, state));
    }
    private static void send(Context c, Bundle state) {
        SettingsStore settings = new SettingsStore(c);
        String url = reportUrl(), key = settings.statusKey();
        if (url.isEmpty() || !StatusPolicy.validKey(key) || !Rooms.valid(settings.room())) return;
        String result;
        try {
            byte[] body = json(c, settings.room(), state).toString().getBytes(StandardCharsets.UTF_8);
            HttpURLConnection connection = (HttpURLConnection)new URL(url).openConnection();
            try {
                connection.setConnectTimeout(10_000); connection.setReadTimeout(10_000);
                connection.setInstanceFollowRedirects(false); connection.setRequestMethod("POST"); connection.setDoOutput(true);
                connection.setRequestProperty("Authorization", "Bearer " + key);
                connection.setRequestProperty("Content-Type", "application/json");
                connection.setFixedLengthStreamingMode(body.length);
                try (OutputStream output = connection.getOutputStream()) { output.write(body); }
                result = Integer.toString(connection.getResponseCode());
            } finally { connection.disconnect(); }
        } catch (IOException | JSONException e) { result = "network"; }
        prefs(c).edit().putString("result", result).putLong("at", System.currentTimeMillis()).apply();
    }
    private static JSONObject json(Context c, int room, Bundle state) throws JSONException {
        return new JSONObject().put("room", room).put("version", BuildConfig.VERSION_NAME).put("versionCode", UpdateManager.installedVersion(c))
            .put("state", state.getString("state", "")).put("page", state.getString("page", ""))
            .put("recovered", state.getBoolean("recovered")).put("retries", state.getInt("retries"))
            .put("stops", state.getInt("stops")).put("lastStop", state.getString("last_stop", "")).put("lastStopAt", state.getLong("last_stop_at"))
            .put("update", UpdateManager.prefs(c).getString("status", ""));
    }
}
