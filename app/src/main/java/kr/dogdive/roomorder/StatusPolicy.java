package kr.dogdive.roomorder;

import java.net.URI;
import java.net.URISyntaxException;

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
    static boolean validKey(String key) { return key != null && key.matches("[A-Za-z0-9_-]{8,64}"); }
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
