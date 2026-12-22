// Phase 3: authFetch + FETCH_REQUEST bridge use AssetTransport (docs/tor-asset-transport)
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '../..')
const appsPath = path.join(root, 'js/lib/apps/index.js')

function extractFunction(src, name) {
	const re = new RegExp(
		'var\\s+' + name + '\\s*=\\s*function\\s*\\([^)]*\\)\\s*\\{',
		'm'
	)
	const m = re.exec(src)
	assert.ok(m, 'expected function ' + name)

	let i = m.index + m[0].length
	let depth = 1
	while (i < src.length && depth > 0) {
		const ch = src[i]
		if (ch === '{') depth++
		else if (ch === '}') depth--
		i++
	}

	return src.slice(m.index, i)
}

function extractAuthFetchAction(src) {
	// Actions entry uses unquoted authFetch:; permissions uses 'authFetch':
	const marker = 'authFetch: {'
	const start = src.indexOf(marker)
	assert.ok(start !== -1, 'expected authFetch action')

	const actionStart = src.indexOf('action: function', start)
	assert.ok(actionStart !== -1, 'expected authFetch action fn')

	// Skip destructuring params `{ data, application }` then take the function body brace.
	const paramsOpen = src.indexOf('(', actionStart)
	assert.ok(paramsOpen !== -1, 'expected authFetch params')
	let i = paramsOpen + 1
	let depth = 1
	while (i < src.length && depth > 0) {
		const ch = src[i]
		if (ch === '(') depth++
		else if (ch === ')') depth--
		i++
	}

	const brace = src.indexOf('{', i)
	assert.ok(brace !== -1, 'expected authFetch body brace')
	i = brace + 1
	depth = 1
	while (i < src.length && depth > 0) {
		const ch = src[i]
		if (ch === '{') depth++
		else if (ch === '}') depth--
		i++
	}

	return src.slice(actionStart, i)
}

test('authFetch uses AssetTransport json + signature; no bare fetch', () => {
	const src = fs.readFileSync(appsPath, 'utf8')
	const body = extractAuthFetchAction(src)

	assert.ok(body.indexOf('AssetTransport.fetch') !== -1)
	assert.ok(body.indexOf("responseType: 'json'") !== -1)
	assert.ok(body.indexOf('signature') !== -1)
	assert.ok(body.indexOf('JSON.stringify(payload)') !== -1)
	assert.ok(!/\bfetch\s*\(/.test(body.replace(/AssetTransport\.fetch/g, '')))
})

test('swListener FETCH_REQUEST uses AssetTransport arraybuffer; keeps FETCH_RESPONSE protocol', () => {
	const src = fs.readFileSync(appsPath, 'utf8')
	const body = extractFunction(src, 'swListener')

	assert.ok(body.indexOf('AssetTransport.fetch') !== -1)
	assert.ok(body.indexOf("responseType: 'arraybuffer'") !== -1)
	assert.ok(body.indexOf("type: 'FETCH_RESPONSE'") !== -1)
	assert.ok(body.indexOf('requestId') !== -1)
	assert.ok(body.indexOf('Array.from') !== -1)
	assert.ok(!/\bfetch\s*\(/.test(body.replace(/AssetTransport\.fetch/g, '')))
})

test('mocked authFetch helper returns JSON; reject exposes message only', async () => {
	const calls = []

	global.AssetTransport = {
		fetch: async function (opts) {
			calls.push(opts)
			if (opts.url === 'https://api.example/fail') {
				return Promise.reject({ code: -1, message: 'httperror' })
			}
			return {
				status: 200,
				headers: {},
				data: { ok: true, echo: JSON.parse(opts.body).hello }
			}
		}
	}

	const _ = { isObject: function (v) { return v && typeof v === 'object' && !Array.isArray(v) } }

	const authFetchAction = function (data, application, app) {
		var url = data.url
		var signature = app.user.signature(application.manifest.id)
		var payload = (data.data && _.isObject(data.data)) ? data.data : {}

		payload.signature = signature

		return AssetTransport.fetch({
			url: url,
			method: data.method || 'GET',
			headers: data.headers || {},
			body: JSON.stringify(payload),
			responseType: 'json'
		}).then(function (res) {
			return res.data
		})
	}

	const app = {
		user: {
			signature: function (id) {
				return 'sig-for-' + id
			}
		}
	}
	const application = { manifest: { id: 'demo.app' } }

	const out = await authFetchAction(
		{ url: 'https://api.example/ok', data: { hello: 'world' }, method: 'POST' },
		application,
		app
	)

	assert.deepEqual(out, { ok: true, echo: 'world' })
	assert.equal(calls.length, 1)
	assert.equal(calls[0].responseType, 'json')
	assert.equal(calls[0].method, 'POST')
	const sent = JSON.parse(calls[0].body)
	assert.equal(sent.hello, 'world')
	assert.equal(sent.signature, 'sig-for-demo.app')

	let rejected
	try {
		await authFetchAction(
			{ url: 'https://api.example/fail', data: {} },
			application,
			app
		)
	} catch (e) {
		rejected = e
	}

	assert.ok(rejected)
	assert.equal(rejected.message, 'httperror')
	assert.equal(rejected.code, -1)
	assert.ok(String(rejected.message).indexOf('api.example') === -1)
	assert.ok(String(rejected.message).indexOf('sig-for') === -1)
	assert.ok(JSON.stringify(rejected).indexOf('signature') === -1)

	delete global.AssetTransport
})
