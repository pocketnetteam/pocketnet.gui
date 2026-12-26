// Phase 11: node service WebSocket client (URL, auth, new block → addblock).
// docs/local-node-proxy/TESTING.md
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '../..')
const wssPath = path.join(root, 'js/lib/client/localnode/wss.js')
const mapPath = path.join(root, 'js/_map.js')
const LocalNodeWss = require(wssPath)

/**
 * Minimal mock WebSocket: records send/close; tests drive onopen/onmessage/onclose.
 */
function MockWebSocket(url) {
	this.url = url
	this.sent = []
	this.readyState = 0
	this.onopen = null
	this.onclose = null
	this.onmessage = null
	this.onerror = null
	MockWebSocket.instances.push(this)
}

MockWebSocket.instances = []
MockWebSocket.reset = function () {
	MockWebSocket.instances = []
}

MockWebSocket.prototype.send = function (data) {
	this.sent.push(data)
}

MockWebSocket.prototype.close = function () {
	this.readyState = 3
	if (typeof this.onclose === 'function') this.onclose({})
}

test('wss.js exists and is registered in js/_map.js before node.js', () => {
	assert.ok(fs.existsSync(wssPath))
	const map = fs.readFileSync(mapPath, 'utf8')
	const wssIdx = map.indexOf('js/lib/client/localnode/wss.js')
	const nodeIdx = map.indexOf('js/lib/client/localnode/node.js')
	assert.ok(wssIdx > -1, 'wss.js in _map.js')
	assert.ok(nodeIdx > -1, 'node.js in _map.js')
	assert.ok(wssIdx < nodeIdx, 'wss.js registered before node.js')
})

test('buildUrl: ws default and wss when tls', () => {
	const node = { host: 'seed.example', ws: 8087, sws: 8887 }
	assert.equal(
		LocalNodeWss.buildUrl(node),
		'ws://seed.example:8087/ws'
	)
	assert.equal(
		LocalNodeWss.buildUrl(node, { tls: true }),
		'wss://seed.example:8887/ws'
	)
	assert.equal(LocalNodeWss.buildUrl({ host: '' }), null)
	assert.equal(LocalNodeWss.buildUrl(null), null)
})

test('defaultService fills addr and zero auth fields', () => {
	const s = LocalNodeWss.defaultService({})
	assert.equal(s.addr, LocalNodeWss.DEFAULT_SERVICE_ADDR)
	assert.equal(s.nonce, '0')
	assert.equal(s.signature, '0')
	assert.equal(s.pubkey, '0')

	const custom = LocalNodeWss.defaultService({ addr: 'PXcustom' })
	assert.equal(custom.addr, 'PXcustom')
	assert.equal(custom.nonce, '0')
})

test('connect: opens mock socket, sends service auth on open', () => {
	MockWebSocket.reset()
	const node = { host: 'n1.example', ws: 8087 }
	const client = new LocalNodeWss(node, { addr: 'PXsvc' }, {
		WebSocket: MockWebSocket,
	})

	client.connect()
	assert.equal(MockWebSocket.instances.length, 1)
	const sock = MockWebSocket.instances[0]
	assert.equal(sock.url, 'ws://n1.example:8087/ws')
	assert.equal(client.url, sock.url)

	sock.onopen({})
	assert.equal(sock.sent.length, 1)
	const auth = JSON.parse(sock.sent[0])
	assert.equal(auth.addr, 'PXsvc')
	assert.equal(auth.nonce, '0')
	assert.equal(auth.signature, '0')
	assert.equal(auth.pubkey, '0')

	client.disconnect()
})

test('new block message: emit block + call node.addblock in service mode', () => {
	MockWebSocket.reset()
	const blocks = []
	const emitted = []
	const node = {
		host: 'n2.example',
		ws: 8087,
		addblock: function (b) {
			blocks.push(b)
		},
	}
	const client = new LocalNodeWss(node, {}, { WebSocket: MockWebSocket })
	client.on('block', function (b) {
		emitted.push(b)
	})
	client.connect()
	const sock = MockWebSocket.instances[0]
	sock.onopen({})

	const payload = {
		msg: 'new block',
		hash: 'abc',
		time: 1700000000,
		height: 12345,
	}
	sock.onmessage({ data: JSON.stringify(payload) })

	assert.equal(emitted.length, 1)
	assert.equal(emitted[0].height, 12345)
	assert.equal(blocks.length, 1)
	assert.equal(blocks[0].height, 12345)

	client.disconnect()
})

