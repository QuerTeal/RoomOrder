package kr.dogdive.roomorder;
public final class StatusPolicyTest {
    private static void check(boolean value) { if (!value) throw new AssertionError(); }
    public static void main(String[] args) {
        check(StatusPolicy.reportUrl("", false).isEmpty());
        check(StatusPolicy.reportUrl(null, false).isEmpty());
        check(StatusPolicy.reportUrl("https://s.example.dev", false).equals("https://s.example.dev/report"));
        check(StatusPolicy.reportUrl("https://s.example.dev/", false).equals("https://s.example.dev/report"));
        check(StatusPolicy.reportUrl("http://s.example.dev", false).isEmpty());
        check(StatusPolicy.reportUrl("http://s.example.dev", true).isEmpty());
        check(StatusPolicy.reportUrl("http://127.0.0.1:8788", false).isEmpty());
        check(StatusPolicy.reportUrl("http://127.0.0.1:8788", true).equals("http://127.0.0.1:8788/report"));
        check(StatusPolicy.reportUrl("https://s.example.dev?x=1", false).isEmpty());
        check(StatusPolicy.reportUrl("not a url", false).isEmpty());
        check(StatusPolicy.validKey("abcd-1234"));
        check(!StatusPolicy.validKey("short"));
        check(!StatusPolicy.validKey(null));
        check(!StatusPolicy.validKey("has space 1234"));
        check(StatusPolicy.page("/table/abc/menu").equals("menu"));
        check(StatusPolicy.page("/table/abc/menu/12").equals("menu"));
        check(StatusPolicy.page("/table/abc/cart").equals("cart"));
        check(StatusPolicy.page("/table/abc/checkout").equals("checkout"));
        check(StatusPolicy.page("/table/abc/order/history").equals("order"));
        check(StatusPolicy.page("/table/abc").equals("other"));
        check(StatusPolicy.page(null).equals("other"));
        check(StatusPolicy.due(5, 0));
        check(!StatusPolicy.due(59_999 + 1, 1));
        check(StatusPolicy.due(60_001, 1));
        System.out.println("PASS: report address, key format, page kinds and one-minute interval");
    }
}
