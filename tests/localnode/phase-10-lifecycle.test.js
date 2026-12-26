const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { createFakeClock, createMockTransport } = require('./helpers')
const LocalNodeProxy = require('../../js/lib/client/localnode')
const Node = require('../../js/lib/client/localnode/node')
const util = require('../../js/lib/client/localnode/util')

function fixture(handler, extra) {
	const clock = createFakeClock()
	const intervals = new Map()
	const sockets = new Set()
	let opened = 0
	class Socket {
		constructor() {
			opened++
			sockets.add(this)
			queueMicrotask(() => this.onopen())
		}
		close() { sockets.delete(this) }
		send() {}
	}
	const transport = createMockTransport(handler || healthy)
	const proxy = new LocalNodeProxy(null, {
		...clock, transport, createStore: false, WebSocket: Socket,
		managerOptions: {
			...clock, Node, util,
			seeds: { list: () => Array.from({ length: 5 }, (_, i) => ({ host: 'n' + i + '.example' })) },
			discoverOnInit: false,
			setInterval(fn, ms) { intervals.set(fn, ms); return fn },
			clearInterval(fn) { intervals.delete(fn) },
			...extra,
		},
	})
	return { proxy, transport, clock, intervals, sockets, opened: () => opened }
}

function healthy(opts) {
	return { result: opts.body.method === 'getpeerinfo' ? [] : { height: 4100000, chain: 'main' } }
}

function deferred() {
	let resolve
	const promise = new Promise(done => { resolve = done })
	return { promise, resolve }
}

