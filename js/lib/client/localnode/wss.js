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
				attempt = 0
				authorize(user).catch(function () {
					/* auth send failure still leaves socket open */
				})
				emit('open')
			}

			socket.onclose = function () {
				ws = null
				connecting = false

				if (self.closed) return

				emit('close')

				if (attempt > maxAttempts) {
					emit('disconnected')
					return
				}

				self.connect(user)
			}

			socket.onmessage = function (e) {
				var raw = e && e.data
				var data = {}

				try {
					data = typeof raw === 'string' ? JSON.parse(raw) : raw || {}
				} catch (err) {
					return
				}

				if (!data || typeof data !== 'object') return

				if (data.msg == 'new block' && serviceMode) {
					emit('block', data)
					if (node && typeof node.addblock === 'function') {
						node.addblock(data)
					}
				}

				emit('message', data)
			}

			socket.onerror = function (e) {
				emit('error', e)
			}
		}

		self.connect = function (user) {
			var url
			var Socket

			if (self.closed) return self
			if (ws || connecting) return self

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
				self.closed = false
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
