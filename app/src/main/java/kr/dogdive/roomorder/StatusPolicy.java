package kr.dogdive.roomorder;

import java.net.URI;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;

/** Pure rules for the status report. It never carries addresses, cart contents or anything a guest entered. */
final class StatusPolicy {
    static final long INTERVAL_MS = 60_000L;
    private StatusPolicy() { }
    /** Blank disables reporting. Only debug builds may use a plain local address. */
    static String reportUrl(String base, boolean debug) {
        if (base == null || base.isEmpty()) return "";
        try {
            URI uri = new URI(base);
            boolean local = debug && "http".equals(uri.getScheme()) && "127.0.0.1".equals(uri.getHost());
            if ((!"https".equals(uri.getScheme()) && !local) || uri.getHost() == null || uri.getRawQuery() != null || uri.getRawFragment() != null) return "";
        } catch (URISyntaxException e) { return ""; }
        return base.replaceFirst("/+$", "") + "/report";
    }
    /** What the board shows for this tablet: the start of the key's SHA-256, so the key itself never leaves the report. */
    static String deviceCode(String key) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(key.getBytes(StandardCharsets.UTF_8));
            return String.format(Locale.ROOT, "%02X%02X %02X%02X", hash[0], hash[1], hash[2], hash[3]);
        } catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
    /** The kind of page only; the path itself identifies the table. */
    static String page(String path) {
        if (path == null) return "other";
        if (path.matches(".*/menu(/.*)?")) return "menu";
        if (path.matches(".*/cart/?")) return "cart";
        if (path.matches(".*/checkout(/.*)?")) return "checkout";
        if (path.matches(".*/order(/.*)?")) return "order";
        return "other";
    }
    static boolean due(long now, long last) { return last == 0 || now - last >= INTERVAL_MS; }
}
