package com.bastyon.miniapp.sdk;

import android.annotation.TargetApi;
import android.content.Context;
import android.graphics.Bitmap;
import android.net.http.SslError;
import android.os.Build;
import android.os.Message;
import android.view.KeyEvent;
import android.webkit.ClientCertRequest;
import android.webkit.HttpAuthHandler;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SafeBrowsingResponse;
import android.webkit.SslErrorHandler;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

final class MiniappSdkWebViewClient extends WebViewClient {
    private final WebViewClient delegate;
    private final Context context;
    private byte[] sdkBytes;

    MiniappSdkWebViewClient(WebViewClient delegate, Context context) {
        this.delegate = delegate;
        this.context = context.getApplicationContext();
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
        if (delegate != null) return delegate.shouldInterceptRequest(view, url);
        return super.shouldInterceptRequest(view, url);
    }

    @TargetApi(21)
    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        String url = request != null && request.getUrl() != null ? request.getUrl().toString() : null;
        WebResourceResponse local = intercept(url);
        if (local != null) return local;
        if (delegate != null) return delegate.shouldInterceptRequest(view, request);
        return super.shouldInterceptRequest(view, request);
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, String url) {
        if (delegate != null) return delegate.shouldOverrideUrlLoading(view, url);
        return super.shouldOverrideUrlLoading(view, url);
    }

    @TargetApi(24)
    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        if (delegate != null) return delegate.shouldOverrideUrlLoading(view, request);
        return super.shouldOverrideUrlLoading(view, request);
    }

    @Override
    public void onPageStarted(WebView view, String url, Bitmap favicon) {
        if (delegate != null) delegate.onPageStarted(view, url, favicon);
        else super.onPageStarted(view, url, favicon);
    }

    @Override
    public void onPageFinished(WebView view, String url) {
        if (delegate != null) delegate.onPageFinished(view, url);
        else super.onPageFinished(view, url);
    }

    @Override
    public void onLoadResource(WebView view, String url) {
        if (delegate != null) delegate.onLoadResource(view, url);
        else super.onLoadResource(view, url);
    }

    @TargetApi(23)
    @Override
    public void onPageCommitVisible(WebView view, String url) {
        if (delegate != null) delegate.onPageCommitVisible(view, url);
        else super.onPageCommitVisible(view, url);
    }

    @Override
    public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
        if (delegate != null) delegate.onReceivedError(view, errorCode, description, failingUrl);
        else super.onReceivedError(view, errorCode, description, failingUrl);
    }

    @TargetApi(23)
    @Override
    public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
        if (delegate != null) delegate.onReceivedError(view, request, error);
        else super.onReceivedError(view, request, error);
    }

    @TargetApi(23)
    @Override
    public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
        if (delegate != null) delegate.onReceivedHttpError(view, request, errorResponse);
        else super.onReceivedHttpError(view, request, errorResponse);
    }

    @Override
    public void onFormResubmission(WebView view, Message dontResend, Message resend) {
        if (delegate != null) delegate.onFormResubmission(view, dontResend, resend);
        else super.onFormResubmission(view, dontResend, resend);
    }

    @Override
    public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
        if (delegate != null) delegate.doUpdateVisitedHistory(view, url, isReload);
        else super.doUpdateVisitedHistory(view, url, isReload);
    }

    @Override
    public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
        if (delegate != null) delegate.onReceivedSslError(view, handler, error);
        else super.onReceivedSslError(view, handler, error);
    }

    @TargetApi(21)
    @Override
    public void onReceivedClientCertRequest(WebView view, ClientCertRequest request) {
        if (delegate != null) delegate.onReceivedClientCertRequest(view, request);
        else super.onReceivedClientCertRequest(view, request);
    }

    @Override
    public void onReceivedHttpAuthRequest(WebView view, HttpAuthHandler handler, String host, String realm) {
        if (delegate != null) delegate.onReceivedHttpAuthRequest(view, handler, host, realm);
        else super.onReceivedHttpAuthRequest(view, handler, host, realm);
    }

    @Override
    public void onScaleChanged(WebView view, float oldScale, float newScale) {
        if (delegate != null) delegate.onScaleChanged(view, oldScale, newScale);
        else super.onScaleChanged(view, oldScale, newScale);
    }

    @Override
    public void onUnhandledKeyEvent(WebView view, KeyEvent event) {
        if (delegate != null) delegate.onUnhandledKeyEvent(view, event);
        else super.onUnhandledKeyEvent(view, event);
    }

    @Override
    public boolean shouldOverrideKeyEvent(WebView view, KeyEvent event) {
        if (delegate != null) return delegate.shouldOverrideKeyEvent(view, event);
        return super.shouldOverrideKeyEvent(view, event);
    }

    @Override
    public void onTooManyRedirects(WebView view, Message cancelMsg, Message continueMsg) {
        if (delegate != null) delegate.onTooManyRedirects(view, cancelMsg, continueMsg);
        else super.onTooManyRedirects(view, cancelMsg, continueMsg);
    }

    @Override
    public void onReceivedLoginRequest(WebView view, String realm, String account, String args) {
        if (delegate != null) delegate.onReceivedLoginRequest(view, realm, account, args);
        else super.onReceivedLoginRequest(view, realm, account, args);
    }

    @TargetApi(27)
    @Override
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        if (delegate != null) return delegate.onRenderProcessGone(view, detail);
        return super.onRenderProcessGone(view, detail);
    }

    @TargetApi(27)
    @Override
    public void onSafeBrowsingHit(WebView view, WebResourceRequest request, int threatType, SafeBrowsingResponse callback) {
        if (delegate != null) delegate.onSafeBrowsingHit(view, request, threatType, callback);
        else super.onSafeBrowsingHit(view, request, threatType, callback);
    }
}
