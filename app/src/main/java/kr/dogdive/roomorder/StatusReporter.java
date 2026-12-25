package kr.dogdive.roomorder;

import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.os.BatteryManager;
import android.os.Bundle;
import android.os.SystemClock;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/** Default process only, so room processes never see the report key. A lost report is replaced by the next one.
    The tablet makes its own key; the administrator approves its device code on the board. */
final class StatusReporter {
    private static final ExecutorService worker = Executors.newSingleThreadExecutor();
    private StatusReporter() { }
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("status_report", Context.MODE_PRIVATE); }
    static String reportUrl() { return StatusPolicy.reportUrl(BuildConfig.STATUS_URL, BuildConfig.DEBUG); }
    static synchronized String key(Context c) {
        String key = prefs(c).getString("key", null);
        if (key != null) return key;
        byte[] random = new byte[32]; new SecureRandom().nextBytes(random);
        StringBuilder made = new StringBuilder();
        for (byte b : random) made.append(Character.forDigit((b >> 4) & 15, 16)).append(Character.forDigit(b & 15, 16));
        // Without a saved key every report would look like another tablet.
        return prefs(c).edit().putString("key", made.toString()).commit() ? made.toString() : null;
    }
    static void report(Context context, Bundle state) {
        Context c = context.getApplicationContext();
        long reportedAt = SystemClock.elapsedRealtime();
        worker.execute(() -> send(c, state, reportedAt));
    }
    private static void send(Context c, Bundle state, long reportedAt) {
        SettingsStore settings = new SettingsStore(c);
        String url = reportUrl();
        if (url.isEmpty() || !Rooms.valid(settings.room())) return;
        String key = key(c);
        if (key == null) return;
        String result;
        try {
            byte[] body = json(c, settings, state).toString().getBytes(StandardCharsets.UTF_8);
            HttpURLConnection connection = (HttpURLConnection)new URL(url).openConnection();
            try {
                connection.setConnectTimeout(10_000); connection.setReadTimeout(10_000);
                connection.setInstanceFollowRedirects(false); connection.setRequestMethod("POST"); connection.setDoOutput(true);
                connection.setRequestProperty("Authorization", "Bearer " + key);
                connection.setRequestProperty("Content-Type", "application/json");
                connection.setFixedLengthStreamingMode(body.length);
                try (OutputStream output = connection.getOutputStream()) { output.write(body); }
                int code = connection.getResponseCode();
                result = Integer.toString(code);
                // The answer can only name a version; the update itself comes from the release repository.
                if (code == 200) try (InputStream input = connection.getInputStream()) {
                    JSONObject answer = new JSONObject(new String(input.readNBytes(256), StandardCharsets.UTF_8));
                    int target = answer.optInt("update");
                    if (target > 0) UpdateManager.requested(c, target, answer.optString("name"), "resting".equals(state.getString("state")), reportedAt);
                } else if (code == 204) UpdateManager.requestCleared(c);
            } finally { connection.disconnect(); }
        } catch (IOException | JSONException e) { result = "network"; }
        prefs(c).edit().putString("result", result).putLong("at", System.currentTimeMillis()).apply();
    }
    private static JSONObject json(Context c, SettingsStore settings, Bundle state) throws JSONException {
        Intent battery = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        int level = battery == null ? 0 : battery.getIntExtra(BatteryManager.EXTRA_LEVEL, 0) * 100 / Math.max(1, battery.getIntExtra(BatteryManager.EXTRA_SCALE, 100));
        return new JSONObject().put("room", settings.room()).put("version", BuildConfig.VERSION_NAME).put("versionCode", UpdateManager.installedVersion(c))
            .put("state", state.getString("state", "")).put("page", state.getString("page", ""))
            .put("recovered", state.getBoolean("recovered")).put("retries", state.getInt("retries"))
            .put("stops", state.getInt("stops")).put("lastStop", state.getString("last_stop", "")).put("lastStopAt", state.getLong("last_stop_at"))
            .put("idleSeconds", settings.idleRefreshSeconds()).put("battery", Math.max(0, Math.min(100, level)))
            .put("plugged", battery != null && battery.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0)
            .put("update", UpdateManager.prefs(c).getString("status", ""));
    }
}