test('proxy registration is cold and Api.destroy disposes localnodes', () => {
	const src = fs.readFileSync(require.resolve('../../js/lib/client/api'), 'utf8')
	assert.doesNotMatch(src, /self\.localNodeProxy\.init\(/)
	assert.match(src, /if \(proxy\.localnodes\) proxy\.destroy\(\)/)
})

test('nodes/get replaces the local snapshot and two proxies keep separate lists', async () => {
	const sandbox = {
		module: { exports: {} },
		System16: function () { this.clbks = { tick: {} } },
		_: {
			map: (items, fn) => Object.values(items).map(fn),
			each: (items, fn) => Object.values(items).forEach(fn),
		},
	}
	const src = fs.readFileSync(require.resolve('../../js/lib/client/api'), 'utf8')
	require('node:vm').runInNewContext(src, sandbox)
	const { Proxy16 } = sandbox.module.exports
	const first = new Proxy16(LocalNodeProxy.proxyListMeta(), {})
	const second = new Proxy16(LocalNodeProxy.proxyListMeta(), {})
	first.fetch = async () => ({
		nodes: { 'host:38081': { node: { host: 'host', port: 38081, ws: 8087 } } },
	})
	await Promise.all(Array.from({ length: 100 }, () => first.api.nodes.get()))
	assert.equal(first.get.nodes().length, 1)
	assert.equal(first.get.nodes()[0].id, 'host:38081:8087')
	assert.equal(second.get.nodes().length, 0)
	first.fetch = async () => ({ nodes: {} })
	await first.api.nodes.get()
	assert.equal(first.get.nodes().length, 0)
})

test('first concurrent consumers share startup, idle stops work, demand resumes once', async () => {
	const { proxy, transport, intervals, sockets, clock } = fixture()
	await proxy.fetch('urlPreview')
	await proxy.fetch('info')
	await proxy.fetch('stats')
	await assert.rejects(proxy.rpc('getbalance'))
	assert.equal(proxy.manager, null)
	const [ping, selection] = await Promise.all([
		proxy.ping(), proxy.fetch('nodes/select'), proxy.rpc('getuserprofile', ['a']),
	])
	await proxy.init()
	assert.equal(ping.height, 4100000)
	assert.ok(selection.node.canuse)
	assert.deepEqual([...intervals.values()], [60000])
	assert.equal(transport.calls.filter(c => c.body.method === 'getnodeinfo').length, 3)
	await proxy.rpc('getnodeinfo', [], { node: selection.node.key })
	assert.equal(transport.calls.length, 4, 'use the selected seed health result')
	const manager = proxy.manager
	clock.advance(299999)
	for (const socket of sockets) socket.onmessage({ data: '{}' })
	await proxy.ping()
	clock.advance(1)
	assert.equal(sockets.size, 3)
	clock.advance(299999)
	assert.equal(intervals.size, 0)
	assert.equal(sockets.size, 0)
	await Promise.all([proxy.ping(), proxy.ping()])
	assert.equal(proxy.manager, manager)
	assert.equal(intervals.size, 1)
	assert.equal(sockets.size, 3)
	await proxy.destroy()
	assert.equal(intervals.size + sockets.size, 0)
})

test('outage does not promote failed seeds or rescan on every RPC, then recovers', async () => {
	let online = false
	const { proxy, transport, clock, sockets } = fixture(opts => {
		if (!online) throw { code: -1 }
		return healthy(opts)
	})
	await proxy.init()
	const m = proxy.manager
	for (let i = 0; i < 50; i++) await assert.rejects(proxy.rpc('getuserprofile', ['a']))
	assert.equal(transport.calls.length, 5)
	for (let i = 0; i < 3; i++) {
		clock.advance(60000)
		await m.findTick()
	}
	assert.equal(m.initednodes().length, 0)
	assert.equal(sockets.size, 0)
	online = true
	clock.advance(60000)
	await m.findTick()
	assert.equal(m.canuseNodes().length, 3)
	assert.equal((await proxy.ping()).height, 4100000)
	await proxy.destroy()
})

test('late health responses cannot wake a suspended or destroyed proxy', async () => {
	for (const action of ['suspend', 'destroy']) {
		const gate = deferred()
		const started = deferred()
		const { proxy, sockets, intervals, transport } = fixture(opts => {
			started.resolve()
			return gate.promise.then(() => healthy(opts))
		})
		const init = proxy.init()
		const pending = assert.rejects(proxy.ping())
		await started.promise
		const manager = proxy.manager
		await proxy[action]()
		assert.ok(transport.calls.every(c => c.signal.aborted))
		gate.resolve()
		await Promise.all([init, pending])
		assert.equal(manager.canuseNodes().length, 0)
		assert.equal(intervals.size + sockets.size, 0)
		assert.equal(transport.calls.length, 3)
		if (action === 'suspend') {
			await proxy.init()
			assert.equal(sockets.size, 3)
			await proxy.destroy()
		}
	}
})

test('outage scans at most five candidates per warm pass, including after deadline', async () => {
	const gate = deferred()
	const started = deferred()
	const { proxy, transport, clock } = fixture(async () => {
		started.resolve()
		await gate.promise
		throw { code: 408 }
	}, {
		seeds: { list: () => Array.from({ length: 14 }, (_, i) => ({ host: 'x' + i + '.example' })) },
	})
	const read = assert.rejects(proxy.rpc('getuserprofile', ['a']), { message: 'node' })
	await started.promise
	clock.advance(30000)
	await read
	assert.equal(transport.calls.length, 3)
	gate.resolve()
	await proxy.init()
	assert.equal(transport.calls.length, 14)
	clock.advance(60000)
	await proxy.manager.findTick()
	assert.equal(transport.calls.length, 19)
	proxy.suspend()
	assert.equal(clock.pendingTimers(), 0)
	await proxy.destroy()
})

test('one readiness timer for concurrent callers, first reply unblocks them before discovery', async () => {
	const gate = deferred()
	const started = deferred()
	let first = true
	const { proxy, transport, clock } = fixture(opts => {
		if (!first) return gate.promise.then(() => healthy(opts))
		first = false
		started.resolve()
		return healthy(opts)
	})
	const requests = Array.from({ length: 60 }, () => proxy.rpc('getnodeinfo'))
	await started.promise
	assert.equal(clock.pendingTimers(), 2, 'one idle timer plus one shared deadline')
	const replies = await Promise.all(requests)
	assert.ok(replies.every(r => r.height === 4100000))
	assert.equal(transport.calls.length, 3)
	assert.equal(proxy.manager.isReady(), false)
	gate.resolve()
	await proxy.init()
	await proxy.destroy()
	assert.equal(clock.pendingTimers(), 0)
})

test('a simulated day of changing best nodes reuses the same three sockets', async () => {
	const { proxy, opened, sockets, clock, transport, intervals } = fixture()
	await proxy.init()
	const m = proxy.manager
	let selected = 0
	m.selectProbability = () => m.nodes[selected++ % 3]
	for (let i = 0; i < 1440; i++) {
		clock.advance(60000)
		for (const socket of sockets) {
			socket.onmessage({ data: { msg: 'new block', height: 4100001 + i, hash: 'h' + i, time: clock.now() } })
		}
		proxy.touch()
		await m.findTick()
	}
	assert.equal(intervals.size, 1)
	assert.equal(transport.calls.length, 3)
	assert.equal(opened(), 3)
	assert.equal(sockets.size, 3)
	assert.equal(clock.pendingTimers(), 4, 'one idle timer and three socket watchdogs')
	assert.ok(m.canuseNodes().every(n => n.chain().length <= 30))
	await proxy.destroy()
	assert.equal(clock.pendingTimers(), 0)
})

test('Cordova pause and repeated network switches leave no duplicate work or listeners', async t => {
	const oldWindow = global.window
	const oldDocument = global.document
	const { getEventListeners } = require('node:events')
	const document = new EventTarget()
	global.document = document
	global.window = { cordova: {}, navigator: { onLine: true } }
	t.after(() => {
		global.window = oldWindow
		global.document = oldDocument
	})
	const { proxy, sockets, intervals, clock, transport } = fixture()
	await proxy.init()
	for (let i = 0; i < 100; i++) {
		global.window.navigator.onLine = false
		document.dispatchEvent(new Event('offline'))
		document.dispatchEvent(new Event('offline'))
		await assert.rejects(proxy.rpc('getuserprofile', ['a']))
		clock.advance(60000)
		assert.equal(sockets.size + intervals.size, 0)
		assert.equal(clock.pendingTimers(), 0)
		global.window.navigator.onLine = true
		document.dispatchEvent(new Event('online'))
		await Promise.all(Array.from({ length: 10 }, () => proxy.fetch('nodes/select')))
		assert.equal(sockets.size, 3)
		assert.equal(intervals.size, 1)
		assert.equal(getEventListeners(document, 'offline').length, 1)
	}
	assert.equal(transport.calls.length, 3)
	document.dispatchEvent(new Event('pause'))
	await assert.rejects(proxy.ping(), { message: 'paused' })
	document.dispatchEvent(new Event('resume'))
	clock.advance(3600000)
	assert.equal(sockets.size + intervals.size, 0)
	await proxy.destroy()
	assert.equal(getEventListeners(document, 'offline').length, 0)
	assert.equal(getEventListeners(document, 'pause').length, 0)
	assert.equal(getEventListeners(document, 'resume').length, 0)
})

test('an old RPC finishing after wake cannot overwrite the new session cache', async () => {
	const gate = deferred()
	const started = deferred()
	let calls = 0
	const { proxy } = fixture(opts => {
		if (opts.body.method !== 'getuserprofile') return healthy(opts)
		calls++
		if (calls > 1) return { result: 'fresh' }
		started.resolve()
		return gate.promise.then(() => ({ result: 'old' }))
	})
	const read = () => proxy.rpc('getuserprofile', ['a'])
	const pending = read()
	await started.promise
	proxy.suspend()
	assert.equal(await read(), 'fresh')
	gate.resolve()
	assert.equal(await pending, 'old')
	assert.equal(await read(), 'fresh')
	assert.equal(calls, 2)
	assert.equal(proxy.cache.stats().waiting, 0)
	await proxy.destroy()
})

test('discovery probes at most five new peers and releases failed candidates', async () => {
	const { proxy, transport, sockets } = fixture(opts => {
		if (opts.body.method === 'getpeerinfo') {
			return { result: Array.from({ length: 500 }, (_, i) => ({ addr: 'peer' + i + '.example:1' })) }
		}
		if (opts.url.includes('peer0.')) throw { code: 408 }
		if (opts.url.includes('peer1.')) return { result: { height: 4100000, chain: 'test' } }
		return healthy(opts)
	}, { discoverOnInit: true })
	await proxy.init()
	assert.equal(transport.calls.length, 3 + 1 + 5)
	assert.deepEqual(proxy.manager.peers, {})
	assert.equal(proxy.manager.nodes.length, 5 + 3)
	assert.equal(proxy.manager.canuseNodes().length, 3)
	assert.equal(sockets.size, 3)
	await proxy.destroy()
})

test('repeated transport failures retire a stale node, RPC errors do not', async () => {
	let networkError = false
	const { proxy, sockets } = fixture(opts => {
		if (opts.body.method === 'getnodeinfo') return healthy(opts)
		if (networkError) throw { code: -1 }
		return { error: { code: -1, message: 'rpc' } }
	})
	await proxy.init()
	const m = proxy.manager
	const node = m.canuseNodes()[0]
	const attempt = () => proxy.rpc('getuserprofile', ['a'], { node: node.key })
	await assert.rejects(attempt())
	await assert.rejects(attempt())
	assert.equal(sockets.size, 3)
	networkError = true
	await assert.rejects(attempt())
	await assert.rejects(attempt())
	assert.equal(sockets.size, 2)
	assert.equal(node.export().canuse, false)
	await m.findTick()
	assert.equal(m.canuseNodes().length, 3)
	assert.equal(sockets.size, 3)
	await proxy.destroy()
})
