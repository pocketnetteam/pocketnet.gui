// Patches cordova-plugin-tor-runner until upstream ships:
// - isWebViewProxySupported (IS_WEBVIEW_PROXY_SUPPORTED)
// - activateWebViewProxy / clearWebViewProxy (temp SOCKS for Tor AUTO)
// Idempotent; never fails the build.

var fs = require('fs');
var path = require('path');

var pluginJava = function () {
	var parts = Array.prototype.slice.call(arguments);
	return path.join.apply(
		path,
		['torplugin', 'app', 'src', 'main', 'java', 'pan', 'alexander', 'cordova', 'torrunner'].concat(
			parts
		)
	);
};

var patches = [
	{
		rel: pluginJava('plugin', 'PluginAction.kt'),
		marker: 'IS_WEBVIEW_PROXY_SUPPORTED',
		from: '    CHECK_ADDRESS\n}',
		to: '    CHECK_ADDRESS,\n    IS_WEBVIEW_PROXY_SUPPORTED\n}'
	},
	{
		rel: pluginJava('plugin', 'PluginAction.kt'),
		marker: 'IS_WEBVIEW_PROXY_SUPPORTED',
		from: '\tCHECK_ADDRESS\n}',
		to: '\tCHECK_ADDRESS,\n\tIS_WEBVIEW_PROXY_SUPPORTED\n}'
	},
	{
		rel: pluginJava('plugin', 'PluginAction.kt'),
		marker: 'ACTIVATE_WEBVIEW_PROXY',
		from: '    IS_WEBVIEW_PROXY_SUPPORTED\n}',
		to:
			'    IS_WEBVIEW_PROXY_SUPPORTED,\n' +
			'    ACTIVATE_WEBVIEW_PROXY,\n' +
			'    CLEAR_WEBVIEW_PROXY\n}'
	},
	{
		rel: pluginJava('plugin', 'PluginAction.kt'),
		marker: 'ACTIVATE_WEBVIEW_PROXY',
		from: '\tIS_WEBVIEW_PROXY_SUPPORTED\n}',
		to:
			'\tIS_WEBVIEW_PROXY_SUPPORTED,\n' +
			'\tACTIVATE_WEBVIEW_PROXY,\n' +
			'\tCLEAR_WEBVIEW_PROXY\n}'
	},
	{
		rel: pluginJava('domain', 'configuration', 'WebViewProxyManager.kt'),
		marker: 'fun isProxyOverrideSupported()',
		from: 'interface WebViewProxyManager {\n    fun activateProxy()\n    fun clearProxy()\n}',
		to:
			'interface WebViewProxyManager {\n' +
			'    fun activateProxy()\n' +
			'    fun clearProxy()\n' +
			'    fun isProxyOverrideSupported(): Boolean\n' +
			'}'
	},
	{
		rel: pluginJava('data', 'configuration', 'WebViewProxyManagerImpl.kt'),
		marker: 'override fun isProxyOverrideSupported()',
		from:
			'    override fun clearProxy() {\n' +
			'        if (webViewProxy.isProxyOverrideSupported()) {\n' +
			'            webViewProxy.clearProxy()\n' +
			'        }\n' +
			'    }\n' +
			'}',
		to:
			'    override fun clearProxy() {\n' +
			'        if (webViewProxy.isProxyOverrideSupported()) {\n' +
			'            webViewProxy.clearProxy()\n' +
			'        }\n' +
			'    }\n' +
			'\n' +
			'    override fun isProxyOverrideSupported(): Boolean =\n' +
			'        webViewProxy.isProxyOverrideSupported()\n' +
			'}'
	},
	{
		rel: pluginJava('plugin', 'Plugin.kt'),
		marker: 'IS_WEBVIEW_PROXY_SUPPORTED.name',
		from:
			'                PluginAction.CHECK_ADDRESS.name -> torPluginManager.checkAddress(\n' +
			'                    cordova,\n' +
			'                    args?.optJSONObject(0),\n' +
			'                    callbackContext\n' +
			'                )\n' +
			'\n' +
			'                else -> {',
		to:
			'                PluginAction.CHECK_ADDRESS.name -> torPluginManager.checkAddress(\n' +
			'                    cordova,\n' +
			'                    args?.optJSONObject(0),\n' +
			'                    callbackContext\n' +
			'                )\n' +
			'\n' +
			'                PluginAction.IS_WEBVIEW_PROXY_SUPPORTED.name -> torPluginManager.isWebViewProxySupported(\n' +
			'                    cordova,\n' +
			'                    callbackContext\n' +
			'                )\n' +
			'\n' +
			'                else -> {'
	},
	{
		rel: pluginJava('plugin', 'Plugin.kt'),
		marker: 'ACTIVATE_WEBVIEW_PROXY.name',
		from:
			'                PluginAction.IS_WEBVIEW_PROXY_SUPPORTED.name -> torPluginManager.isWebViewProxySupported(\n' +
			'                    cordova,\n' +
			'                    callbackContext\n' +
			'                )\n' +
			'\n' +
			'                else -> {',
		to:
			'                PluginAction.IS_WEBVIEW_PROXY_SUPPORTED.name -> torPluginManager.isWebViewProxySupported(\n' +
			'                    cordova,\n' +
			'                    callbackContext\n' +
			'                )\n' +
			'\n' +
			'                PluginAction.ACTIVATE_WEBVIEW_PROXY.name -> torPluginManager.activateWebViewProxy(\n' +
			'                    cordova,\n' +
			'                    callbackContext\n' +
			'                )\n' +
			'\n' +
			'                PluginAction.CLEAR_WEBVIEW_PROXY.name -> torPluginManager.clearWebViewProxy(\n' +
			'                    cordova,\n' +
			'                    callbackContext\n' +
			'                )\n' +
			'\n' +
			'                else -> {'
	},
	{
		rel: pluginJava('plugin', 'TorPluginManager.kt'),
		marker: 'fun isWebViewProxySupported(',
		from:
			'    fun checkAddress(\n' +
			'        cordova: CordovaInterface?,\n' +
			'        address: JSONObject?,\n' +
			'        callbackContext: CallbackContext?\n' +
			'    ) = runOnBackgroundThread(cordova, callbackContext) {',
		to:
			'    fun isWebViewProxySupported(\n' +
			'        cordova: CordovaInterface?,\n' +
			'        callbackContext: CallbackContext?\n' +
			'    ) = runOnBackgroundThread(cordova, callbackContext) {\n' +
			'        val supported = webViewProxyManager.isProxyOverrideSupported()\n' +
			'        callbackContext?.success(if (supported) 1 else 0)\n' +
			'    }\n' +
			'\n' +
			'    fun checkAddress(\n' +
			'        cordova: CordovaInterface?,\n' +
			'        address: JSONObject?,\n' +
			'        callbackContext: CallbackContext?\n' +
			'    ) = runOnBackgroundThread(cordova, callbackContext) {'
	},
	{
		rel: pluginJava('plugin', 'TorPluginManager.kt'),
		marker: 'Temporary WebView SOCKS for Tor AUTO',
		from:
			'    fun isWebViewProxySupported(\n' +
			'        cordova: CordovaInterface?,\n' +
			'        callbackContext: CallbackContext?\n' +
			'    ) = runOnBackgroundThread(cordova, callbackContext) {\n' +
			'        val supported = webViewProxyManager.isProxyOverrideSupported()\n' +
			'        callbackContext?.success(if (supported) 1 else 0)\n' +
			'    }\n' +
			'\n' +
			'    fun checkAddress(',
		to:
			'    fun isWebViewProxySupported(\n' +
			'        cordova: CordovaInterface?,\n' +
			'        callbackContext: CallbackContext?\n' +
			'    ) = runOnBackgroundThread(cordova, callbackContext) {\n' +
			'        val supported = webViewProxyManager.isProxyOverrideSupported()\n' +
			'        callbackContext?.success(if (supported) 1 else 0)\n' +
			'    }\n' +
			'\n' +
			'    /**\n' +
			'     * Temporary WebView SOCKS for Tor AUTO (miniapp). Starts Tor if needed;\n' +
			'     * does not change torMode. No-ops with error when PROXY_OVERRIDE unsupported.\n' +
			'     */\n' +
			'    fun activateWebViewProxy(\n' +
			'        cordova: CordovaInterface?,\n' +
			'        callbackContext: CallbackContext?\n' +
			'    ) = runOnBackgroundThread(cordova, callbackContext) {\n' +
			'        if (!webViewProxyManager.isProxyOverrideSupported()) {\n' +
			'            callbackContext?.error("WebViewProxy is not supported")\n' +
			'            return@runOnBackgroundThread\n' +
			'        }\n' +
			'\n' +
			'        if (coreStatus.torState == CoreState.STOPPED) {\n' +
			'            logi("Start Tor for temporary WebView proxy")\n' +
			'            startTor()\n' +
			'        }\n' +
			'\n' +
			'        enableWebViewProxy()\n' +
			'        callbackContext?.success()\n' +
			'    }\n' +
			'\n' +
			'    /**\n' +
			'     * Clear temporary WebView SOCKS. Skips when mode is ALWAYS (session SOCKS must stay on).\n' +
			'     */\n' +
			'    fun clearWebViewProxy(\n' +
			'        cordova: CordovaInterface?,\n' +
			'        callbackContext: CallbackContext?\n' +
			'    ) = runOnBackgroundThread(cordova, callbackContext) {\n' +
			'        if (preferences.getTorMode() == TorMode.ALWAYS) {\n' +
			'            callbackContext?.success()\n' +
			'            return@runOnBackgroundThread\n' +
			'        }\n' +
			'\n' +
			'        disableWebViewProxy()\n' +
			'        callbackContext?.success()\n' +
			'    }\n' +
			'\n' +
			'    fun checkAddress('
	},
	{
		rel: path.join('www', 'tor-runner.js'),
		marker: 'exports.isWebViewProxySupported',
		from:
			"        error(\"Please specify the Tor mode \" + settings.torMode);\n" +
			'    }\n' +
			'};\n' +
			'\n' +
			'exports.getSettings = function()',
		to:
			"        error(\"Please specify the Tor mode \" + settings.torMode);\n" +
			'    }\n' +
			'};\n' +
			'\n' +
			'/**\n' +
			' * AndroidX WebView PROXY_OVERRIDE support (needed for Tor always iframe SOCKS).\n' +
			' * success(boolean). Non-Android / missing native → success(false).\n' +
			' */\n' +
			'exports.isWebViewProxySupported = function(success, error) {\n' +
			'    if (!this._isAndroid) {\n' +
			"        if (typeof success === 'function') {\n" +
			'            success(false);\n' +
			'        }\n' +
			'        return;\n' +
			'    }\n' +
			'\n' +
			'    exec(\n' +
			'        function(result) {\n' +
			"            if (typeof success === 'function') {\n" +
			"                success(result === true || result === 1 || result === '1');\n" +
			'            }\n' +
			'        },\n' +
			'        function(err) {\n' +
			"            if (typeof error === 'function') {\n" +
			'                error(err);\n' +
			"            } else if (typeof success === 'function') {\n" +
			'                success(false);\n' +
			'            }\n' +
			'        },\n' +
			"        'TorRunner',\n" +
			"        'IS_WEBVIEW_PROXY_SUPPORTED',\n" +
			'        []\n' +
			'    );\n' +
			'};\n' +
			'\n' +
			'exports.getSettings = function()'
	},
	{
		rel: path.join('www', 'tor-runner.js'),
		marker: 'exports.activateWebViewProxy',
		from:
			"        'IS_WEBVIEW_PROXY_SUPPORTED',\n" +
			'        []\n' +
			'    );\n' +
			'};\n' +
			'\n' +
			'exports.getSettings = function()',
		to:
			"        'IS_WEBVIEW_PROXY_SUPPORTED',\n" +
			'        []\n' +
			'    );\n' +
			'};\n' +
			'\n' +
			'/**\n' +
			' * Temporary WebView SOCKS without changing torMode (Tor AUTO miniapp).\n' +
			' * Starts Tor if needed. error if PROXY_OVERRIDE unsupported / native failure.\n' +
			' */\n' +
			'exports.activateWebViewProxy = function(success, error) {\n' +
			'    if (!this._isAndroid) {\n' +
			"        if (typeof error === 'function') {\n" +
			"            error('notandroid');\n" +
			'        }\n' +
			'        return;\n' +
			'    }\n' +
			'\n' +
			"    exec(success, error, 'TorRunner', 'ACTIVATE_WEBVIEW_PROXY', []);\n" +
			'};\n' +
			'\n' +
			'/**\n' +
			' * Clear temporary WebView SOCKS. No-op when torMode is ALWAYS.\n' +
			' */\n' +
			'exports.clearWebViewProxy = function(success, error) {\n' +
			'    if (!this._isAndroid) {\n' +
			"        if (typeof success === 'function') {\n" +
			'            success();\n' +
			'        }\n' +
			'        return;\n' +
			'    }\n' +
			'\n' +
			"    exec(success, error, 'TorRunner', 'CLEAR_WEBVIEW_PROXY', []);\n" +
			'};\n' +
			'\n' +
			'exports.getSettings = function()'
	},
	{
		rel: pluginJava("plugin", "TorPluginManager.kt"),
		marker: "put(\"pending\", redirect)",
		from: `put("redirect", false)
                put("port", 0)`,
		to: `put("redirect", false)
                put("pending", redirect)
                put("port", 0)`
	},
	{
		rel: path.join("www", "tor-runner.js"),
		marker: "torRunnerSettingsChanged",
		from: `        this._settings = options;
    }

    const error`,
		to: `        this._settings = options;
        document.dispatchEvent(new Event('torRunnerSettingsChanged'));
    }

    const error`
	},
	{
		rel: path.join('www', 'tor-runner.js'),
		marker: 'exports.supportsReadinessEvents',
		from: 'exports._pluginInitialize = function()',
		to: 'exports.supportsReadinessEvents = true;\n\nexports._pluginInitialize = function()'
	},
	{
		rel: pluginJava("domain", "configuration", "WebViewProxyManager.kt"),
		marker: "onApplied:",
		from: `    fun activateProxy()
    fun clearProxy()`,
		to: `    fun activateProxy(onApplied: (Boolean) -> Unit = {})
    fun clearProxy(onApplied: (Boolean) -> Unit = {})`
	},
	{
		rel: pluginJava("data", "configuration", "WebViewProxyManagerImpl.kt"),
		marker: "onApplied:",
		from: /    override fun activateProxy\(\)[\s\S]+?(?=    override fun isProxyOverrideSupported)/,
		to: `    override fun activateProxy(onApplied: (Boolean) -> Unit) =
        webViewProxy.activateProxy(LOOPBACK_ADDRESS, configuration.getTorSocksPort(), onApplied)

    override fun clearProxy(onApplied: (Boolean) -> Unit) =
        webViewProxy.clearProxy(onApplied)

`
	},
	{
		rel: pluginJava("plugin", "TorPluginManager.kt"),
		marker: "WebView proxy activation failed",
		from: `        enableWebViewProxy()
        callbackContext?.success()
    }

    /**
     * Clear temporary`,
		to: `        webViewProxyManager.activateProxy { applied ->
            if (applied) callbackContext?.success() else callbackContext?.error("WebView proxy activation failed")
        }
    }

    /**
     * Clear temporary`
	},
	{
		rel: pluginJava("plugin", "TorPluginManager.kt"),
		marker: "WebView proxy clear failed",
		from: `        disableWebViewProxy()
        callbackContext?.success()
    }

    fun checkAddress(`,
		to: `        webViewProxyManager.clearProxy { applied ->
            if (applied) callbackContext?.success() else callbackContext?.error("WebView proxy clear failed")
        }
    }

    fun checkAddress(`
	},
	{
		rel: pluginJava('domain', 'core', 'CoreStatus.java'),
		marker: 'public CoreState getCordovaTorState()',
		from: /    private void updateCordovaConfiguration\(\) \{[\s\S]+?(?=    private void setTorStatus)/,
		to: `    public CoreState getCordovaTorState() {
        CoreState state = torState;
        if (state == RUNNING && isTorReady() && isTorConnectionAvailable()) {
            return RUNNING;
        }
        if (state == STARTING || state == RUNNING || state == RESTARTING) {
            return STARTING;
        }
        return STOPPED;
    }

    private void updateCordovaConfiguration() {
        try {
            setTorStatus(getCordovaTorState());
        } catch (Exception e) {
            loge("CoreStatus updateCordovaConfiguration", e);
        }
    }

`
	},
	{
		rel: pluginJava('plugin', 'TorPluginManager.kt'),
		marker: 'coreStatus.cordovaTorState',
		from: '            updatePluginConfiguration(callbackContext, configuration)',
		to: '            configuration.put("torState", coreStatus.cordovaTorState.name)\n' +
			'            updatePluginConfiguration(callbackContext, configuration)'
	},
	{
		rel: pluginJava("framework", "WebViewProxy.kt"),
		marker: "proxyChanges",
		from: /    private var isRunning = false[\s\S]+?(?=    private class SynchronousExecutor)/,
		to: `    private val proxyHandler = android.os.Handler(android.os.Looper.getMainLooper())
    private val proxyChanges = java.util.ArrayDeque<() -> Unit>()
    private var activeProxy: String? = null

    fun isProxyOverrideSupported(): Boolean =
        WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE)

    fun activateProxy(address: String, port: Int, onApplied: (Boolean) -> Unit) =
        changeProxy("socks://$address:$port", onApplied)

    fun clearProxy(onApplied: (Boolean) -> Unit) = changeProxy(null, onApplied)

    private fun changeProxy(proxy: String?, onApplied: (Boolean) -> Unit) {
        proxyHandler.post {
            proxyChanges.add {
                fun finish(applied: Boolean) {
                    proxyChanges.removeFirst()
                    try {
                        onApplied(applied)
                    } finally {
                        proxyChanges.peekFirst()?.invoke()
                    }
                }

                if (!isProxyOverrideSupported()) {
                    finish(false)
                } else if (activeProxy == proxy) {
                    finish(true)
                } else {
                    val complete = Runnable {
                        proxyHandler.post {
                            activeProxy = proxy
                            logi(if (proxy == null) "WebViewProxy is disabled" else "WebViewProxy is activated")
                            finish(true)
                        }
                    }
                    try {
                        val controller = ProxyController.getInstance()
                        if (proxy == null) {
                            controller.clearProxyOverride(SynchronousExecutor(), complete)
                        } else {
                            val config = ProxyConfig.Builder()
                                .addProxyRule(proxy)
                                .addBypassRule("localhost")
                                .build()
                            controller.setProxyOverride(config, SynchronousExecutor(), complete)
                        }
                    } catch (e: Exception) {
                        loge("WebViewProxy failure", e)
                        finish(false)
                    }
                }
            }
            if (proxyChanges.size == 1) proxyChanges.peekFirst()?.invoke()
        }
    }

`
	},
	{
		rel: pluginJava('framework', 'WebViewProxy.kt'),
		from: '    @Volatile\n    private val proxyHandler',
		to: '    private val proxyHandler'
	},
	{
		rel: pluginJava('framework', 'WebViewProxy.kt'),
		from: 'import java.util.concurrent.atomic.AtomicBoolean\n',
		to: ''
	},
	{
		rel: pluginJava('data', 'configuration', 'WebViewProxyManagerImpl.kt'),
		from: 'import pan.alexander.cordova.torrunner.utils.logger.Logger.logw\n',
		to: ''
	}
];

var platformRelPaths = [
	path.join('app', 'src', 'main', 'java', 'java', 'pan', 'alexander', 'cordova', 'torrunner', 'domain', 'core', 'CoreStatus.java'),
	path.join('app', 'src', 'main', 'java', 'pan', 'alexander', 'cordova', 'torrunner', 'framework', 'WebViewProxy.kt'),
	path.join(
		'app',
		'src',
		'main',
		'java',
		'pan',
		'alexander',
		'cordova',
		'torrunner',
		'plugin',
		'PluginAction.kt'
	),
	path.join(
		'app',
		'src',
		'main',
		'java',
		'pan',
		'alexander',
		'cordova',
		'torrunner',
		'domain',
		'configuration',
		'WebViewProxyManager.kt'
	),
	path.join(
		'app',
		'src',
		'main',
		'java',
		'pan',
		'alexander',
		'cordova',
		'torrunner',
		'data',
		'configuration',
		'WebViewProxyManagerImpl.kt'
	),
	path.join(
		'app',
		'src',
		'main',
		'java',
		'pan',
		'alexander',
		'cordova',
		'torrunner',
		'plugin',
		'Plugin.kt'
	),
	path.join(
		'app',
		'src',
		'main',
		'java',
		'pan',
		'alexander',
		'cordova',
		'torrunner',
		'plugin',
		'TorPluginManager.kt'
	),
	path.join(
		'app',
		'src',
		'main',
		'assets',
		'www',
		'plugins',
		'cordova-plugin-tor-runner',
		'www',
		'tor-runner.js'
	),
	path.join(
		'platform_www',
		'plugins',
		'cordova-plugin-tor-runner',
		'www',
		'tor-runner.js'
	)
];

function applyOne(filePath, patch) {
	if (!fs.existsSync(filePath)) return false;

	var content = fs.readFileSync(filePath, 'utf8');

	if (patch.marker && content.indexOf(patch.marker) !== -1) return false;

	var updated = patch.from instanceof RegExp
		? content.replace(patch.from, function () { return patch.to; })
		: content.split(patch.from).join(patch.to);
	if (updated === content) return false;
	fs.writeFileSync(filePath, updated);
	return true;
}

function patchTree(root) {
	var changed = 0;

	patches.forEach(function (patch) {
		var filePath = path.join(root, patch.rel);

		if (applyOne(filePath, patch)) {
			changed += 1;
			console.log('androidTorRunnerWebViewProxyApi: patched ' + filePath);
		}
	});

	return changed;
}

function patchPlatformAndroid(androidRoot) {
	var changed = 0;

	platformRelPaths.forEach(function (rel) {
		var filePath = path.join(androidRoot, rel);
		var base = path.basename(rel);

		patches.forEach(function (patch) {
			if (path.basename(patch.rel) !== base) return;

			if (applyOne(filePath, patch)) {
				changed += 1;
				console.log('androidTorRunnerWebViewProxyApi: patched ' + filePath);
			}
		});
	});

	return changed;
}

module.exports = function (context) {
	if ((context.opts.platforms || []).indexOf('android') === -1) return;

	try {
		var root = context.opts.projectRoot;
		var total = 0;

		total += patchTree(path.join(root, 'plugins', 'cordova-plugin-tor-runner'));
		total += patchTree(path.join(root, 'node_modules', 'cordova-plugin-tor-runner'));

		var androidPath = path.join(root, 'platforms', 'android');

		if (fs.existsSync(androidPath)) {
			total += patchPlatformAndroid(androidPath);
		}

		if (total === 0) {
			console.log('androidTorRunnerWebViewProxyApi: already applied or sources missing');
		}
	} catch (e) {
		console.warn(
			'androidTorRunnerWebViewProxyApi: skipped, ' + (e && e.message ? e.message : e)
		);
	}
};
