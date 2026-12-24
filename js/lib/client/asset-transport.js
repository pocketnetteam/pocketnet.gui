/**
 * Raw HTTP asset transport (text / binary / optional json).
 * Reuses Cordova Tor URL resolve from LocalNodeTransport; does not use JSON-RPC
 * request() or the local-node CORS relay.
 */
var AssetTransport = (function () {
	var DEFAULT_TIMEOUT_MS = 30000
	var TOR_READY_TIMEOUT_MS = 60000
	var RESPONSE_TYPES = {
		text: true,
		arraybuffer: true,
		blob: true,
		json: true
	}

	var rejectError = function (code, message) {
		return Promise.reject({
			code: code,
			message: message || ''
		})
	}

	/** Prefer global LocalNodeTransport (map order); Node tests may require. */
	var resolveTransportApi = function () {
		if (typeof LocalNodeTransport !== 'undefined' && LocalNodeTransport) {
			return LocalNodeTransport
		}

		try {
			if (typeof require === 'function') {
				return require('./localnode/transport.js')
			}
		} catch (e) {}

		return null
	}

	var getCordovaHttp = function () {
		if (typeof deep === 'function') {
			return deep(typeof window !== 'undefined' ? window : null, 'cordova.plugin.http')
		}

		try {
			return (
				(typeof window !== 'undefined' &&
					window.cordova &&
					window.cordova.plugin &&
					window.cordova.plugin.http) ||
				null
			)
		} catch (e) {
			return null
		}
	}

	var hasCordovaHttp = function () {
		var http = getCordovaHttp()

		return !!(http && http.sendRequest)
	}

	var resolveTimeoutMs = function (opts) {
		var t = opts && opts.timeout

		if (typeof t === 'number' && t > 0) {
			return t
		}

		var transport = resolveTransportApi()

		if (transport && typeof transport.DEFAULT_TIMEOUT_MS === 'number') {
			return transport.DEFAULT_TIMEOUT_MS
		}

		return DEFAULT_TIMEOUT_MS
	}

	var normalizeResponseType = function (responseType) {
		var rt = String(responseType || 'text').toLowerCase()

		if (!RESPONSE_TYPES[rt]) {
			return 'text'
		}

		return rt
	}

	var mergeHeaders = function (base, extra) {
		var out = {}
		var k

		for (k in base) {
			if (Object.prototype.hasOwnProperty.call(base, k)) {
				out[k] = base[k]
			}
		}

		if (extra) {
			for (k in extra) {
				if (Object.prototype.hasOwnProperty.call(extra, k)) {
					out[k] = extra[k]
				}
			}
		}

		return out
	}

	var normalizeHeaders = function (headers) {
		var out = {}
		var k

		if (!headers) {
			return out
		}

		if (typeof headers.forEach === 'function') {
			headers.forEach(function (value, key) {
				out[key] = value
			})
			return out
		}

		for (k in headers) {
			if (Object.prototype.hasOwnProperty.call(headers, k)) {
				out[k] = headers[k]
			}
		}

		return out
	}

	var resolveCordovaRequestUrl = function (url) {
		var transport = resolveTransportApi()

		if (transport && typeof transport.resolveCordovaRequestUrl === 'function') {
			if (getCordovaTorRunner()) {
				return probeCordovaTor(url).then(function (useTor) {
					return useTor ? transport.buildCordovaTorProxyUrl(url) : url
				})
			}
			return transport.resolveCordovaRequestUrl(url)
		}

		return Promise.resolve(String(url || ''))
	}

	var getCordovaTorRunner = function () {
		var cordova = typeof window !== 'undefined' && window.cordova
		var runner = cordova && cordova.plugins && cordova.plugins.torRunner
		return runner && runner.supportsReadinessEvents && runner
	}

	var waitForTorSettings = function (runner, predicate, deadline, signal) {
		return new Promise(function (resolve, reject) {
			var timer = setTimeout(function () {
				cleanup()
				reject({ code: 20, message: 'torreadytimeout' })
			}, Math.max(0, deadline - Date.now()))

			function cleanup() {
				clearTimeout(timer)
				document.removeEventListener('torRunnerSettingsChanged', check)
				if (signal) signal.removeEventListener('abort', abort)
			}

			function abort() {
				cleanup()
				reject({ code: -1, message: 'aborted' })
			}

			function check() {
				var settings = runner.getSettings()
				if (!predicate(settings)) return

				cleanup()
				resolve(settings)
			}

			if (signal && signal.aborted) return abort()
			if (signal) signal.addEventListener('abort', abort)
			document.addEventListener('torRunnerSettingsChanged', check)
			check()
		})
	}

	var isTorEnabled = function (settings) {
		return settings.torMode === 'AUTO' || settings.torMode === 'ALWAYS'
	}

	var waitForCordovaTor = function (deadline, signal) {
		var runner = getCordovaTorRunner()
		if (!runner) return Promise.resolve(true)

		return waitForTorSettings(runner, function (settings) {
			return settings.torState === 'RUNNING' || !isTorEnabled(settings)
		}, deadline || Date.now() + TOR_READY_TIMEOUT_MS, signal).then(function (settings) {
			return isTorEnabled(settings) && settings.torState === 'RUNNING'
		})
	}

	var probeCordovaTor = function (url) {
		var runner = getCordovaTorRunner()
		if (!runner) return Promise.resolve(false)

		var deadline = Date.now() + TOR_READY_TIMEOUT_MS
		return waitForTorSettings(runner, function (settings) {
			return !!settings.torMode
		}, deadline).then(function (settings) {
			if (!isTorEnabled(settings)) return false

			return new Promise(function (resolve, reject) {
				var timer = setTimeout(function () {
					reject({ code: 20, message: 'torreadytimeout' })
				}, Math.max(0, deadline - Date.now()))

				runner.isUseWithTor(url, function (data) {
					clearTimeout(timer)
					resolve(data)
				}, function () {
					clearTimeout(timer)
					reject({ code: -1, message: 'torcheckfailed' })
				})
			}).then(function (data) {
				if (!data || (!data.redirect && !data.pending)) return false

				return waitForCordovaTor(deadline)
			})
		})
	}

	var decodeJson = function (raw) {
		if (raw == null || raw === '') {
			return {}
		}

		if (typeof raw === 'object' && !(typeof ArrayBuffer !== 'undefined' && raw instanceof ArrayBuffer)) {
			return raw
		}

		try {
			return JSON.parse(String(raw))
		} catch (e) {
			throw { code: -1, message: 'invalidjson' }
		}
	}

	var decodeBody = function (responseType, raw) {
		if (responseType === 'json') {
			return decodeJson(raw)
		}

		return raw
	}

	var buildResult = function (status, headers, data, extra) {
		var result = {
			status: status,
			headers: headers || {},
			data: data
		}
		var k

		if (extra) {
			for (k in extra) {
				if (Object.prototype.hasOwnProperty.call(extra, k)) {
					result[k] = extra[k]
				}
			}
		}

		return result
	}

	var isCordovaTorProxyUrl = function (requestUrl, originalUrl) {
		var req = String(requestUrl || '')
		var orig = String(originalUrl || '')
		var transport = resolveTransportApi()
		var base =
			(transport && transport.CORDVA_TOR_HTTP_BASE) || 'http://localhost:8181/'

		if (!req || req === orig) {
			return false
		}

		return req.indexOf(base) === 0
	}

	// Only public, read-only install files may be replayed. Never repeat SDK
	// requests carrying signatures, bodies or user-supplied headers.
	var fetchElectronMiniapp = function (opts, apps) {
		var throughTor = function (allowDirect) {
			return apps.acquireMiniappTorSocks('asset').then(function (ready) {
				if (!ready) {
					if (allowDirect) return fetchBrowser(opts)
					return rejectError(-1, 'torunavailable')
				}
				return fetchBrowser(opts, true).finally(function () {
					return apps.releaseMiniappTorSocks()
				})
			})
		}

		return apps.getCurrentTorMode().then(function (mode) {
			if (mode === 'always') return throughTor()
			if (mode !== 'auto') return fetchBrowser(opts)
			var hint = apps.getTorHint(opts.miniappId)
			if (hint && hint.fresh && hint.viaTor) return throughTor(true)

			return fetchBrowser(opts).catch(function (err) {
				if (err.code !== -1 && err.code !== 20) return Promise.reject(err)
				return throughTor()
			})
		})
	}

	var rejectHttpStatus = function (status) {
		return rejectError(status || -1, 'httperror')
	}

	var fetchCordova = function (opts) {
		var http = getCordovaHttp()
		var method
		var headers
		var responseType
		var timeoutSec
		var options
		var body

		if (!http || !http.sendRequest) {
			return rejectError(-1, 'nocordovahttp')
		}

		method = String(opts.method || 'GET').toLowerCase()
		responseType = normalizeResponseType(opts.responseType)
		headers = mergeHeaders({}, opts.headers || {})
		timeoutSec = Math.max(1, Math.ceil(resolveTimeoutMs(opts) / 1000))
		body = opts.body

		options = {
			method: method,
			headers: headers,
			responseType: responseType
		}

		if (body != null) {
			if (
				(typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer) ||
				(typeof Uint8Array !== 'undefined' && body instanceof Uint8Array)
			) {
				options.serializer = 'raw'
				options.data = body
			} else if (typeof body === 'object' && responseType === 'json') {
				options.serializer = 'json'
				options.data = body
			} else if (typeof body === 'object') {
				options.serializer = 'json'
				options.data = body
			} else {
				options.serializer = 'utf8'
				options.data = body
			}
		}

		options.timeout = timeoutSec

		return resolveCordovaRequestUrl(opts.url).then(function (requestUrl) {
			var viaTor = isCordovaTorProxyUrl(requestUrl, opts.url)

			return new Promise(function (resolve, reject) {
				http.sendRequest(
					requestUrl,
					options,
					function (response) {
						var status = response && response.status
						var data

						if (!status || status < 200 || status >= 300) {
							reject({
								code: status || -1,
								message: 'httperror'
							})
							return
						}

						try {
							data = decodeBody(responseType, response && response.data)
						} catch (e) {
							reject(
								e && e.code != null
									? e
									: { code: -1, message: 'invalidjson' }
							)
							return
						}

						resolve(
							buildResult(
								status,
								normalizeHeaders(response && response.headers),
								data,
								{ viaTor: viaTor }
							)
						)
					},
					function (response) {
						var status = response && response.status

						if (status === -8) {
							reject({ code: 20, message: 'timeout' })
							return
						}

						if (status && status > 0) {
							reject({
								code: status,
								message: 'httperror'
							})
							return
						}

						reject({
							code: status || -1,
							message:
								(response && response.error) || 'nativehttp'
						})
					}
				)
			})
		})
	}

	var readBrowserBody = function (response, responseType) {
		if (responseType === 'arraybuffer') {
			return response.arrayBuffer()
		}

		if (responseType === 'blob') {
			return response.blob()
		}

		return response.text().then(function (text) {
			if (responseType === 'json') {
				return decodeJson(text)
			}

			return text
		})
	}

	var fetchBrowser = function (opts, viaTor) {
		var method = String(opts.method || 'GET')
		var headers = mergeHeaders({}, opts.headers || {})
		var responseType = normalizeResponseType(opts.responseType)
		var timeoutMs = resolveTimeoutMs(opts)
		var body = opts.body
		var fetchOpts
		var controller
		var timer

		if (typeof fetch !== 'function') {
			return rejectError(-1, 'nofetch')
		}

		if (
			body != null &&
			typeof body === 'object' &&
			!(typeof Blob !== 'undefined' && body instanceof Blob) &&
			!(typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer) &&
			!(typeof Uint8Array !== 'undefined' && body instanceof Uint8Array)
		) {
			if (!headers['Content-Type'] && !headers['content-type']) {
				headers['Content-Type'] = 'application/json;charset=utf-8'
			}
			body = JSON.stringify(body)
		}

		fetchOpts = {
			method: method,
			headers: headers,
			body: body
		}

		if (typeof AbortController !== 'undefined' && timeoutMs) {
			controller = new AbortController()
			fetchOpts.signal = controller.signal
			timer = setTimeout(function () {
				try {
					controller.abort()
				} catch (e) {}
			}, timeoutMs)
		}

		// Plain URL — never rewrite through local-node CORS relay.
		return fetch(opts.url, fetchOpts)
			.then(function (response) {
				var status = response && response.status

				if (!status || status < 200 || status >= 300) {
					return rejectHttpStatus(status)
				}

				return readBrowserBody(response, responseType).then(function (data) {
					return buildResult(
						status,
						normalizeHeaders(response && response.headers),
						data,
						{ viaTor: !!viaTor }
					)
				})
			})
			.catch(function (err) {
				if (err && err.name === 'AbortError') return rejectError(20, 'timeout')
				if (err && err.code != null && err.message != null) {
					return Promise.reject(err)
				}

				return rejectError(-1, (err && err.message) || 'network')
			}).finally(function () {
				if (timer) clearTimeout(timer)
			})
	}

	var api = {
		DEFAULT_TIMEOUT_MS: DEFAULT_TIMEOUT_MS,
		probeCordovaTor: probeCordovaTor,
		waitForCordovaTor: waitForCordovaTor,

		fetch: function (opts) {
			if (!opts || !opts.url) {
				return rejectError(-1, 'missingurl')
			}

			if (hasCordovaHttp()) {
				return fetchCordova(opts)
			}

			if (typeof _Electron !== 'undefined' && _Electron && opts.miniappId &&
				opts.method === 'GET' && !opts.headers && opts.body == null &&
				/^https:\/\//i.test(opts.url) && !MiniappLoopbackGuard.isLoopbackUrl(opts.url) &&
				window.app && window.app.apps) {
				return fetchElectronMiniapp(opts, window.app.apps)
			}

			return fetchBrowser(opts)
		}
	}

	return api
})()

if (typeof module !== 'undefined' && module.exports) {
	module.exports = AssetTransport
}
