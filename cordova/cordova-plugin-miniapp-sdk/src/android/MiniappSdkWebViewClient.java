package com.bastyon.miniapp.sdk;

import android.annotation.TargetApi;
import android.content.Context;
import android.os.Build;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;

import org.apache.cordova.engine.SystemWebViewClient;
import org.apache.cordova.engine.SystemWebViewEngine;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

final class MiniappSdkWebViewClient extends SystemWebViewClient {
    private final Context context;
    private byte[] sdkBytes;

    MiniappSdkWebViewClient(SystemWebViewEngine engine, Context context) {
        super(engine);
        this.context = context.getApplicationContext();
        installServiceWorkerInterceptor();
    }

    @TargetApi(24)
    private void installServiceWorkerInterceptor() {
        if (Build.VERSION.SDK_INT < 24) return;

        try {
            ServiceWorkerController controller = ServiceWorkerController.getInstance();
            controller.setServiceWorkerClient(new ServiceWorkerClient() {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                    return MiniappSdkWebViewClient.this.shouldInterceptRequest(null, request);
                }
            });
        } catch (Throwable ignored) {
            // Keep Cordova's asset loader client if Service Worker interception is unavailable.
        }
    }

    private byte[] loadSdkBytes() {
        if (sdkBytes != null) return sdkBytes;

        InputStream in = null;
        try {
            in = context.getAssets().open("www/js/lib/apps/sdk.js");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) != -1) {
                out.write(buf, 0, n);
            }
            sdkBytes = out.toByteArray();
            return sdkBytes;
        } catch (Exception e) {
            return null;
        } finally {
            if (in != null) {
                try { in.close(); } catch (Exception ignored) {}
            }
        }
    }

    private WebResourceResponse localSdkResponse() {
        byte[] bytes = loadSdkBytes();
        if (bytes == null || bytes.length == 0) return null;

        WebResourceResponse response = new WebResourceResponse(
            "application/javascript",
            "utf-8",
            new ByteArrayInputStream(bytes)
        );

        if (Build.VERSION.SDK_INT >= 21) {
            Map<String, String> headers = new HashMap<String, String>();
            headers.put("Access-Control-Allow-Origin", "*");
            headers.put("Cache-Control", "no-store");
            response.setResponseHeaders(headers);
            response.setStatusCodeAndReasonPhrase(200, "OK");
        }

        return response;
    }

    private WebResourceResponse intercept(String url) {
        if (!MiniappSdkMatcher.matches(url)) return null;
        return localSdkResponse();
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
        WebResourceResponse local = intercept(url);
        if (local != null) return local;
        return super.shouldInterceptRequest(view, url);
    }

    @TargetApi(21)
    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        String url = request != null && request.getUrl() != null ? request.getUrl().toString() : null;
        WebResourceResponse local = intercept(url);
        if (local != null) return local;
        return super.shouldInterceptRequest(view, request);
    }
}
