// Adds isWebViewProxySupported to cordova-plugin-tor-runner until upstream
// (Gedsh/cordova-plugin-tor-runner) ships IS_WEBVIEW_PROXY_SUPPORTED and the pin
// in tpls/package.cordova.json.tpl can be bumped. Idempotent; never fails the build.

var fs = require('fs');
var path = require('path');

var MARKER = 'IS_WEBVIEW_PROXY_SUPPORTED';

var patches = [
	{
		rel: path.join(
			'torplugin',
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
		from: '\tCHECK_ADDRESS\n}',
		to: '\tCHECK_ADDRESS,\n\tIS_WEBVIEW_PROXY_SUPPORTED\n}'
	},
	{
		rel: path.join(
			'torplugin',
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
		from: '    CHECK_ADDRESS\n}',
		to: '    CHECK_ADDRESS,\n    IS_WEBVIEW_PROXY_SUPPORTED\n}'
	},
	{
		rel: path.join(
			'torplugin',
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
		from: 'interface WebViewProxyManager {\n    fun activateProxy()\n    fun clearProxy()\n}',
		to:
			'interface WebViewProxyManager {\n' +
			'    fun activateProxy()\n' +
			'    fun clearProxy()\n' +
			'    fun isProxyOverrideSupported(): Boolean\n' +
			'}'
	},
	{
		rel: path.join(
			'torplugin',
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
		rel: path.join(
			'torplugin',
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
		rel: path.join(
			'torplugin',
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
		rel: path.join('www', 'tor-runner.js'),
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
	}
];

var platformRelPaths = [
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

function applyOne(filePath, from, to) {
	if (!fs.existsSync(filePath)) return false;

	var content = fs.readFileSync(filePath, 'utf8');

	if (content.indexOf(MARKER) !== -1) return false;

	if (content.indexOf(from) === -1) return false;

	fs.writeFileSync(filePath, content.split(from).join(to));
	return true;
}

function patchTree(root) {
	var changed = 0;

	patches.forEach(function (patch) {
		var filePath = path.join(root, patch.rel);

		if (applyOne(filePath, patch.from, patch.to)) {
			changed += 1;
			console.log('androidTorRunnerWebViewProxyApi: patched ' + filePath);
		}
	});

	return changed;
}

function patchPlatformAndroid(androidRoot) {
	var map = {
		'PluginAction.kt': patches.filter(function (p) {
			return /PluginAction\.kt$/.test(p.rel);
		}),
		'WebViewProxyManager.kt': patches.filter(function (p) {
			return /WebViewProxyManager\.kt$/.test(p.rel) && p.rel.indexOf('Impl') === -1;
		}),
		'WebViewProxyManagerImpl.kt': patches.filter(function (p) {
			return /WebViewProxyManagerImpl\.kt$/.test(p.rel);
		}),
		'Plugin.kt': patches.filter(function (p) {
			return /Plugin\.kt$/.test(p.rel);
		}),
		'TorPluginManager.kt': patches.filter(function (p) {
			return /TorPluginManager\.kt$/.test(p.rel);
		}),
		'tor-runner.js': patches.filter(function (p) {
			return /tor-runner\.js$/.test(p.rel);
		})
	};

	var changed = 0;

	platformRelPaths.forEach(function (rel) {
		var filePath = path.join(androidRoot, rel);
		var base = path.basename(rel);
		var list = map[base] || [];

		list.forEach(function (patch) {
			if (applyOne(filePath, patch.from, patch.to)) {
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
