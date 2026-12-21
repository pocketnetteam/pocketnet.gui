package com.bastyon.miniapp.sdk;

import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewCompat;

import org.apache.cordova.CordovaPlugin;
import org.apache.cordova.CordovaWebView;
import org.apache.cordova.CordovaInterface;

public class MiniappSdkPlugin extends CordovaPlugin {
    private final Handler handler = new Handler(Looper.getMainLooper());

    @Override
    public void initialize(CordovaInterface cordova, CordovaWebView webView) {
        super.initialize(cordova, webView);
        installInterceptor();
        handler.post(new Runnable() {
            @Override
            public void run() {
                installInterceptor();
            }
        });
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                installInterceptor();
            }
        }, 1500);
    }

    @Override
    public void onResume(boolean multitasking) {
        super.onResume(multitasking);
        installInterceptor();
    }

    private void installInterceptor() {
        if (webView == null || cordova == null) return;

        Object engineView = webView.getView();
        if (!(engineView instanceof WebView)) return;

        final WebView view = (WebView) engineView;
        cordova.getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                WebViewClient current = WebViewCompat.getWebViewClient(view);
                if (current instanceof MiniappSdkWebViewClient) return;
                view.setWebViewClient(new MiniappSdkWebViewClient(current, cordova.getContext()));
            }
        });
    }
}
