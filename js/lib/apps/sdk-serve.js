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
		if (SDK_HOSTS[host] !== true || parsed.username || parsed.password || parsed.port) return false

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

	// Resolve the original script tag locally, including in out-of-process
	// iframes. Keep Chromium's parser order, load events and CSP checks.
	var scheme = 'bastyon-sdk'
	var localUrl = scheme + '://local/sdk.js'
	var registered = new WeakSet()

	var registerElectronProtocol = function (protocol) {
		if (registered.has(protocol)) return true
		var source = readSdkSource()
		if (!source) return false

		var allowed = function (req) {
			return req.method === 'GET' && req.url === localUrl
		}

		if (protocol.handle) {
			protocol.handle(scheme, function (req) {
				if (!allowed(req)) return new Response(null, { status: 404 })
				return new Response(source, { headers: responseHeaders() })
			})
		} else {
			// Electron 22 (Windows 7 build).
			var data = Buffer.from(source)
			if (!protocol.registerBufferProtocol(scheme, function (req, callback) {
				if (!allowed(req)) return callback({ error: -6 })
				callback({ data: data, mimeType: 'application/javascript', charset: 'utf-8', headers: responseHeaders() })
			})) return false
		}

		registered.add(protocol)
		return true
	}

	var electronScriptUrl = function (details) {
		if (details.method !== 'GET' || details.resourceType !== 'script') return null
		return isMiniappSdkUrl(details.url) ? localUrl : null
	}

	// Electron keeps just one onBeforeRequest listener per session.
	var installElectronInterceptor = function (client, shouldBlock) {
		var ready = registerElectronProtocol(client.protocol)
		client.webRequest.onBeforeRequest(function (details, callback) {
			if (shouldBlock(details)) return callback({ cancel: true })

			var url = ready && electronScriptUrl(details)
			callback(url ? { redirectURL: url } : {})
		})
	}

	var api = {
		SDK_PATH: SDK_PATH,
		SDK_HOSTS: SDK_HOSTS,
		isMiniappSdkUrl: isMiniappSdkUrl,
		sdkFilePath: sdkFilePath,
		readSdkSource: readSdkSource,
		responseHeaders: responseHeaders,
		registerElectronProtocol: registerElectronProtocol,
		electronScriptUrl: electronScriptUrl,
		installElectronInterceptor: installElectronInterceptor
	}

	if (typeof module !== 'undefined' && module.exports) {
		module.exports = api
	}

	if (root) {
		root.MiniappSdkServe = api
	}
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this))
