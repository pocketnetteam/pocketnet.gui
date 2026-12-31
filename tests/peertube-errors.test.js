const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { createRequire } = require('node:module')
const proxyRequire = createRequire(path.join(__dirname, '../proxy16/package.json'))
const _ = proxyRequire('underscore')

const root = path.resolve(__dirname, '..')
const source = name => fs.readFileSync(path.join(root, name), 'utf8')
const deep = (object, key) => key.split('.').reduce((value, part) => value && value[part], object)
const host = 'video.example'

function setup(overrides = {}) {
	const app = {
		localization: { e: key => key },
		user: { address: { value: 'public-address' }, isState: cb => cb(true), signature: () => ({ signature: 'secret-signature' }) }
	}
	const context = vm.createContext({
		_, deep, window: {}, localStorage: {}, AbortController, setTimeout, clearTimeout,
		isInStandaloneMode: () => false, serialize: data => new URLSearchParams(data).toString(),
		fetch: async () => ({ ok: true, status: 200, text: async () => '{}' }),
		axios: Object.assign(async () => ({ data: {} }), { CancelToken: function () {}, isCancel: () => false }),
		...overrides
	})
	vm.runInContext(source('js/peertube.js'), context)
	const handler = new context.PeerTubePocketnet(app)
	handler.api.proxy.bestIfNeed = () => Promise.resolve(host)
	return { handler, context }
}

test('HTTP auth failure retains the original request, status and server message through me()', async () => {
	const error = Object.assign(new Error('Request failed with status code 403'), {
		response: { status: 403, data: { error: 'Account rejected', access_token: 'secret-token' } },
		config: { headers: { Authorization: 'Bearer secret-token' }, data: 'secret-signature' }
	})
	const { handler } = setup({
		fetch: async () => ({ ok: true, status: 200, text: async () => '{"client_id":"id","client_secret":"secret"}' }),
		axios: Object.assign(async () => { throw error }, { CancelToken: function () {} })
	})
	await assert.rejects(handler.api.user.me(), failure => {
		const details = handler.helpers.errorDetails(failure, { operation: 'initialization' })
		assert.equal(details.request, 'pocketnetAuth')
		assert.equal(details.path, 'api/v1/users/blockChainAuth')
		assert.equal(details.host, host)
		assert.equal(details.method, 'POST')
		assert.equal(details.status, '403')
		assert.equal(details.type, 'HTTP')
		assert.equal(details['response.error'], 'Account rejected')
		assert.doesNotMatch(JSON.stringify(details), /secret-token|secret-signature|headers|config/)
		assert.equal(error.details, undefined, 'the original error is not mutated')
		return true
	})
})

test('fetch network failures and malformed JSON retain their exception and stack', async () => {
	for (const malformed of [false, true]) {
		const { handler } = setup({ fetch: async () => {
			if (!malformed) throw new TypeError('Failed to fetch')
			return { ok: true, status: 200, text: async () => '<html>Bad gateway</html>' }
		} })
		await assert.rejects(handler.api.user.getClientId(host), failure => {
			const details = handler.helpers.errorDetails(failure)
			assert.equal(details.type, malformed ? 'JavaScript' : 'Network')
			assert.equal(details.name, malformed ? 'SyntaxError' : 'TypeError')
			assert.equal(details.request, 'oauthClientsLocal')
			assert.match(details.stack, malformed ? /SyntaxError/ : /Failed to fetch/)
			return true
		})
	}
})

test('incomplete successful auth responses explain which fields were missing without showing their values', async () => {
	for (const stage of ['oauthClientsLocal', 'pocketnetAuth', 'getToken']) {
		const { handler } = setup({
			fetch: async url => ({ ok: true, status: 200, text: async () => JSON.stringify(
				url.endsWith('oauth-clients/local')
					? (stage === 'oauthClientsLocal' ? { client_secret: 'hidden-secret' } : { client_id: 'id', client_secret: 'hidden-secret' })
					: { access_token: 'hidden-token' }
			) }),
			axios: Object.assign(async () => ({ data: stage === 'pocketnetAuth'
				? { externalAuthToken: 'hidden-auth-token' }
				: { externalAuthToken: 'hidden-auth-token', username: 'name' }
			}), { CancelToken: function () {} })
		})
		await assert.rejects(handler.api.user.me(), failure => {
			const details = handler.helpers.errorDetails(failure)
			assert.equal(details.request, stage)
			assert.match(details.reason, /Missing/)
			assert.doesNotMatch(JSON.stringify(details), /hidden-/)
			return true
		})
	}
})

