/**
 * Local Node Proxy — truncated node service WebSocket client (Phase 11).
 * Ported from proxy16/node/wss.js for WebView / browser WebSocket.
 * No multi-user hub; service auth stub only. Injectable WebSocket for Node tests.
 */
var LocalNodeWss = (function () {
	var DEFAULT_SERVICE_ADDR = 'PP582V47P8vCvXjdV3inwYNgxScZCuTWsq'
	var MAX_RECONNECT_ATTEMPTS = 2

	/**
	 * Build ws(s) URL for a node. Pure helper (unit-tested).
	 * @param {object} node — { host, ws, sws }
	 * @param {object} [options] — { tls: boolean }
	 */
	var buildUrl = function (node, options) {
		var host
		var tls
		var port
		var protocol

		node = node || {}
		options = options || {}
		host = String(node.host || '').trim()
		if (!host) return null

		tls = options.tls === true
		protocol = tls ? 'wss' : 'ws'
		port = tls
			? Number(node.sws) || Number(node.ws) || 8087
			: Number(node.ws) || 8087

		return protocol + '://' + host + ':' + port + '/ws'
	}

	var defaultService = function (service) {
		var out = {}
		var k

		if (service && typeof service === 'object') {
			for (k in service) {
				if (Object.prototype.hasOwnProperty.call(service, k)) {
					out[k] = service[k]
				}
			}
		}

		if (!out.addr) out.addr = DEFAULT_SERVICE_ADDR
		out.nonce = '0'
		out.signature = '0'
		out.pubkey = '0'
		return out
	}

	/**
	 * @param {object} node — LocalNode-like ({ host, ws, sws, addblock? })
	 * @param {object|null} service — service auth fields; truthy ⇒ service mode (block handling)
	 * @param {object} [options]
	 *   WebSocket, setTimeout, clearTimeout, tls, maxReconnectAttempts
	 */
	function LocalNodeWssCtor(node, service, options) {
		options = options || {}

		var self = this
		var attempt = 0
		var ws = null
		var connecting = false
		var emitting = {}
		var serviceMode = !!(service && typeof service === 'object')
		var authPayload = defaultService(service)
		var maxAttempts =
			typeof options.maxReconnectAttempts === 'number'
				? options.maxReconnectAttempts
				: MAX_RECONNECT_ATTEMPTS
		var WebSocketImpl =
			options.WebSocket ||
			(typeof WebSocket !== 'undefined' ? WebSocket : null)
		var clockTimeout =
			options.setTimeout ||
			function (fn, ms) {
				return setTimeout(fn, ms)
			}
		var clockClearTimeout =
			options.clearTimeout ||
			function (id) {
				return clearTimeout(id)
			}
		var reconnectTimer = null
		var watchdog = null

		self.closed = false
		self.node = node || null
		self.url = null

		var emit = function (action, data) {
			var list = emitting[action] || []
			var i
			for (i = 0; i < list.length; i++) {
				if (typeof list[i] === 'function') {
					try {
						list[i](data)
					} catch (e) {
						/* keep listeners isolated */
					}
				}
			}
		}

		self.emit = emit

		var clearReconnectTimer = function () {
			if (reconnectTimer != null) {
				clockClearTimeout(reconnectTimer)
				reconnectTimer = null
			}
		}

		var clearWatchdog = function () {
			if (watchdog != null) clockClearTimeout(watchdog)
			watchdog = null
		}

		// VPN changes can leave a WebView socket apparently open indefinitely.
		// Watch existing traffic without sending additional heartbeat requests.
		var watch = function (socket, ms) {
			clearWatchdog()
			watchdog = clockTimeout(function () {
				if (ws !== socket || self.closed) return
				socket.onclose()
				try { socket.close() } catch (e) {}
			}, ms)
		}

		var sendMessage = function (message) {
			return new Promise(function (resolve, reject) {
				if (!ws) {
					reject(new Error('disconnected'))
					return
				}
				try {
					ws.send(JSON.stringify(message))
					resolve()
				} catch (err) {
					reject(err)
				}
			})
		}

		var authorize = function (user) {
			var msg

			if (!user && serviceMode) {
				msg = defaultService(authPayload)
			} else if (user && user.address) {
				msg = {
					addr: user.address,
					nonce: '0',
					signature: '0',
					pubkey: '0',
				}
			} else {
				msg = defaultService(authPayload)
			}

			return sendMessage(msg)
		}

		self.send = function (message) {
			if (!ws) return Promise.reject(new Error('disconnected'))
			return sendMessage(message)
		}

		self.disconnect = function () {
			self.closed = true
			connecting = false
			clearReconnectTimer()
			clearWatchdog()

			if (ws) {
				try {
					ws.onerror = function () {}
					ws.onclose = function () {}
					ws.onmessage = function () {}
					ws.onopen = function () {}
					if (typeof ws.close === 'function') ws.close()
				} catch (e) {
					/* ignore */
				}
			}

			emitting = {}
			ws = null
			attempt = 0
		}

		var attachHandlers = function (socket, user) {
			socket.onopen = function () {
				if (ws !== socket || self.closed) return
				watch(socket, 300000)
				authorize(user).catch(function () {
					if (ws !== socket) return
					socket.onclose()
					try { socket.close() } catch (e) {}
				})
				emit('open')
			}

			socket.onclose = function () {
				if (ws !== socket) return
				clearWatchdog()
				ws = null
				connecting = false

				if (self.closed) return

				emit('close')

				if (attempt > maxAttempts) {
					emit('disconnected')
					return
				}

				// Opening and immediately closing is not a successful session.
				reconnectTimer = clockTimeout(function () {
					reconnectTimer = null
					self.connect(user)
				}, Math.min(60000, 1000 * Math.pow(2, attempt - 1)))
			}

			socket.onmessage = function (e) {
				var raw = e && e.data
				var data = {}

				if (ws !== socket || self.closed) return
				try {
					data = typeof raw === 'string' ? JSON.parse(raw) : raw || {}
				} catch (err) {
					return
				}

				if (!data || typeof data !== 'object') return
				watch(socket, 300000)

				if (data.msg == 'new block' && serviceMode) {
					attempt = 1
					emit('block', data)
					if (node && typeof node.addblock === 'function') {
						node.addblock(data)
					}
				}

				emit('message', data)
			}

			socket.onerror = function (e) {
				if (ws === socket) emit('error', e)
			}
			watch(socket, 30000)
		}

		self.connect = function (user) {
			var url
			var Socket

			if (self.closed) return self
			if (ws || connecting) return self
			clearReconnectTimer()

			url = buildUrl(node, options)
			self.url = url
			if (!url) {
				emit('error', new Error('nourl'))
				return self
			}

			Socket = WebSocketImpl
			if (!Socket) {
				emit('error', new Error('nowebsocket'))
				return self
			}

			connecting = true
			attempt++

			try {
				ws = new Socket(url)
			} catch (err) {
				connecting = false
				ws = null
				emit('error', err)
				emit('disconnected')
				return self
			}

			connecting = false
			attachHandlers(ws, user)
			return self
		}

		/**
		 * Schedule a delayed reconnect after disconnected (proxy16 uses 60s on node).
		 * Optional helper for node.serviceConnection — not auto-called here.
		 */
		self.scheduleReconnect = function (user, delayMs) {
			clearReconnectTimer()
			if (self.closed) return
			reconnectTimer = clockTimeout(function () {
				reconnectTimer = null
				attempt = 0
				self.connect(user)
			}, typeof delayMs === 'number' ? delayMs : 60000)
		}

		self.on = function (emitted, action) {
			if (!emitted || typeof action !== 'function') return self
			if (!emitting[emitted]) emitting[emitted] = []
			emitting[emitted].push(action)
			return self
		}

		self.off = function (emitted) {
			if (!emitted) return self
			delete emitting[emitted]
			return self
		}

		/** Test / diagnostics: current raw socket (may be null). */
		self._socket = function () {
			return ws
		}

		return self
	}

	LocalNodeWssCtor.buildUrl = buildUrl
	LocalNodeWssCtor.defaultService = defaultService
	LocalNodeWssCtor.DEFAULT_SERVICE_ADDR = DEFAULT_SERVICE_ADDR
	LocalNodeWssCtor.MAX_RECONNECT_ATTEMPTS = MAX_RECONNECT_ATTEMPTS

	return LocalNodeWssCtor
})()

if (typeof module !== 'undefined' && module.exports) {
	module.exports = LocalNodeWss
}
