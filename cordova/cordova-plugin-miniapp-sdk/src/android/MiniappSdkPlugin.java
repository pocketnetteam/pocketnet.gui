package com.bastyon.miniapp.sdk;

import android.annotation.TargetApi;
import android.os.Build;
import android.webkit.WebViewClient;

import org.apache.cordova.CordovaInterface;
import org.apache.cordova.CordovaPlugin;
import org.apache.cordova.CordovaWebView;
import org.apache.cordova.CordovaWebViewEngine;
import org.apache.cordova.engine.SystemWebView;
import org.apache.cordova.engine.SystemWebViewEngine;

public class MiniappSdkPlugin extends CordovaPlugin {
    private MiniappSdkWebViewClient interceptor;

    @Override
    public void initialize(CordovaInterface cordova, CordovaWebView webView) {
        super.initialize(cordova, webView);
        installInterceptor();
    }

    @Override
    public void onResume(boolean multitasking) {
        super.onResume(multitasking);
        installInterceptor();
    }

    private void installInterceptor() {
        if (webView == null || cordova == null) return;

        Object engineView = webView.getView();
        CordovaWebViewEngine engine = webView.getEngine();
        if (!(engineView instanceof SystemWebView)) return;
        if (!(engine instanceof SystemWebViewEngine)) return;

        final SystemWebView view = (SystemWebView) engineView;
        final SystemWebViewEngine systemEngine = (SystemWebViewEngine) engine;
        cordova.getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    WebViewClient current = currentClient(view);
                    if (interceptor != null && current == interceptor) return;
                    if (current instanceof MiniappSdkWebViewClient) {
                        interceptor = (MiniappSdkWebViewClient) current;
                        return;
                    }
                    // Android 7 WebView has no getWebViewClient(). Keep the client we already installed
                    // instead of replacing it after the page has started loading.
                    if (current == null && interceptor != null) return;

                    interceptor = new MiniappSdkWebViewClient(systemEngine, cordova.getContext());
                    view.setWebViewClient(interceptor);
                } catch (Throwable ignored) {
                    // Leave Cordova's SystemWebViewClient in place if interception cannot be installed.
                }
            }
        });
    }

    @TargetApi(26)
    private WebViewClient currentClient(SystemWebView view) {
        if (Build.VERSION.SDK_INT < 26) return null;

        try {
            return view.getWebViewClient();
        } catch (Throwable ignored) {
            return null;
        }
    }
}
