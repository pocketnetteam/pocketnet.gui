/* Image routing from the proxy/localnodes list.json registry. */
var PeertubeServers = (function () {
	var hasOwn = function (object, key) {
		return Object.prototype.hasOwnProperty.call(object, key)
	}

	var validHost = function (host) {
		return typeof host === 'string' && /^[a-z0-9.-]+$/i.test(host)
	}

	var imageHosts = function (list, network) {
		var archive = (list || {}).archive || {}
		var swarms = (list || {}).swarms || {}
		var routes = Object.create(null)
		var result = {}

		Object.keys(swarms).forEach(function (key) {
			var swarm = swarms[key]
			if (!swarm || !!swarm.testnet !== (network === 'testnet')) return
			if (!Array.isArray(swarm.archived)) return

			var targets = swarm.archived.map(function (id) {
				return hasOwn(archive, id) ? archive[id] : null
			}).filter(function (server) {
				return server && validHost(server.host)
			})

			// A renamed server still holds its images. Prefer it to a regular archive.
			var target = targets.filter(function (server) {
				return server.archiveDouble
			})[0] || targets[0]
			if (!target) return

			var servers = Array.isArray(swarm.list) ? swarm.list : []
			servers.forEach(function (server) {
				var host = typeof server === 'string' ? server : (server || {}).host
				if (!validHost(host)) return
				host = host.toLowerCase()
				var destination = target.host.toLowerCase()
				if (host !== destination) routes[host] = destination
			})
		})

		// Resolve later rotations too; malformed cycles must not rewrite URLs.
		Object.keys(routes).forEach(function (host) {
			var target = host
			var seen = Object.create(null)
			while (hasOwn(routes, target)) {
				if (seen[target]) return
				seen[target] = true
				target = routes[target]
			}
			result[host] = target
		})

		return result
	}

	var rewriteImage = function (src, hosts) {
		if (typeof src !== 'string') return ''
		hosts = hosts || {}
		return src.replace(/^((?:https?:)?\/\/)([^\/:?#]+)(:\d+)?(?=[\/?#]|$)/i, function (match, protocol, host, port) {
			var target = hasOwn(hosts, host.toLowerCase()) && hosts[host.toLowerCase()]
			return validHost(target) ? protocol + target + (port || '') : match
		})
	}

	return { imageHosts: imageHosts, rewriteImage: rewriteImage }
})()

if (typeof module !== 'undefined' && module.exports) {
	module.exports = PeertubeServers
}