test('non-service mode: new block does not call addblock', () => {
	MockWebSocket.reset()
	const blocks = []
	const node = {
		host: 'n3.example',
		ws: 8087,
		addblock: function (b) {
			blocks.push(b)
		},
	}
	// service = null → not service mode
	const client = new LocalNodeWss(node, null, { WebSocket: MockWebSocket })
	client.connect()
	const sock = MockWebSocket.instances[0]
	sock.onopen({})
	sock.onmessage({
		data: JSON.stringify({
			msg: 'new block',
			height: 99,
			hash: 'h',
			time: 1,
		}),
	})
	assert.equal(blocks.length, 0)
	client.disconnect()
})

test('disconnect closes socket and stops reconnect', () => {
	MockWebSocket.reset()
	const client = new LocalNodeWss(
		{ host: 'n4.example', ws: 8087 },
		{},
		{ WebSocket: MockWebSocket, maxReconnectAttempts: 0 }
	)
	client.connect()
	assert.equal(MockWebSocket.instances.length, 1)
	client.disconnect()
	assert.equal(client.closed, true)
	assert.equal(client._socket(), null)
})

// --- T2: LocalNode addblock + serviceConnection ---

const LocalNode = require(path.join(root, 'js/lib/client/localnode/node.js'))
const { createFakeClock } = require('./helpers')

test('rapid open-close uses backoff and an old close cannot tear down the new socket', () => {
	MockWebSocket.reset()
	const clock = createFakeClock()
	const node = new LocalNode(clock.nodeOptions({ host: 'vpn.example', WebSocket: MockWebSocket }))
	node.init()
	const sockets = MockWebSocket.instances
	const first = sockets[0]
	first.onopen()
	first.onclose()
	clock.advance(999)
	assert.equal(sockets.length, 1)
	clock.advance(1)
	sockets[1].onopen()
	first.onclose()
	assert.equal(node.wssConnected(), true)
	sockets[1].onclose()
	clock.advance(2000)
	sockets[2].onopen()
	sockets[2].onclose()
	clock.advance(59999)
	assert.equal(sockets.length, 3)
	node.destroy()
	clock.advance(60000)
	assert.equal(sockets.length, 3)
})

test('persistent outage backs off until a real block arrives', () => {
	MockWebSocket.reset()
	const clock = createFakeClock()
	const node = new LocalNode(clock.nodeOptions({
		host: 'offline.example', WebSocket: MockWebSocket, maxReconnectAttempts: 0,
	}))
	node.init()
	const sockets = MockWebSocket.instances
	for (const delay of [60000, 120000, 240000, 300000, 300000]) {
		const count = sockets.length
		sockets[count - 1].onclose()
		clock.advance(delay - 1)
		assert.equal(sockets.length, count)
		clock.advance(1)
		assert.equal(sockets.length, count + 1)
	}
	const restored = sockets[sockets.length - 1]
	restored.onopen()
	restored.onmessage({ data: { msg: 'new block', height: 4100000, time: 1, hash: 'block' } })
	restored.onclose()
	clock.advance(60000)
	assert.equal(sockets.length, 7)
	node.destroy()
	assert.equal(clock.pendingTimers(), 0)
})

test('stalled handshake and silent open socket expire without heartbeat traffic', () => {
	MockWebSocket.reset()
	const clock = createFakeClock()
	const node = new LocalNode(clock.nodeOptions({ host: 'silent.example', WebSocket: MockWebSocket }))
	node.init()
	const sockets = MockWebSocket.instances
	clock.advance(30000)
	assert.equal(sockets[0].readyState, 3)
	clock.advance(1000)
	sockets[1].onopen()
	clock.advance(300000)
	assert.equal(sockets[1].sent.length, 1)
	assert.equal(node.wssConnected(), false)
	assert.equal(sockets[1].readyState, 3)
	node.destroy()
	clock.advance(300000)
	assert.equal(sockets.length, 2)
})

test('addblock advances height and ignores shorter/incomplete blocks', () => {
	const clock = createFakeClock()
	const node = new LocalNode(
		clock.nodeOptions({
			host: 'add.example',
			disableWss: true,
			height: 100,
		})
	)

	assert.equal(node.height(), 100)

	node.addblock({ hash: 'h101', time: 1, height: 101 })
	assert.equal(node.height(), 101)
	assert.equal(node.lastblock().blockhash, 'h101')

	node.addblock({ hash: 'old', time: 1, height: 50 })
	assert.equal(node.height(), 101)

	node.addblock({ hash: 'no-time', height: 200 })
	assert.equal(node.height(), 101)

	node.addblock({ time: 1, height: 200 })
	assert.equal(node.height(), 101)
})

