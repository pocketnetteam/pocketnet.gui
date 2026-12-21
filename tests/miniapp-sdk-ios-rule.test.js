const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const pluginSrc = fs.readFileSync(path.join(root, 'cordova/cordova-plugin-miniapp-sdk/src/ios/MiniappSdkPlugin.m'), 'utf8')

test('iOS miniapp SDK blocker covers official CDN hosts', () => {
	assert.ok(pluginSrc.indexOf('bastyon\\\\\\\\.com/js/lib/apps/sdk\\\\\\\\.js') !== -1)
	assert.ok(pluginSrc.indexOf('pocketnet\\\\\\\\.app/js/lib/apps/sdk\\\\\\\\.js') !== -1)
	assert.ok(pluginSrc.indexOf('window.BastyonSdk') !== -1)
	assert.ok(pluginSrc.indexOf('www/js/lib/apps') !== -1)
})
