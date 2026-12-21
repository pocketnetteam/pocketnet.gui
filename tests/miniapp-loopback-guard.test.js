const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const guard = require('../js/lib/apps/loopback-guard.js')

const root = path.resolve(__dirname, '..')

function frame(opts) {
	opts = opts || {}
	return {
		url: opts.url || '',
		origin: opts.origin || '',
		parent: opts.parent || null,
		isDestroyed: function () { return false }
	}
}

test('loopback hostnames and URLs are recognized', () => {
	assert.equal(guard.isLoopbackHostname('localhost'), true)
	assert.equal(guard.isLoopbackHostname('LOCALHOST.'), true)
	assert.equal(guard.isLoopbackHostname('app.localhost'), true)
	assert.equal(guard.isLoopbackHostname('127.0.0.1'), true)
	assert.equal(guard.isLoopbackHostname('127.1.2.3'), true)
	assert.equal(guard.isLoopbackHostname('::1'), true)
	assert.equal(guard.isLoopbackHostname('[::1]'), true)
	assert.equal(guard.isLoopbackHostname('0.0.0.0'), true)
	assert.equal(guard.isLoopbackUrl('https://localhost:8899/rpc'), true)
	assert.equal(guard.isLoopbackUrl('http://127.0.0.1:8181/'), true)
	assert.equal(guard.isLoopbackUrl('https://[::1]/'), true)
	assert.equal(guard.isLoopbackUrl('https://bastyon.com/'), false)
	assert.equal(guard.isLoopbackUrl('https://example.com/localhost'), false)
})

test('public miniapp iframe cannot request user localhost', () => {
	const miniapp = frame({
		url: 'https://demo.example/app',
		origin: 'https://demo.example',
		parent: frame({ url: 'file:///C:/app/index_el.html', origin: 'file://' })
	})

	assert.equal(guard.shouldBlockMiniappLoopbackRequest({
		url: 'https://localhost:8899/rpc/getnodeinfo',
		resourceType: 'xhr',
		frame: miniapp
	}), true)

	assert.equal(guard.shouldBlockMiniappLoopbackRequest({
		url: 'http://127.0.0.1:9250/',
		resourceType: 'xhr',
		frame: miniapp
	}), true)

	assert.equal(guard.shouldBlockMiniappLoopbackRequest({
		url: 'wss://localhost:8099/',
		resourceType: 'webSocket',
		frame: miniapp
	}), true)
})

test('public miniapp iframe can still load public URLs used with Tor', () => {
	const miniapp = frame({
		url: 'https://demo.example/app',
		origin: 'https://demo.example',
		parent: frame({ url: 'file:///C:/app/index_el.html', origin: 'file://' })
	})

	assert.equal(guard.shouldBlockMiniappLoopbackRequest({
		url: 'https://demo.example/app.js',
		resourceType: 'script',
		frame: miniapp
	}), false)

	assert.equal(guard.shouldBlockMiniappLoopbackRequest({
		url: 'https://1.pocketnet.app:8899/rpc/getnodeinfo',
		resourceType: 'xhr',
		frame: miniapp
	}), false)
})

test('host and Tor localhost traffic stay allowed', () => {
	const host = frame({
		url: 'file:///C:/app/index_el.html',
		origin: 'file://'
	})

	assert.equal(guard.shouldBlockMiniappLoopbackRequest({
		url: 'http://localhost:8181/https%3A%2F%2Fexample.com',
		resourceType: 'xhr',
		frame: host
	}), false)

	assert.equal(guard.shouldBlockMiniappLoopbackRequest({
		url: 'https://localhost:8899/info',
		resourceType: 'xhr',
		frame: host
	}), false)

	assert.equal(guard.shouldBlockMiniappLoopbackRequest({
		url: 'https://localhost:8080/',
		resourceType: 'subFrame',
		frame: host
	}), false)
})

test('dev miniapp on localhost may talk to its own loopback origin', () => {
	const dev = frame({
		url: 'https://localhost:8080/',
		origin: 'https://localhost:8080',
		parent: frame({ url: 'file:///C:/app/index_el.html', origin: 'file://' })
	})

	assert.equal(guard.shouldBlockMiniappLoopbackRequest({
		url: 'https://localhost:8080/api',
		resourceType: 'xhr',
		frame: dev
	}), false)
})

test('nested public iframe cannot open localhost', () => {
	const nested = frame({
		url: 'https://localhost:8899/',
		origin: 'https://localhost:8899',
		parent: frame({
			url: 'https://demo.example/app',
			origin: 'https://demo.example',
			parent: frame({ url: 'file:///C:/app/index_el.html', origin: 'file://' })
		})
	})

	assert.equal(guard.shouldBlockMiniappLoopbackRequest({
		url: 'https://localhost:8899/',
		resourceType: 'subFrame',
		frame: nested
	}), true)
})

test('Electron main process wires the guard without changing Tor proxy rules', () => {
	const mainSrc = fs.readFileSync(path.join(root, 'tpls/main.js.tpl'), 'utf8')
	const runtimeSrc = fs.readFileSync(path.join(root, 'main.js'), 'utf8')

	;[mainSrc, runtimeSrc].forEach((src) => {
		assert.ok(src.indexOf("require('./js/lib/apps/loopback-guard.js')") !== -1)
		assert.ok(src.indexOf('shouldBlockMiniappLoopbackRequest') !== -1)
		assert.ok(src.indexOf("proxyBypassRules: 'localhost'") !== -1)
		assert.ok(src.indexOf("proxyRules: 'socks5://127.0.0.1:9250'") !== -1)
	})
})

test('host-mediated miniapp fetch paths reject public loopback URLs', () => {
	const appsSrc = fs.readFileSync(path.join(root, 'js/lib/apps/index.js'), 'utf8')
	assert.ok(appsSrc.indexOf('miniappMayFetchUrl') !== -1)
	assert.ok(appsSrc.indexOf('authFetch:loopback') !== -1)
	assert.ok(appsSrc.indexOf('findApplicationByOrigin(event.origin)') !== -1)
})