test('init opens service WSS; destroy closes it', () => {
	MockWebSocket.reset()
	const clock = createFakeClock()
	const node = new LocalNode(
		clock.nodeOptions({
			host: 'svc.example',
			ws: 8087,
			WebSocket: MockWebSocket,
			Wss: LocalNodeWss,
			maxReconnectAttempts: 0,
		})
	)

	assert.equal(node.wssConnected(), false)
	node.init()
	assert.equal(MockWebSocket.instances.length, 1)
	const sock = MockWebSocket.instances[0]
	assert.equal(sock.url, 'ws://svc.example:8087/ws')

	sock.onopen({})
	assert.equal(node.wssConnected(), true)
	assert.equal(node.export().service, true)

	node.destroy()
	assert.equal(node.wssConnected(), false)
	assert.equal(node.inited, false)
})

test('WSS new block updates node height via addblock', () => {
	MockWebSocket.reset()
	const clock = createFakeClock()
	const node = new LocalNode(
		clock.nodeOptions({
			host: 'live.example',
			ws: 8087,
			WebSocket: MockWebSocket,
			Wss: LocalNodeWss,
			height: 10,
		})
	)
	node.init()
	const sock = MockWebSocket.instances[0]
	sock.onopen({})
	sock.onmessage({
		data: JSON.stringify({
			msg: 'new block',
			hash: 'livehash',
			time: 99,
			height: 42,
		}),
	})
	assert.equal(node.height(), 42)
	node.destroy()
})

// --- T3: slim cache.block ---

const LocalNodeCache = require(path.join(root, 'js/lib/client/localnode/cache.js'))

test('cache.block clears block-tagged methods; leaves untagged', () => {
	const cache = new LocalNodeCache()
	cache.set('gethierarchicalstrip', [1], { contents: ['a'] })
	cache.set('getcomments', ['c1'], { comments: 1 })
	cache.set('search', ['q'], { hits: 1 })
	cache.set('gettags', [], ['tag'])

	assert.deepEqual(cache.get('gethierarchicalstrip', [1]), { contents: ['a'] })
	assert.deepEqual(cache.get('search', ['q']), { hits: 1 })

	const cleared = cache.block({ height: 100 })
	assert.ok(cleared >= 1)
	assert.equal(cache.get('gethierarchicalstrip', [1]), undefined)
	assert.equal(cache.get('getcomments', ['c1']), undefined)
	assert.deepEqual(cache.get('search', ['q']), { hits: 1 })
	assert.deepEqual(cache.get('gettags', []), ['tag'])

	// same height again → no clear
	cache.set('gethierarchicalstrip', [1], { contents: ['b'] })
	assert.equal(cache.block({ height: 100 }), 0)
	assert.deepEqual(cache.get('gethierarchicalstrip', [1]), { contents: ['b'] })

	// taller → clear again
	assert.ok(cache.block({ height: 101 }) >= 1)
	assert.equal(cache.get('gethierarchicalstrip', [1]), undefined)
})

test('addblock notifies manager.cache.block', () => {
	const cache = new LocalNodeCache()
	cache.set('gethierarchicalstrip', [], { ok: 1 })
	const clock = createFakeClock()
	const manager = { cache: cache }
	const node = new LocalNode(
		clock.nodeOptions({ host: 'cache.example', disableWss: true, height: 1 }),
		manager
	)
	node.addblock({ hash: 'h2', time: 1, height: 2 })
	assert.equal(cache.get('gethierarchicalstrip', []), undefined)
})

// --- T4: manager / facade lifecycle ---

const LocalNodeManager = require(path.join(
	root,
	'js/lib/client/localnode/manager.js'
))
const LocalNodeUtil = require(path.join(root, 'js/lib/client/localnode/util.js'))
const LocalNodeProxy = require(path.join(root, 'js/lib/client/localnode/index.js'))

function makeWssManager(clock, extra) {
	return new LocalNodeManager(
		Object.assign(
			{
				Node: LocalNode,
				util: LocalNodeUtil,
				bestapplyInterval: 0,
				loadSeeds: false,
				probeHealth: false,
				now: clock.now,
				setTimeout: clock.setTimeout,
				clearTimeout: clock.clearTimeout,
				WebSocket: MockWebSocket,
				Wss: LocalNodeWss,
				maxReconnectAttempts: 0,
			},
			extra || {}
		)
	)
}

