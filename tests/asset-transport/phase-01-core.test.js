// Phase 1: AssetTransport responseType modes, Tor URL helper reuse, no CORS relay
// (docs/tor-asset-transport/TESTING.md). No real network in CI.
const { test, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '../..')
const assetPath = path.join(root, 'js/lib/client/asset-transport.js')
const transportPath = path.join(root, 'js/lib/client/localnode/transport.js')
const AssetTransport = require(assetPath)
const Transport = require(transportPath)

const saved = {}

beforeEach(() => {
	saved.window = global.window
	saved.fetch = global.fetch
	Transport.setCordovaTorResolver(null)
})

afterEach(() => {
	if (saved.window === undefined) delete global.window
	else global.window = saved.window

	if (saved.fetch === undefined) delete global.fetch
	else global.fetch = saved.fetch

	Transport.setCordovaTorResolver(null)
})

function mockFetchResponse(body, status, headers) {
	return {
		status: status == null ? 200 : status,
		headers: {
			forEach: function (cb) {
				const h = headers || {}
				Object.keys(h).forEach(function (k) {
					cb(h[k], k)
				})
			}
		},
		text: async function () {
			if (typeof body === 'string') return body
			if (body == null) return ''
			return JSON.stringify(body)
		},
		arrayBuffer: async function () {
			if (body instanceof ArrayBuffer) return body
			const s = typeof body === 'string' ? body : JSON.stringify(body || '')
			const buf = Buffer.from(s, 'utf8')
			return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
		},
		blob: async function () {
			const s = typeof body === 'string' ? body : JSON.stringify(body || '')
			return { size: s.length, type: 'application/octet-stream', _text: s }
		}
	}
}

test('asset-transport.js exists and is registered in js/_map.js after localnode', () => {
	assert.ok(fs.existsSync(assetPath))

	const mapSrc = fs.readFileSync(path.join(root, 'js/_map.js'), 'utf8')
	const assetIdx = mapSrc.indexOf('js/lib/client/asset-transport.js')
	const indexIdx = mapSrc.indexOf('js/lib/client/localnode/index.js')
	const apiIdx = mapSrc.indexOf('js/lib/client/api.js')

	assert.ok(assetIdx !== -1)
	assert.ok(indexIdx !== -1)
	assert.ok(assetIdx > indexIdx)
	assert.ok(apiIdx === -1 || assetIdx < apiIdx)
})

test('fetch rejects missing url', async () => {
	await assert.rejects(
		() => AssetTransport.fetch({}),
		(err) => err && err.code === -1 && err.message === 'missingurl'
	)
})

test('browser text GET returns string body', async () => {
	const url = 'https://apps.example/b_manifest.json'
	let calledUrl = null

	global.window = {}
	global.fetch = async function (u) {
		calledUrl = u
		return mockFetchResponse('{"name":"demo"}', 200, { 'content-type': 'text/plain' })
	}

	const out = await AssetTransport.fetch({
		url: url,
		method: 'GET',
		responseType: 'text'
	})

	assert.equal(calledUrl, url)
	assert.equal(out.status, 200)
	assert.equal(out.data, '{"name":"demo"}')
})

test('browser arraybuffer GET returns ArrayBuffer', async () => {
	global.window = {}
	global.fetch = async function () {
		return mockFetchResponse('PNGDATA', 200)
	}

	const out = await AssetTransport.fetch({
		url: 'https://apps.example/b_icon.png',
		responseType: 'arraybuffer'
	})

	assert.equal(out.status, 200)
	assert.ok(out.data instanceof ArrayBuffer)
	assert.ok(out.data.byteLength > 0)
})

test('browser json GET parses object; invalid JSON rejects', async () => {
	global.window = {}
	global.fetch = async function () {
		return mockFetchResponse('{"ok":true}', 200)
	}

	const out = await AssetTransport.fetch({
		url: 'https://apps.example/data.json',
		responseType: 'json'
	})

	assert.deepEqual(out.data, { ok: true })

	global.fetch = async function () {
		return mockFetchResponse('not-json{', 200)
	}

	await assert.rejects(
		() =>
			AssetTransport.fetch({
				url: 'https://apps.example/bad.json',
				responseType: 'json'
			}),
		(err) => err && err.code === -1 && err.message === 'invalidjson'
	)
})

