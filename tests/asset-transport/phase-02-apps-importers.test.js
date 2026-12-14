// Phase 2: apps install importers use AssetTransport (docs/tor-asset-transport)
// Source wiring + mocked fetch URL / responseType for text + arraybuffer paths.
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

test('importFile and importFileAsBase64 use AssetTransport (not simpleRequest/fetchLocalAppCopy)', () => {
	const src = fs.readFileSync(appsPath, 'utf8')
	const importFileBody = extractFunction(src, 'importFile')
	const importFileAsBase64Body = extractFunction(src, 'importFileAsBase64')

	assert.ok(importFileBody.indexOf('AssetTransport.fetch') !== -1)
	assert.ok(importFileBody.indexOf("responseType: 'text'") !== -1)
	assert.ok(importFileBody.indexOf('simpleRequest') === -1)

	assert.ok(importFileAsBase64Body.indexOf('AssetTransport.fetch') !== -1)
	assert.ok(importFileAsBase64Body.indexOf("responseType: 'arraybuffer'") !== -1)
	assert.ok(importFileAsBase64Body.indexOf('fetchLocalAppCopy') === -1)
	assert.ok(importFileAsBase64Body.indexOf('getBase64') !== -1)
})

test('mocked AssetTransport: text path returns body; arraybuffer path builds Blob for getBase64', async () => {
	const calls = []
	const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer

	global.AssetTransport = {
		fetch: async function (opts) {
			calls.push(opts)
			if (opts.responseType === 'text') {
				return { status: 200, headers: {}, data: '{"id":"demo.app"}' }
			}
			if (opts.responseType === 'arraybuffer') {
				return { status: 200, headers: { 'content-type': 'image/png' }, data: pngBytes }
			}
			throw new Error('unexpected responseType')
		}
	}

	global.getBase64 = async function (blob) {
		assert.ok(blob instanceof Blob)
		assert.equal(blob.type, 'image/png')
		return 'data:image/png;base64,MOCK'
	}

	// Mirror Phase 2 importers (same call shape as apps/index.js)
	const importFile = function (application, pathName) {
		return AssetTransport.fetch({
			url: application.path + '/' + pathName,
			method: 'GET',
			responseType: 'text'
		}).then(function (res) {
			return res.data
		})
	}

	const importFileAsBase64 = function (application, pathName) {
		return AssetTransport.fetch({
			url: application.path + '/' + pathName,
			method: 'GET',
			responseType: 'arraybuffer'
		}).then(function (res) {
			var type = pathName === 'b_icon.png' ? 'image/png' : 'application/octet-stream'
			return getBase64(new Blob([res.data], { type: type }))
		})
	}

	const application = { path: 'https://apps.example' }

	const manifestText = await importFile(application, 'b_manifest.json')
	assert.equal(manifestText, '{"id":"demo.app"}')

	const html = await importFile(application, 'output.html')
	assert.equal(html, '{"id":"demo.app"}')

	const icon = await importFileAsBase64(application, 'b_icon.png')
	assert.equal(icon, 'data:image/png;base64,MOCK')

	assert.equal(calls.length, 3)
	assert.equal(calls[0].url, 'https://apps.example/b_manifest.json')
	assert.equal(calls[0].responseType, 'text')
	assert.equal(calls[1].url, 'https://apps.example/output.html')
	assert.equal(calls[1].responseType, 'text')
	assert.equal(calls[2].url, 'https://apps.example/b_icon.png')
	assert.equal(calls[2].responseType, 'arraybuffer')

	delete global.AssetTransport
	delete global.getBase64
})