test('manager createNode inherits WebSocket; destroy closes all sockets', () => {
	MockWebSocket.reset()
	const clock = createFakeClock()
	const manager = makeWssManager(clock)
	const a = manager.createNode(
		clock.nodeOptions({ host: 'a.example', ws: 8087, height: 10 })
	)
	const b = manager.createNode(
		clock.nodeOptions({ host: 'b.example', ws: 8087, height: 10 })
	)
	a.init()
	b.init()
	assert.equal(MockWebSocket.instances.length, 2)
	MockWebSocket.instances.forEach((s) => s.onopen({}))
	assert.equal(a.wssConnected(), true)
	assert.equal(b.wssConnected(), true)

	return manager.destroy().then(() => {
		assert.equal(a.wssConnected(), false)
		assert.equal(b.wssConnected(), false)
		assert.equal(manager.nodes.length, 0)
	})
})

test('bestapply keeps an existing service socket when best node key changes', () => {
	MockWebSocket.reset()
	const clock = createFakeClock()
	const manager = makeWssManager(clock)
	const a = manager.createNode(
		clock.nodeOptions({
			host: 'best-a.example',
			ws: 8087,
			height: 10,
			inited: true,
			canuse: true,
		})
	)
	const b = manager.createNode(
		clock.nodeOptions({
			host: 'best-b.example',
			ws: 8087,
			height: 10,
			inited: true,
			canuse: true,
		})
	)
	// inited:true via options skips init()/WSS — open explicitly
	a.init()
	b.init()
	assert.equal(MockWebSocket.instances.length, 2)
	MockWebSocket.instances.forEach((s) => s.onopen({}))

	manager.bestnode = a.key
	const before = MockWebSocket.instances.length
	manager.selectProbability = function () {
		return b
	}
	manager.bestapply()
	assert.equal(manager.bestnode, b.key)
	assert.equal(MockWebSocket.instances.length, before)
	assert.equal(b.wssConnected(), true)
	return manager.destroy()
})

test('facade buildManager passes cache + WebSocket; destroy cleans WSS', async () => {
	MockWebSocket.reset()
	const clock = createFakeClock()
	const cache = new LocalNodeCache()
	const proxy = new LocalNodeProxy(null, {
		cache: cache,
		createStore: false,
		WebSocket: MockWebSocket,
		Wss: LocalNodeWss,
		maxReconnectAttempts: 0,
		managerOptions: {
			Node: LocalNode,
			util: LocalNodeUtil,
			bestapplyInterval: 0,
			loadSeeds: false,
			probeHealth: false,
			discoverOnInit: false,
			now: clock.now,
			setTimeout: clock.setTimeout,
			clearTimeout: clock.clearTimeout,
			setInterval: function () {
				return 1
			},
			clearInterval: function () {},
		},
	})

	await proxy.init()
	assert.ok(proxy.manager)
	assert.equal(proxy.manager.cache, cache)

	const node = proxy.manager.createNode(
		clock.nodeOptions({ host: 'facade.example', ws: 8087, height: 5 })
	)
	node.init()
	assert.equal(MockWebSocket.instances.length, 1)
	MockWebSocket.instances[0].onopen({})
	cache.set('getcomments', [], { x: 1 })
	node.addblock({ hash: 'fh', time: 1, height: 6 })
	assert.equal(cache.get('getcomments', []), undefined)

	await proxy.destroy()
	assert.equal(node.wssConnected(), false)
})

test('calcAvailability stays positive without WSS; soft-boosts when connected', () => {
	MockWebSocket.reset()
	const clock = createFakeClock()
	const stats = { count: 10, percent: 0.9, time: 200, rate: 2 }

	const offline = new LocalNode(
		clock.nodeOptions({ host: 'off.example', disableWss: true })
	)
	const aOff = offline.statistic.calcAvailability(stats)
	// HTTP path stays usable (not hard-gated to ~0 when WSS down).
	assert.ok(aOff > 0)
	assert.equal(
		offline.statistic.calcAvailability({ count: 0 }),
		0.01
	)

	const online = new LocalNode(
		clock.nodeOptions({
			host: 'on.example',
			WebSocket: MockWebSocket,
			Wss: LocalNodeWss,
		})
	)
	online.init()
	MockWebSocket.instances[0].onopen({})
	const aOn = online.statistic.calcAvailability(stats)
	assert.ok(aOn > aOff)
	assert.ok(Math.abs(aOn / aOff - 1.12) < 1e-9)
	online.destroy()
})
