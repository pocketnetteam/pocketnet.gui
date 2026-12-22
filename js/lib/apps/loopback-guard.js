/**
 * Miniapp loopback guard.
 * Host/Tor may use localhost. Public miniapp frames may not.
 */
(function (root) {
	var LOOPBACK_V4 = /^127(?:\.\d{1,3}){3}$/
	var MAPPED_LOOPBACK_V4 = /^::ffff:127(?:\.\d{1,3}){3}$/

	var stripBrackets = function (host) {
		host = String(host || '').toLowerCase().replace(/\.$/, '')
		if (host.charAt(0) === '[' && host.charAt(host.length - 1) === ']') {
			return host.slice(1, -1)
		}
		return host
	}

	var isLoopbackHostname = function (host) {
		host = stripBrackets(host)
		if (!host) return false
		if (host === 'localhost' || host.slice(-10) === '.localhost') return true
		if (host === '::1' || host === '0:0:0:0:0:0:0:1') return true
		if (host === '0.0.0.0' || host === '::') return true
		if (LOOPBACK_V4.test(host) || MAPPED_LOOPBACK_V4.test(host)) return true
		return false
	}

	var parseUrl = function (value) {
		if (!value) return null
		try {
			return new URL(String(value))
		} catch (e) {
			try {
				return new URL(String(value), 'https://invalid.invalid')
			} catch (e2) {
				return null
			}
		}
	}

	var isLoopbackUrl = function (value) {
		var parsed = parseUrl(value)
		if (!parsed) {
			return isLoopbackHostname(value)
		}
		if (parsed.protocol === 'file:') return false
		return isLoopbackHostname(parsed.hostname)
	}

	var isLoopbackOrigin = function (value) {
		if (!value || value === 'null') return false
		if (String(value).indexOf('file:') === 0) return false
		return isLoopbackUrl(value)
	}

	var isFileOrigin = function (value) {
		return String(value || '').indexOf('file:') === 0
	}

	var readFrame = function (frame) {
		var info = {
			url: '',
			origin: '',
			isMain: true,
			parentOrigin: '',
			parentUrl: ''
		}

		if (!frame) return info

		try {
			if (typeof frame.isDestroyed === 'function' && frame.isDestroyed()) {
				return info
			}
			info.url = frame.url || ''
			info.origin = frame.origin || ''
			info.isMain = !frame.parent
			if (frame.parent) {
				info.parentOrigin = frame.parent.origin || ''
				info.parentUrl = frame.parent.url || ''
			}
		} catch (e) {}

		return info
	}

	var isTrustedHostOrigin = function (origin, url) {
		return isFileOrigin(origin) || isFileOrigin(url) || isLoopbackOrigin(origin) || isLoopbackUrl(url)
	}

	var shouldBlockMiniappLoopbackRequest = function (details) {
		var targetLoopback
		var frame
		var parentTrusted
		var referrerTrusted

		details = details || {}
		targetLoopback = isLoopbackUrl(details.url) || isLoopbackHostname(details.ip)

		if (!targetLoopback) return false

		frame = readFrame(details.frame)
		referrerTrusted = isTrustedHostOrigin(details.referrer, details.referrer)

		if (details.resourceType === 'mainFrame') return false

		if (!details.frame) {
			return !referrerTrusted
		}

		if (details.resourceType === 'subFrame') {
			if (frame.isMain) return false
			parentTrusted = isTrustedHostOrigin(frame.parentOrigin, frame.parentUrl) ||
				(!frame.parentOrigin && !frame.parentUrl && isTrustedHostOrigin(frame.origin, frame.url))
			return !parentTrusted
		}

		if (frame.isMain) return false
		if (isTrustedHostOrigin(frame.origin, frame.url)) return false

		return true
	}

	var api = {
		isLoopbackHostname: isLoopbackHostname,
		isLoopbackUrl: isLoopbackUrl,
		isLoopbackOrigin: isLoopbackOrigin,
		shouldBlockMiniappLoopbackRequest: shouldBlockMiniappLoopbackRequest
	}

	if (typeof module !== 'undefined' && module.exports) {
		module.exports = api
	}

	if (root) {
		root.MiniappLoopbackGuard = api
	}
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this))
