/**
 * Serve the packaged miniapp SDK for official CDN URLs.
 * Native hosts use this when bastyon.com / pocketnet.app cannot be reached.
 */
(function (root) {
	var SDK_PATH = '/js/lib/apps/sdk.js'
	var SDK_HOSTS = {
		'bastyon.com': true,
		'www.bastyon.com': true,
		'test.bastyon.com': true,
		'pocketnet.app': true,
		'www.pocketnet.app': true,
		'test.pocketnet.app': true
	}

	var stripDot = function (host) {
		return String(host || '').toLowerCase().replace(/\.$/, '')
	}

	var parseUrl = function (value) {
		if (!value) return null
		try {
			return new URL(String(value))
		} catch (e) {
			return null
		}
	}

	var isMiniappSdkUrl = function (value) {
		var parsed = parseUrl(value)
		var host
		var path

		if (!parsed) return false
		if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false

		host = stripDot(parsed.hostname)
		if (!SDK_HOSTS[host]) return false

		path = parsed.pathname || ''
		if (path.length > 1 && path.charAt(path.length - 1) === '/') {
			path = path.slice(0, -1)
		}

		return path === SDK_PATH
	}

	var sdkFilePath = function () {
		if (typeof require === 'function') {
			return require('path').join(__dirname, 'sdk.js')
		}
		return 'js/lib/apps/sdk.js'
	}

	var readSdkSource = function () {
		if (typeof require !== 'function') return ''
		try {
			return require('fs').readFileSync(sdkFilePath(), 'utf8')
		} catch (e) {
			return ''
		}
	}

	var responseHeaders = function () {
		return {
			'Content-Type': 'application/javascript; charset=utf-8',
			'Access-Control-Allow-Origin': '*',
			'Cache-Control': 'no-store'
		}
	}

	var cdpResponseHeaders = function () {
		var headers = responseHeaders()
		return Object.keys(headers).map(function (name) {
			return { name: name, value: headers[name] }
		})
	}

	var electronFetchPatterns = function () {
		return Object.keys(SDK_HOSTS).map(function (host) {
			return { urlPattern: '*://' + host + SDK_PATH + '*', requestStage: 'Request' }
		})
	}

	var api = {
		SDK_PATH: SDK_PATH,
		SDK_HOSTS: SDK_HOSTS,
		isMiniappSdkUrl: isMiniappSdkUrl,
		sdkFilePath: sdkFilePath,
		readSdkSource: readSdkSource,
		responseHeaders: responseHeaders,
		cdpResponseHeaders: cdpResponseHeaders,
		electronFetchPatterns: electronFetchPatterns
	}

	if (typeof module !== 'undefined' && module.exports) {
		module.exports = api
	}

	if (root) {
		root.MiniappSdkServe = api
	}
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this))