test('diagnostics redact credentials, ignore arbitrary or circular payloads and bound text size', () => {
	const { handler } = setup()
	const error = new Error('Request https://user:pass@video.example/path?token=url-secret failed; password="text-secret"; Bearer bearer-secret')
	error.response = { status: 500, data: {
		message: 'externalAuthToken=auth-secret; client_secret="client-secret"; private_key=key-secret',
		refresh_token: 'refresh-secret', headers: { Cookie: 'cookie-secret' }
	} }
	error.config = error
	const details = handler.helpers.errorDetails(error)
	assert.match(details.message, /\[redacted\]/)
	assert.match(details['response.message'], /\[redacted\]/)
	assert.doesNotMatch(JSON.stringify(details), /url-secret|text-secret|bearer-secret|auth-secret|client-secret|key-secret|refresh-secret|cookie-secret|user:pass/)
	assert.equal(handler.helpers.errorDetails('x'.repeat(10000)).message.length, 6000)
})

test('public PeerTube requests do not access token storage', async () => {
	const { handler } = setup({ localStorage: new Proxy({}, { get() { throw new Error('Storage unavailable') } }) })
	assert.equal(await handler.api.user.authIfNeed(false, host), undefined)
	await handler.api.user.getClientId(host)
})

test('invalid cached tokens restart authorization once and remove only the affected account and host', async () => {
	const key = 'token_public-address_' + host
	for (const raw of ['broken json', 'null', 'false', '42', '[]', '{}',
		JSON.stringify({ access_token: 'old', refresh_token: 'old', expires_in: 'invalid' }),
		JSON.stringify({ access_token: '', refresh_token: 'old', expires_in: Date.now() }),
		JSON.stringify({ access_token: 'old', expires_in: Date.now() })]) {
		const storage = { [key]: raw, token_other_account: 'preserve-token', preference: 'preserve-setting' }
		const { handler } = setup({ localStorage: storage })
		let attempts = 0
		handler.api.user.auth = async (actualHost, renew) => {
			attempts++
			assert.equal(actualHost, host)
			assert.equal(renew, true)
			assert.equal(storage[key], undefined)
			return { access_token: 'fresh' }
		}
		assert.equal((await handler.api.user.authIfNeed(true, host, true)).access_token, 'fresh')
		assert.equal(attempts, 1)
		assert.equal(storage.token_other_account, 'preserve-token')
		assert.equal(storage.preference, 'preserve-setting')
	}
})

test('valid tokens are reused and expired tokens follow the existing renewal path', async () => {
	const key = 'token_public-address_' + host
	const valid = { access_token: 'cached', refresh_token: 'refresh', expires_in: Math.floor(Date.now() / 1000) + 3600 }
	const storage = { [key]: JSON.stringify(valid) }
	const { handler } = setup({ localStorage: storage })
	let attempts = 0
	const fresh = { access_token: 'fresh' }
	handler.api.user.auth = async () => { attempts++; return fresh }
	assert.deepEqual(JSON.parse(JSON.stringify(await handler.api.user.authIfNeed(true, host))), valid)
	assert.equal(attempts, 0)
	storage[key] = JSON.stringify({ ...valid, expires_in: 1 })
	assert.equal(await handler.api.user.authIfNeed(true, host), fresh)
	assert.equal(attempts, 1)
})

test('corruption also clears the in-memory session and completes a fresh auth handshake', async () => {
	const key = 'token_public-address_' + host
	const storage = { [key]: JSON.stringify({ access_token: 'stale', refresh_token: 'stale-refresh', expires_in: Date.now() }) }
	const calls = []
	const { handler } = setup({
		localStorage: storage, utcnow: () => new Date(),
		fetch: async url => {
			calls.push(url.split('/').pop())
			const data = url.endsWith('oauth-clients/local') ? { client_id: 'id', client_secret: 'secret' }
				: url.endsWith('/token') ? { access_token: 'fresh', refresh_token: 'fresh-refresh', expires_in: 3600, refresh_token_expires_in: 7200 }
				: { videoChannels: [{ id: 1 }], videoQuotaDaily: 100 }
			return { ok: true, status: 200, text: async () => JSON.stringify(data) }
		},
		axios: Object.assign(async () => { calls.push('blockChainAuth'); return { data: { externalAuthToken: 'auth', username: 'user' } } }, { CancelToken: function () {} })
	})
	assert.equal((await handler.api.user.authIfNeed(true, host)).access_token, 'stale')
	storage[key] = 'broken json'
	assert.equal((await handler.api.user.me()).channelId, 1)
	assert.deepEqual(calls, ['local', 'blockChainAuth', 'token', 'me'])
	assert.equal(JSON.parse(storage[key]).access_token, 'fresh')
	assert.equal((await handler.api.user.authIfNeed(true, host)).access_token, 'fresh')
})

test('a failed fresh auth after token corruption is returned without retries', async () => {
	const key = 'token_public-address_' + host
	const storage = { [key]: 'broken json' }
	let attempts = 0
	const { handler } = setup({ localStorage: storage, fetch: async () => { attempts++; throw new TypeError('Failed to fetch') } })
	await assert.rejects(handler.api.user.me(), failure => failure.details.type === 'Network')
	assert.equal(attempts, 1)
	assert.equal(storage[key], undefined)
})