test('browser path does not rewrite to CORS relay 18081', async () => {
	const url = 'https://seed.example:38081/public/asset.bin'
	let calledUrl = null

	global.window = {}
	global.fetch = async function (u) {
		calledUrl = String(u)
		return mockFetchResponse('ok', 200)
	}

	await AssetTransport.fetch({ url: url, responseType: 'text' })

	assert.equal(calledUrl, url)
	assert.ok(!calledUrl.includes('18081'))
	assert.ok(!calledUrl.includes('127.0.0.1'))
})

test('cordova Tor rewrite changes sendRequest URL; responseType text', async () => {
	const target = 'https://apps.example/b_manifest.json'
	let called = null

	Transport.setCordovaTorResolver(function (u) {
		return Transport.buildCordovaTorProxyUrl(u)
	})

	global.window = {
		cordova: {
			plugin: {
				http: {
					sendRequest: function (url, options, success) {
						called = { url: url, options: options }
						success({
							status: 200,
							headers: { 'content-type': 'application/json' },
							data: '{"name":"via-tor"}'
						})
					}
				}
			}
		}
	}

	const out = await AssetTransport.fetch({
		url: target,
		method: 'GET',
		responseType: 'text'
	})

	assert.equal(called.url, Transport.buildCordovaTorProxyUrl(target))
	assert.ok(called.url.indexOf('http://localhost:8181/') === 0)
	assert.equal(called.options.responseType, 'text')
	assert.equal(out.data, '{"name":"via-tor"}')
	assert.equal(out.status, 200)
})

test('cordova timeout status -8 rejects code 20', async () => {
	Transport.setCordovaTorResolver(function (u) {
		return u
	})

	global.window = {
		cordova: {
			plugin: {
				http: {
					sendRequest: function (url, options, success, failure) {
						failure({ status: -8, error: 'timeout' })
					}
				}
			}
		}
	}

	await assert.rejects(
		() =>
			AssetTransport.fetch({
				url: 'https://apps.example/slow',
				responseType: 'text'
			}),
		(err) => err && err.code === 20 && err.message === 'timeout'
	)
})

for (const mode of ['ALWAYS', 'AUTO']) {
	test(`Cordova waits for Tor before sending a ${mode} request that needs it`, async (t) => {
		const target = 'https://apps.example/b_manifest.json'
		const settings = {}
		const requests = []
		let probed = false
		const document = new EventTarget()
		const originalDocument = global.document
		global.document = document
		t.after(() => {
			if (originalDocument === undefined) delete global.document
			else global.document = originalDocument
		})
		global.window = {
			cordova: {
				plugins: {
					torRunner: {
						supportsReadinessEvents: true,
						getSettings: () => settings,
						isUseWithTor(url, success) {
							probed = true
							assert.equal(url, target)
							success(mode === 'AUTO' ? { redirect: false, pending: true } : { redirect: true })
						}
					}
				},
				plugin: {
					http: {
						sendRequest(url, options, success) {
							requests.push(url)
							success({ status: 200, data: 'manifest' })
						}
					}
				}
			}
		}

		const result = AssetTransport.fetch({ url: target })
		assert.equal(probed, false)
		Object.assign(settings, { torMode: mode, torState: 'STARTING' })
		document.dispatchEvent(new Event('torRunnerSettingsChanged'))
		await new Promise(setImmediate)
		assert.equal(probed, true)
		assert.deepEqual(requests, [])

		settings.torState = 'RUNNING'
		document.dispatchEvent(new Event('torRunnerSettingsChanged'))
		assert.equal((await result).viaTor, true)
		assert.deepEqual(requests, [Transport.buildCordovaTorProxyUrl(target)])
	})
}

test('browser non-2xx rejects httperror', async () => {
	global.window = {}
	global.fetch = async function () {
		return mockFetchResponse('nope', 404)
	}

	await assert.rejects(
		() =>
			AssetTransport.fetch({
				url: 'https://apps.example/missing',
				responseType: 'text'
			}),
		(err) => err && err.code === 404 && err.message === 'httperror'
	)
})
