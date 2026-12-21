package com.bastyon.miniapp.sdk;

import android.net.Uri;

final class MiniappSdkMatcher {
    private static final String SDK_PATH = "/js/lib/apps/sdk.js";

    private MiniappSdkMatcher() {}

    static boolean matches(String url) {
        if (url == null || url.length() == 0) return false;

        Uri uri;
        try {
            uri = Uri.parse(url);
        } catch (Exception e) {
            return false;
        }

        String scheme = uri.getScheme();
        if (scheme == null) return false;
        scheme = scheme.toLowerCase();
        if (!scheme.equals("https") && !scheme.equals("http")) return false;

        String host = uri.getHost();
        if (host == null) return false;
        host = host.toLowerCase();
        if (host.endsWith(".")) host = host.substring(0, host.length() - 1);
        if (!isSdkHost(host)) return false;

        String path = uri.getPath();
        if (path == null) return false;
        if (path.length() > 1 && path.endsWith("/")) {
            path = path.substring(0, path.length() - 1);
        }

        return SDK_PATH.equals(path);
    }

    private static boolean isSdkHost(String host) {
        return host.equals("bastyon.com")
            || host.equals("www.bastyon.com")
            || host.equals("test.bastyon.com")
            || host.equals("pocketnet.app")
            || host.equals("www.pocketnet.app")
            || host.equals("test.pocketnet.app");
    }
}