function uploadModule(handler, me) {
	let essense
	const app = {
		peertubeHandler: { ...handler, api: { user: { me } } },
		localization: { e: key => key },
		settings: { delete() {} }, mobile: { unsleep() {} }
	}
	const context = vm.createContext({
		_, deep, window: {}, module: { exports: {} }, globalpreloader() {},
		nModule: function () {
			this.app = app
			this.map = { id: 'uploadpeertube' }
			this.addEssense = (all, factory, p) => (essense = factory(p))
			this.init = () => {}
			this.nav = { api: { load() {} } }
		}
	})
	vm.runInContext(source('components/uploadpeertube/index.js'), context)
	context.uploadpeertube.run({})
	return essense
}

test('upload page preserves diagnostics before clearing the active host, including synchronous JS failures', async () => {
	for (const synchronous of [false, true]) {
		const { handler } = setup()
		let cleared = false
		handler.active = () => cleared ? '' : host
		handler.clear = () => { cleared = true }
		const failure = new TypeError('Cannot read upload settings')
		const essense = uploadModule(handler, () => {
			if (synchronous) throw failure
			return Promise.reject(failure)
		})
		const data = await new Promise(resolve => essense.getdata(resolve, { settings: { essenseData: {} } }))
		assert.equal(data.hasAccess, false)
		assert.equal(data.e.host, host)
		assert.equal(data.e.name, 'TypeError')
		assert.match(data.e.stack, /Cannot read upload settings/)
		assert.equal(cleared, true)
	}
})

function element() {
	return {
		length: 0, children: {}, props: {}, classes: new Set(), textValue: '',
		find(selector) { return this.children[selector] || (this.children[selector] = element()) },
		prop(key, value) { this.props[key] = value; return this },
		toggleClass(key, value) { if (value) this.classes.add(key); else this.classes.delete(key); return this },
		text(value) { this.textValue = value; return this },
		addClass(key) { this.classes.add(key); return this },
		removeClass(key) { this.classes.delete(key); return this },
		on() { return this }, click() { return this }, tooltipster() { return this },
		change(handler) { this.changeHandler = handler; return this }
	}
}

test('upload page uses a text-only diagnostic view, initially collapsed, and clears stale details on validation', async () => {
	const { handler } = setup()
	const essense = uploadModule(handler, () => Promise.reject(new Error('<img src=x onerror=alert(1)>')))
	await new Promise(resolve => essense.getdata(resolve, { settings: { essenseData: {} } }))
	const container = element()
	essense.init({ el: container, clbk() {} })
	const root = container.find('#uploadpeertube')
	const details = root.find('.video-error-details')
	assert.equal(details.props.open, false)
	assert.equal(details.classes.has('hidden'), false)
	assert.match(details.find('pre').textValue, /<img src=x onerror=alert\(1\)>/)

	details.props.open = true
	await root.find('.upload-video-file').changeHandler({ target: { files: [] } })
	assert.equal(details.props.open, false)
	assert.equal(details.classes.has('hidden'), true)
	assert.equal(details.find('pre').textValue, '')
	assert.equal(root.find('.file-type-error').textValue, 'videoSelectError')
})

test('the upload form distinguishes network, browser and server failures from authorization denials', async () => {
	const scenarios = [
		[Object.assign(new TypeError('Failed to fetch'), { status: 0 }), 'videoErrorInitNetwork'],
		[Object.assign(new Error('Timed out'), { name: 'AbortError' }), 'videoErrorInitNetwork'],
		[{ code: 'host' }, 'videoErrorInitNetwork'],
		[new ReferenceError('Missing browser feature'), 'videoErrorInitBrowser'],
		[Object.assign(new SyntaxError('Bad response'), { status: 200 }), 'videoErrorInitServer'],
		[{ response: { status: 503 } }, 'videoErrorInitServer'],
		[{ code: 'pocketnetAuth', reason: 'Missing fields in response' }, 'videoErrorInitServer'],
		[{ response: { status: 401 } }, ''],
		[{ response: { status: 403 } }, ''],
		[{}, 'videoErrorInitUnknown']
	]
	const render = _.template(source('components/uploadpeertube/templates/index.html'))
	for (const [failure, message] of scenarios) {
		const { handler } = setup()
		const essense = uploadModule(handler, () => Promise.reject(failure))
		const data = await new Promise(resolve => essense.getdata(resolve, { settings: { essenseData: {} } }))
		assert.equal(data.errorMessage, message)
		const html = render({ ...data, module: { map: { id: 'uploadpeertube' } }, e: key => key })
		assert.equal(html.includes('class="videoContainer videoErrorContainer"'), message === '')
		if (message) assert.ok(html.includes(message))
		assert.ok(html.includes('videoErrorShowDetails'))
	}
})
