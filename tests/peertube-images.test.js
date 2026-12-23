const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const servers = require('../js/peertube-servers.js')
const LocalNodeProxy = require('../js/lib/client/localnode/index.js')

const root = path.resolve(__dirname, '..')
const source = name => fs.readFileSync(path.join(root, name), 'utf8')
const plain = value => JSON.parse(JSON.stringify(value))

function registry() {
	return {
		archive: {
			regular: { host: 'archive.example' },
			double: { host: 'new.example', archiveDouble: true },
			next: { host: 'newest.example', archiveDouble: true }
		},
		swarms: {
			old: { archived: ['regular', 'double'], list: [{ host: 'old.example' }] },
			renamed: { archived: ['next'], list: [{ host: 'new.example' }] },
			retired: { archived: ['regular'], list: [{ host: 'retired.example' }, 'mirror.example'] },
			live: { archived: false, list: [{ host: 'newest.example', online: true }] },
			test: { testnet: true, archived: ['regular'], list: [{ host: 'test.example' }] }
		}
	}
}

test('registry routes prefer archiveDouble, follow rotations and preserve the input', () => {
	const list = registry()
	const before = plain(list)
	assert.deepEqual(servers.imageHosts(list, 'mainnet'), {
		'old.example': 'newest.example',
		'new.example': 'newest.example',
		'retired.example': 'archive.example',
		'mirror.example': 'archive.example'
	})
	assert.deepEqual(servers.imageHosts(list, 'testnet'), { 'test.example': 'archive.example' })
	assert.deepEqual(list, before)
})

test('missing archives, self references and cycles do not create broken routes', () => {
	const list = registry()
	list.swarms.old.archived = ['missing', 'double']
	assert.equal(servers.imageHosts(list)['old.example'], 'newest.example')
	list.archive.next.host = 'old.example'
	assert.deepEqual(servers.imageHosts(list), {
		'retired.example': 'archive.example', 'mirror.example': 'archive.example'
	})
	list.archive.next.host = 'new.example'
	assert.equal(servers.imageHosts(list)['old.example'], 'new.example')
	assert.equal(servers.imageHosts(list)['new.example'], undefined)
	assert.deepEqual(servers.imageHosts(null), {})
})

function imageFunctions(hosts) {
	const context = vm.createContext({
		PeertubeServers: servers,
		window: {
			project_config: { peertubeImageServers: hosts },
			history: { pushState() {}, replaceState() {} },
			addEventListener() {}, parent: { postMessage() {} }
		},
		document: { location: { pathname: '/', search: '' } },
		navigator: {}
	})
	const functions = source('js/functions.js')
	vm.runInContext(functions.slice(functions.indexOf('replaceArchiveInImage = function'), functions.indexOf('function Circles(params)')), context)
	vm.runInContext(source('js/lib/apps/sdk.js'), context)
	vm.runInContext('var sdk = new BastyonSdk(); sdk.project = window.project_config;', context)
	return [context.replaceArchiveInImage, context.sdk.manageBastyonImageSrc]
}

test('frontend and standalone miniapp SDK rewrite only the URL host, preserving path/query/port', () => {
	const hosts = servers.imageHosts(registry())
	for (const rewrite of imageFunctions(hosts)) {
		for (const prefix of ['https://', 'http://', '//']) {
			assert.equal(rewrite(prefix + 'old.example:8443/images/a.jpg?from=old.example#x'), prefix + 'newest.example:8443/images/a.jpg?from=old.example#x')
		}
		assert.equal(rewrite('https://OLD.EXAMPLE/images/a.jpg'), 'https://newest.example/images/a.jpg')
		assert.equal(rewrite('https://retired.example/static/previews/a.jpg'), 'https://archive.example/static/previews/a.jpg')
		assert.equal(rewrite('https://newest.example/images/a.jpg'), 'https://newest.example/images/a.jpg')
		assert.equal(rewrite('https://old.example.evil/images/a.jpg'), 'https://old.example.evil/images/a.jpg')
		assert.equal(rewrite('https://example.com/old.example?url=https://old.example/a.jpg'), 'https://example.com/old.example?url=https://old.example/a.jpg')
		assert.equal(rewrite('https://old.example@evil.example/a.jpg'), 'https://old.example@evil.example/a.jpg')
		assert.equal(rewrite('data:image/png;base64,abc'), 'data:image/png;base64,abc')
		assert.equal(rewrite('/images/old.example.jpg'), '/images/old.example.jpg')
		assert.equal(rewrite('https://http://old.example/images/a.jpg'), 'http://newest.example/images/a.jpg')
		assert.equal(rewrite('https://test.pocketnet.app:8092/a.jpg'), 'https://pocketnet.app:8092/a.jpg')
		assert.equal(rewrite('https://bastyon.com:8092/a.jpg'), 'https://pocketnet.app:8092/a.jpg')
		assert.equal(rewrite(''), '')
	}
})

test('images stay usable when a project has no new routing metadata', () => {
	for (const rewrite of imageFunctions(undefined)) {
		assert.equal(rewrite('https://old.example/images/a.jpg'), 'https://old.example/images/a.jpg')
	}
})

