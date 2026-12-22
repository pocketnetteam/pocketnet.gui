const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const serve = require('../js/lib/apps/sdk-serve.js')

const root = path.resolve(__dirname, '..')

test('official miniapp SDK CDN URLs are recognized', () => {
	assert.equal(serve.isMiniappSdkUrl('https://bastyon.com/js/lib/apps/sdk.js'), true)
	assert.equal(serve.isMiniappSdkUrl('https://bastyon.com/js/lib/apps/sdk.js?v=1'), true)
	assert.equal(serve.isMiniappSdkUrl('https://www.bastyon.com/js/lib/apps/sdk.js'), true)
	assert.equal(serve.isMiniappSdkUrl('https://test.bastyon.com/js/lib/apps/sdk.js'), true)
	assert.equal(serve.isMiniappSdkUrl('https://pocketnet.app/js/lib/apps/sdk.js'), true)
	assert.equal(serve.isMiniappSdkUrl('https://test.pocketnet.app/js/lib/apps/sdk.js'), true)
	assert.equal(serve.isMiniappSdkUrl('http://bastyon.com/js/lib/apps/sdk.js'), true)
})

test('unrelated URLs are not treated as the miniapp SDK', () => {
	assert.equal(serve.isMiniappSdkUrl('https://bastyon.com/js/lib/client/sdk.js'), false)
	assert.equal(serve.isMiniappSdkUrl('https://example.com/js/lib/apps/sdk.js'), false)
	assert.equal(serve.isMiniappSdkUrl('https://bastyon.com/js/lib/apps/index.js'), false)
	assert.equal(serve.isMiniappSdkUrl('file:///js/lib/apps/sdk.js'), false)
	assert.equal(serve.isMiniappSdkUrl(''), false)
})

test('packaged sdk.js can be read for native responses', () => {
	const source = serve.readSdkSource()
	assert.ok(source.indexOf('var BastyonSdk') !== -1)
	assert.ok(source.indexOf('window.BastyonSdk') !== -1)
	assert.equal(serve.sdkFilePath(), path.join(root, 'js/lib/apps/sdk.js'))
})

test('Electron main process serves the packaged miniapp SDK', () => {
	// main.js is generated from this template and is gitignored, so CI only has the tpl.
	const src = fs.readFileSync(path.join(root, 'tpls/main.js.tpl'), 'utf8')

	assert.ok(src.indexOf("require('./js/lib/apps/sdk-serve.js')") !== -1)
	assert.ok(src.indexOf('installMiniappSdkInterceptor') !== -1)
	assert.ok(src.indexOf('Fetch.fulfillRequest') !== -1)
	assert.ok(src.indexOf('shouldBlockMiniappLoopbackRequest') !== -1)
})

test('Cordova template installs the local miniapp SDK plugin', () => {
	const tpl = fs.readFileSync(path.join(root, 'tpls/package.cordova.json.tpl'), 'utf8')
	assert.ok(tpl.indexOf('"cordova-plugin-miniapp-sdk": "file:cordova-plugin-miniapp-sdk"') !== -1)
	assert.ok(tpl.indexOf('"cordova-plugin-miniapp-sdk": {}') !== -1)
	assert.ok(fs.existsSync(path.join(root, 'cordova/cordova-plugin-miniapp-sdk/plugin.xml')))
	assert.ok(fs.existsSync(path.join(root, 'cordova/cordova-plugin-miniapp-sdk/src/android/MiniappSdkPlugin.java')))
	assert.ok(fs.existsSync(path.join(root, 'cordova/cordova-plugin-miniapp-sdk/src/ios/MiniappSdkPlugin.m')))
})

test('Android miniapp SDK WebView client is a Cordova SystemWebViewClient', () => {
	const client = fs.readFileSync(path.join(root, 'cordova/cordova-plugin-miniapp-sdk/src/android/MiniappSdkWebViewClient.java'), 'utf8')
	const plugin = fs.readFileSync(path.join(root, 'cordova/cordova-plugin-miniapp-sdk/src/android/MiniappSdkPlugin.java'), 'utf8')

	assert.ok(client.indexOf('extends SystemWebViewClient') !== -1)
	assert.ok(plugin.indexOf('new MiniappSdkWebViewClient(systemEngine, cordova.getContext())') !== -1)
	assert.ok(plugin.indexOf('instanceof SystemWebView') !== -1)
	assert.ok(plugin.indexOf('WebViewCompat.getWebViewClient') === -1)
	assert.ok(plugin.indexOf('SDK_INT < 26') !== -1)
	assert.ok(plugin.indexOf('view.getWebViewClient()') !== -1)
	assert.ok(client.indexOf('ServiceWorkerController.getInstance()') !== -1)
	assert.ok(client.indexOf('setServiceWorkerClient') !== -1)
})

test('packaged miniapp SDK avoids syntax that old Android WebView cannot parse', () => {
	const source = serve.readSdkSource()
	assert.equal(source.indexOf('?.') === -1, true)
	assert.equal(/\basync\b/.test(source), false)
	assert.equal(/\bawait\b/.test(source), false)
})
