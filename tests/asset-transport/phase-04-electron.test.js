const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const guard = require('../../js/lib/apps/loopback-guard.js')

const file = { url: 'https://example.org/b_manifest.json', miniappId: 'demo.app', method: 'GET' }

function electron({ mode = 'auto', direct = true, ready = true, fetch } = {}) {
	const calls = []
	const proxy = { direct, get: { info: async () => ({ info: { tor: { enabled3: mode } } }) } }
	const app = { api: { get: { current: () => proxy } }, user: { address: {} } }
	const ipcRenderer = { invoke: async (name, payload) => {
		if (name === 'miniapp-tor-ready') {
			calls.push('ready')
			return ready
		}
		assert.equal(name, 'electron-toggle-proxy')
		assert.equal(payload.direct, true)
		const on = payload.forceSessionProxy || payload.torMode === 'always'
		calls.push(on ? 'on' : 'off')
		return on
	} }
	const context = vm.createContext({
		_Electron: true, window: { app }, localStorage: { getItem: () => null }, MiniappLoopbackGuard: guard,
		deep: () => null, require: () => ({ ipcRenderer }), setInterval: () => 1, clearInterval: () => {},
		fetch: async (url, opts) => {
			calls.push('fetch')
			return fetch(url, opts)
		}
	})
	for (const src of ['apps/index.js', 'client/asset-transport.js']) {
		vm.runInContext(fs.readFileSync(path.join(__dirname, '../../js/lib', src), 'utf8'), context)
	}
	app.apps = new context.BastyonApps(app)
	return { app, calls, apps: app.apps, request: context.AssetTransport.fetch }
}

test('Installed miniapps launch independently of the optional review metadata lookup', async () => {
	const { app, apps } = electron()
	let lookups = 0
	const getbyid = async () => { lookups++; return { hash: 'published' } }
	app.platform = { sdk: { miniapps: { getbyid } } }
	const id = file.miniappId
	apps.get.installed()[id] = { id, installed: true }
	const launch = await apps.get.application(id, { deferPublished: true })
	assert.equal(launch.application.id, id)
	assert.equal(lookups, 0)
	const published = await apps.hydratePublishedApp(launch.application)
	assert.equal(published.hash, 'published')
	assert.equal(lookups, 1)
})

test('Electron auto retries a blocked install GET after SOCKS is ready, then restores direct', async () => {
	let attempts = 0
	const { calls, request } = electron({ fetch: () => {
		if (!attempts++) throw new TypeError('connection reset')
		return new Response('manifest')
	} })
	const res = await request(file)
	assert.equal(res.viaTor, true)
	assert.equal(res.data, 'manifest')
	assert.deepEqual(calls, ['fetch', 'ready', 'on', 'fetch', 'off'])
})

test('Electron auto does not enable SOCKS on direct success or HTTP errors', async () => {
	for (const status of [200, 403, 404]) {
		const { calls, request } = electron({ fetch: () => new Response('', { status }) })
		if (status === 200) assert.equal((await request(file)).viaTor, false)
		else await assert.rejects(request(file), e => e.code === status)
		assert.deepEqual(calls, ['fetch'])
	}
})

test('Electron never replays signed requests, loopback, POST or non-install requests', async () => {
	for (const extra of [{ headers: { 'X-Test': '1' } }, { url: 'https://localhost/a' },
		{ method: 'POST', body: 'test' }, { miniappId: undefined }]) {
		const { calls, request } = electron({ fetch: () => { throw new TypeError() } })
		await assert.rejects(request({ ...file, ...extra }))
		assert.deepEqual(calls, ['fetch'])
	}
})

test('Electron respects disabled Tor and remote proxies', async () => {
	for (const config of [{ mode: 'neveruse' }, { direct: false }]) {
		const { calls, request } = electron({ ...config, fetch: () => { throw new TypeError() } })
		await assert.rejects(request(file))
		assert.deepEqual(calls, ['fetch'])
	}
})

test('Always cannot fall back to direct when Tor is unavailable', async () => {
	const { calls, request } = electron({ mode: 'always', ready: false })
	await assert.rejects(request(file), e => e.message === 'torunavailable')
	assert.deepEqual(calls, ['ready'])
})

test('A fresh hint avoids the direct attempt and failed reads still release SOCKS', async () => {
	const { calls, apps, request } = electron({ fetch: () => { throw new TypeError() } })
	apps.setTorHint(file.miniappId, true)
	await assert.rejects(request(file))
	assert.deepEqual(calls, ['ready', 'on', 'fetch', 'off'])
})

test('Concurrent frames share one startup and release only after the last closes', async () => {
	const { calls, apps } = electron()
	const acquire = () => apps.acquireMiniappTorSocks('before-init')
	assert.deepEqual(await Promise.all([acquire(), acquire()]), [true, true])
	await apps.releaseMiniappTorSocks()
	assert.deepEqual(calls, ['ready', 'on'])
	await apps.releaseMiniappTorSocks()
	assert.deepEqual(calls, ['ready', 'on', 'off'])
})

test('A cancelled frame does not retain temporary SOCKS after startup', async () => {
	const { apps, calls } = electron()
	const controller = new AbortController()
	const acquiring = apps.acquireMiniappTorSocks('before-init', controller.signal)
	controller.abort()
	assert.equal(await acquiring, false)
	assert.equal(apps.isMiniappTorSocksActive(), false)
	assert.equal(calls.includes('on'), calls.includes('off'))
})

test('Always keeps the session proxied after an install completes', async () => {
	const { calls, request } = electron({ mode: 'always', fetch: () => new Response('ok') })
	assert.equal((await request(file)).viaTor, true)
	assert.deepEqual(calls, ['ready', 'on', 'fetch', 'on'])
})

test('Auto can still reach a recovered host if a cached hint cannot start Tor', async () => {
	const { calls, apps, request } = electron({ ready: false, fetch: () => new Response('ok') })
	apps.setTorHint(file.miniappId, true)
	assert.equal((await request(file)).viaTor, false)
	assert.deepEqual(calls, ['ready', 'fetch'])
})

test('Simultaneous icon and manifest probes share the same pending result', async () => {
	const transports = createTransports()
	let probes = 0
	transports.pingHost = async () => { probes++; return true }
	const results = await Promise.all([
		transports.hasDirectAccess(file.url),
		transports.hasDirectAccess('https://example.org/b_icon.png')
	])
	assert.deepEqual(results, [true, true])
	assert.equal(probes, 1)
})

test('Proxy waits for one Tor startup and rechecks the setting before using it', async () => {
	const transports = createTransports()
	let starts = 0
	let ready = false
	const settings = { enabled3: 'neveruse' }
	transports.torapplications = {
		settings, isStarted: () => ready,
		start: async () => { starts++; return true },
		resetTimer: () => assert.fail('Tor was disabled during startup')
	}
	transports.waitTorReady = async () => {
		ready = true
		settings.enabled3 = 'neveruse'
		return true
	}
	assert.equal(await transports.prepareMiniappTor(), false)
	assert.equal(starts, 0)
	settings.enabled3 = 'auto'
	assert.deepEqual(await Promise.all([transports.prepareMiniappTor(), transports.prepareMiniappTor()]), [false, false])
	assert.equal(starts, 1)
})

function createTransports() {
	// proxy16 sets global.fetch during module initialization.
	const originalFetch = global.fetch
	try {
		const Transports = require('../../proxy16/transports.js')
		return new Transports()
	} finally {
		global.fetch = originalFetch
	}
}