test('Electron loads the routing script before functions.js without an injected global', () => {
	const scripts = Array.from(source('tpls/index_el.html.tpl').matchAll(/<script\b[^>]*\bsrc="([^"?]+)(?:\?[^\"]*)?"[^>]*>/g), match => match[1])
	const routingAt = scripts.indexOf('js/peertube-servers.js')
	const functionsAt = scripts.indexOf('js/functions.js')
	assert.ok(routingAt !== -1 && routingAt < functionsAt)
	assert.ok(routingAt < scripts.indexOf('js/app.js'))

	const context = vm.createContext({
		window: { project_config: { peertubeImageServers: servers.imageHosts(registry()) } },
		module: { exports: {} }
	})
	for (const script of scripts.slice(routingAt, functionsAt + 1)) {
		const code = source(script)
		vm.runInContext(script === 'js/functions.js'
			? code.slice(code.indexOf('replaceArchiveInImage = function'), code.indexOf('function Circles(params)'))
			: code, context)
	}
	assert.equal(context.replaceArchiveInImage('https://old.example/images/a.jpg'), 'https://newest.example/images/a.jpg')
	assert.equal(context.module.exports, context.PeertubeServers)
})

function apiContext(fetchResult) {
	const context = vm.createContext({
		PeertubeServers: servers, self: {},
		window: { project_config: { peertubeImageServers: { 'boot.example': 'archive.example' } } },
		internal: { proxy: { api: { peertubeserversList: () => Promise.resolve(fetchResult) } } }
	})
	const api = source('js/lib/client/api.js')
	vm.runInContext(api.slice(api.indexOf('    self.getPeertubeserversList = function'), api.indexOf('    self.initIf = function')), context)
	return context
}

test('API applies full registry, preserves bootstrap with older proxies and clears stale routes', async () => {
	const legacy = { archivedPeertubeServers: ['old.example'] }
	const old = apiContext(legacy)
	await old.self.getPeertubeserversList()
	assert.deepEqual(plain(old.window.project_config.peertubeImageServers), { 'boot.example': 'archive.example' })
	assert.deepEqual(plain(old.window.project_config.archivedPeertubeServers), ['old.example'])
	const current = apiContext({ ...legacy, peertubeServers: registry() })
	await current.self.getPeertubeserversList()
	assert.deepEqual(plain(current.window.project_config.peertubeImageServers), servers.imageHosts(registry()))
	const empty = apiContext({ archivedPeertubeServers: [], peertubeServers: { archive: {}, swarms: {} } })
	await empty.self.getPeertubeserversList()
	assert.deepEqual(plain(empty.window.project_config.peertubeImageServers), {})
})

test('proxy API caches full registry and retries an empty legacy response', async () => {
	const api = source('js/lib/client/api.js')
	const start = api.indexOf('    var peertubeserversListRecieved = null')
	const end = api.indexOf('        ping : () => {', start)
	let calls = 0
	let response = { archivedPeertubeServers: [] }
	const context = vm.createContext({ self: { fetch: () => { calls++; return Promise.resolve(response) } } })
	vm.runInContext(api.slice(start, end) + '\n};', context)
	assert.equal(await context.self.api.peertubeserversList(), null)
	response = { archivedPeertubeServers: [], peertubeServers: { archive: {}, swarms: {} } }
	assert.deepEqual(await context.self.api.peertubeserversList(), response)
	await context.self.api.peertubeserversList()
	assert.equal(calls, 2)
})

test('localnodes returns the full registry online and from its offline cache', async () => {
	const mem = {}
	const storage = { getItem: key => mem[key] || null, setItem: (key, value) => { mem[key] = value } }
	const list = registry()
	const proxy = new LocalNodeProxy(null, { createStore: false, storage, peertubeFetch: () => Promise.resolve(list) })
	const online = await proxy.peertubeserversList()
	assert.deepEqual(online.peertubeServers, list)
	assert.ok(Array.isArray(online.archivedPeertubeServers))
	const offline = new LocalNodeProxy(null, { createStore: false, storage, peertubeFetch: () => Promise.reject(new Error('offline')) })
	assert.deepEqual((await offline.peertubeserversList()).peertubeServers, list)
})

test('proxy16 preserves the registry while retaining the legacy archived-host response', async () => {
	const list = registry()
	list.swarms.retired.list = [{ host: 'retired.example' }]
	const before = plain(list)
	let offline = false
	const context = vm.createContext({
		self: {}, test: false, config: { peertubesListLink: 'https://registry.example/list.json' },
		transports: { fetch: async () => {
			if (offline) throw new Error('offline')
			return { json: async () => list }
		} },
		offlinePeertubeList: list, console: { error() {} },
		peertube: { info: () => ({ instances: {
			old: { host: 'old.example', archived: true },
			current: { host: 'newest.example', archived: false }
		} }) }
	})
	const proxy = source('proxy16/proxy.js')
	vm.runInContext(proxy.slice(proxy.indexOf('\tvar trustpeertube = []'), proxy.indexOf('\tself.kit = {')), context)
	const swarms = await context.self.peertube.syncAndReadList('mainnet')
	assert.deepEqual(list, before)
	assert.deepEqual(context.self.peertube.getServersList(), before)
	assert.equal(swarms[0][0].archived, true)
	assert.deepEqual(plain(context.self.peertube.getArchivedServers()), ['old.example'])
	offline = true
	await context.self.peertube.syncAndReadList('mainnet')
	assert.deepEqual(context.self.peertube.getServersList(), before)
})
