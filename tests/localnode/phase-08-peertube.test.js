// Phase 8 — LocalNodePeertube list markers + videos/best/roys
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '../..')
const LocalNodeConstants = require(path.join(
	root,
	'js/lib/client/localnode/constants.js'
))
const LocalNodePeertube = require(path.join(
	root,
	'js/lib/client/localnode/peertube.js'
))
const LocalNodeProxy = require(path.join(
	root,
	'js/lib/client/localnode/index.js'
))

const sampleList = {
	archive: {
		ar01: { host: 'archive.example', upload: false },
	},
	swarms: {
		s01: {
			archived: ['ar01'],
			list: [
				{
					host: 'a1.example',
					upload: true,
					special: false,
					online: true,
				},
				{
					host: 'a2.example',
					upload: true,
					special: false,
					online: false,
				},
			],
		},
		s02: {
			archived: false,
			list: [
				{
					host: 'up.example',
					upload: true,
					special: false,
					online: true,
					ip: '1.2.3.4',
				},
			],
		},
		s03: {
			archived: false,
			list: [
				{
					host: 'special.example',
					upload: true,
					special: true,
					online: true,
				},
			],
		},
		s04: {
			testnet: true,
			list: [
				{
					host: 'test.example',
					upload: true,
					special: false,
					online: true,
				},
			],
		},
		s05: {
			archived: false,
			list: [
				{
					host: 'noup.example',
					upload: false,
					special: false,
					online: true,
				},
			],
		},
	},
}

test('constants expose peertube probe/video TTL keys', () => {
	assert.ok(LocalNodeConstants.PEERTUBE_PROBE_TIMEOUT_MS > 0)
	assert.ok(LocalNodeConstants.PEERTUBE_PROBE_TTL_MS > 0)
	assert.ok(LocalNodeConstants.PEERTUBE_VIDEO_CACHE_TTL_MS > 0)
	assert.match(
		LocalNodeConstants.PEERTUBE_LIST_FULL_STORAGE_KEY,
		/peertubeListJson/
	)
})

test('toLegacySwarms maps markers and skips testnet on mainnet', () => {
	const swarms = LocalNodePeertube.toLegacySwarms(sampleList, 'mainnet')
	assert.ok(swarms.length >= 3)

	const flat = swarms.reduce(function (acc, hosts) {
		return acc.concat(hosts.map((h) => h.host))
	}, [])

	assert.ok(flat.indexOf('test.example') === -1)
	assert.ok(flat.indexOf('archive.example') !== -1)

	const a2 = swarms
		.map(function (hosts) {
			return hosts.find((h) => h.host === 'a2.example')
		})
		.filter(Boolean)[0]
	assert.equal(a2.offline, true)
	assert.equal(a2.cantuploading, false)

	const noup = swarms
		.map(function (hosts) {
			return hosts.find((h) => h.host === 'noup.example')
		})
		.filter(Boolean)[0]
	assert.equal(noup.cantuploading, true)
})

test('roys upload hides offline-only/special/!upload swarms', async () => {
	const pt = new LocalNodePeertube({
		listFetch: function () {
			return Promise.resolve(sampleList)
		},
		httpGet: function () {
			return Promise.reject({ message: 'noprobe' })
		},
	})

	const roys = await pt.roys({ type: 'upload', special: false })
	const hosts = Object.values(roys)

	assert.ok(hosts.indexOf('up.example') !== -1)
	assert.ok(hosts.indexOf('special.example') === -1)
	assert.ok(hosts.indexOf('noup.example') === -1)
	// archived swarm has archive host with cantuploading → canupload false
	assert.ok(hosts.indexOf('a1.example') === -1)

	const specialRoys = await pt.roys({ type: 'upload', special: true })
	assert.ok(Object.values(specialRoys).indexOf('special.example') !== -1)
})

test('missing PeerTube catalog backs off after a network error and recovers', async () => {
	let now = 0
	let calls = 0
	const pt = new LocalNodePeertube({
		now: () => now,
		listFetch: async () => {
			if (++calls === 1) throw new Error('offline')
			return sampleList
		},
	})
	for (let i = 0; i < 10; i++) await pt.ensureList()
	assert.equal(calls, 1)
	now += 15000
	assert.ok((await pt.ensureList()).length)
	assert.equal(calls, 2)
})

test('best fail-open to first eligible when probe fails', async () => {
	const pt = new LocalNodePeertube({
		listFetch: function () {
			return Promise.resolve(sampleList)
		},
		httpGet: function () {
			return Promise.reject({ message: 'down' })
		},
	})

	const best = await pt.best({ roy: 'up.example', type: 'upload' })
	assert.equal(best.host, 'up.example')
})

test('same video and host probe share work, old video IDs are evicted', async () => {
	let calls = 0
	const pt = new LocalNodePeertube({
		listFetch: async () => sampleList,
		httpGet: async (host, path) => {
			calls++
			return { uuid: path.split('/').pop(), previewPath: '/video.jpg' }
		},
	})
	const video = i => pt.video({ url: 'peertube://up.example/v' + i })
	await Promise.all(Array.from({ length: 10 }, () => pt.best({ roy: 'up.example' })))
	await Promise.all(Array.from({ length: 10 }, () => video(0)))
	assert.equal(calls, 2)
	for (let i = 1; i <= 200; i++) await video(i)
	assert.equal(calls, 202)
	await video(200)
	assert.equal(calls, 202)
	await video(0)
	assert.equal(calls, 203)
	pt.destroy()
})

test('best probe picks reachable candidate', async () => {
	const calls = []
	const pt = new LocalNodePeertube({
		listFetch: function () {
			return Promise.resolve({
				swarms: {
					s: {
						list: [
							{ host: 'bad.example', upload: true, online: true },
							{ host: 'good.example', upload: true, online: true },
						],
					},
				},
				archive: {},
			})
		},
		httpGet: function (host) {
			calls.push(host)
			if (host === 'good.example') return Promise.resolve({ total: 0 })
			return Promise.reject({ message: 'down' })
		},
	})

	const best = await pt.best({ roy: 'bad.example', type: 'upload' })
	assert.equal(best.host, 'good.example')
	assert.ok(calls.indexOf('bad.example') !== -1)
	assert.ok(calls.indexOf('good.example') !== -1)
})

test('archived video prefers online archive hosts over offline originals', async () => {
	const calls = []
	const pt = new LocalNodePeertube({
		listFetch: function () {
			return Promise.resolve({
				archive: {
					ar01: { host: 'archive.example', upload: false },
					ar02: { host: 'archive2.example', upload: false },
				},
				swarms: {
					s: {
						archived: ['ar01'],
						list: [
							{
								host: 'dead.example',
								upload: false,
								online: false,
							},
						],
					},
				},
			})
		},
		httpGet: function (host, path) {
			if (path.indexOf('/api/v1/videos/') === 0) {
				calls.push(host)
				if (host === 'archive.example') {
					return Promise.resolve({
						uuid: 'vid-arch',
						previewPath: '/p.jpg',
						thumbnailPath: '/t.jpg',
						views: 1,
						duration: 5,
						aspectRatio: 1.77,
					})
				}
				return Promise.reject({ status: 500 })
			}
			return Promise.resolve({})
		},
	})

	const body = await pt.video({
		url: 'peertube://dead.example/vid-arch',
	})
	assert.equal(body.from, 'archive.example')
	assert.ok(calls.indexOf('archive.example') !== -1)
	// Offline original must not be tried before online archive mirrors.
	assert.ok(calls.indexOf('dead.example') === -1 || calls.indexOf('dead.example') > calls.indexOf('archive.example'))
	assert.ok(calls.indexOf('archive2.example') === -1 || calls.indexOf('archive.example') < calls.indexOf('archive2.example') || body.from === 'archive.example')
})

test('archived video prefers archiveDouble and sets from on working mirror', async () => {
	const calls = []
	const pt = new LocalNodePeertube({
		listFetch: function () {
			return Promise.resolve({
				archive: {
					ar01: { host: 'archive.example', upload: false },
					ar02: {
						host: 'double.example',
						upload: false,
						archiveDouble: true,
					},
				},
				swarms: {
					s: {
						archived: ['ar01'],
						list: [
							{
								host: 'dead.example',
								upload: false,
								online: false,
							},
						],
					},
				},
			})
		},
		httpGet: function (host, path) {
			if (path.indexOf('/api/v1/videos/') === 0) {
				calls.push(host)
				if (host === 'archive.example') {
					return Promise.reject({ status: 504 })
				}
				if (host === 'double.example') {
					return Promise.resolve({
						data: {
							uuid: 'vid-double',
							previewPath: '/p.jpg',
							thumbnailPath: '/t.jpg',
							views: 2,
							duration: 8,
							aspectRatio: '1.77',
						},
					})
				}
				return Promise.reject({ status: 500 })
			}
			return Promise.resolve({})
		},
	})

	const body = await pt.video({
		url: 'peertube://dead.example/vid-double',
	})
	assert.equal(body.from, 'double.example')
	assert.equal(body.uuid, 'vid-double')
	assert.equal(body.aspectRatio, 1.77)
	assert.equal(calls[0], 'double.example')
	assert.ok(calls.indexOf('dead.example') === -1 || calls.indexOf('dead.example') > calls.indexOf('double.example'))
})

test('videos failover sets from on second host', async () => {
	const pt = new LocalNodePeertube({
		listFetch: function () {
			return Promise.resolve({
				swarms: {
					s: {
						list: [
							{ host: 'dead.example', upload: true, online: true },
							{ host: 'alive.example', upload: true, online: true },
						],
					},
				},
				archive: {},
			})
		},
		httpGet: function (host, path) {
			if (path.indexOf('/api/v1/videos/') === 0) {
				if (host === 'dead.example') {
					return Promise.reject({ status: 500 })
				}
				return Promise.resolve({
					uuid: 'vid-1',
					previewPath: '/lazy.jpg',
					thumbnailPath: '/thumb.jpg',
					views: 3,
					duration: 10,
					aspectRatio: 1.77,
				})
			}
			return Promise.resolve({})
		},
	})

	const url = 'peertube://dead.example/vid-1'
	const result = await pt.videos({ urls: [url] })
	assert.ok(result[url])
	assert.equal(result[url].from, 'alive.example')
	assert.equal(result[url].uuid, 'vid-1')
})

test('getHosts / getHostIp / allservers from markers', async () => {
	const pt = new LocalNodePeertube({
		listFetch: function () {
			return Promise.resolve(sampleList)
		},
	})

	const hosts = await pt.getHosts()
	assert.ok(Array.isArray(hosts))
	assert.ok(hosts.some((roy) => roy['up.example'] && roy['up.example'].ip === '1.2.3.4'))

	const ip = await pt.getHostIp({ host: 'up.example' })
	assert.equal(ip, '1.2.3.4')

	await assert.rejects(() => pt.getHostIp({ host: 'a1.example' }), /Host not found/)

	const all = await pt.allservers()
	const flat = Object.values(all).reduce(function (acc, arr) {
		return acc.concat(arr)
	}, [])
	assert.ok(flat.indexOf('up.example') !== -1)
})

test('info() peertube instances match system16 table shape', async () => {
	const mem = {}
	const proxy = new LocalNodeProxy(null, {
		createStore: false,
		storage: {
			getItem: function (k) {
				return mem[k] || null
			},
			setItem: function (k, v) {
				mem[k] = v
			},
		},
		peertubeFetch: function () {
			return Promise.resolve(sampleList)
		},
		peertubeHttpGet: function () {
			return Promise.reject({ message: 'noprobe' })
		},
	})

	const r = await proxy.info()
	const instances = (r.info.peertube && r.info.peertube.instances) || {}

	assert.ok(instances['up.example'])
	assert.equal(instances['up.example'].host, 'up.example')
	assert.equal(instances['up.example'].key, 'up.example')
	assert.equal(instances['up.example'].canuse, true)
	assert.ok(instances['up.example'].stats)
	assert.ok(instances['up.example'].stats.events)
	assert.ok(instances['up.example'].stats.slice)

	assert.ok(instances['a2.example'])
	assert.equal(instances['a2.example'].canuse, false)
	assert.ok(!instances['test.example'])
})

test('LocalNodeProxy.fetch routes peertube/*', async () => {
	const mem = {}
	const proxy = new LocalNodeProxy(null, {
		createStore: false,
		storage: {
			getItem: function (k) {
				return mem[k] || null
			},
			setItem: function (k, v) {
				mem[k] = v
			},
		},
		peertubeFetch: function () {
			return Promise.resolve(sampleList)
		},
		peertubeHttpGet: function (host) {
			if (host === 'up.example') return Promise.resolve({ total: 0 })
			return Promise.reject({ message: 'down' })
		},
	})

	const roys = await proxy.fetch('peertube/roys', { type: 'upload' })
	assert.ok(Object.values(roys).indexOf('up.example') !== -1)

	const best = await proxy.fetch('peertube/best', {
		roy: 'up.example',
		type: 'upload',
	})
	assert.equal(best.host, 'up.example')

	const list = await proxy.fetch('peertubeserversList')
	assert.ok(list.archivedPeertubeServers.indexOf('archive.example') !== -1)
	assert.ok(list.archivedPeertubeServers.indexOf('a1.example') !== -1)

	const ip = await proxy.fetch('peertube/getHostIp?host=up.example')
	assert.equal(ip, '1.2.3.4')
})

test('peertube355-shaped swarm: extract + video from archive host', async () => {
	// Mirrors live list.json s61 (peertube355 → archive.ar01).
	const list355 = {
		archive: {
			ar01: {
				host: 'peertube.archive.pocketnet.app',
				upload: false,
			},
		},
		swarms: {
			s61: {
				archived: ['ar01'],
				list: [
					{
						host: 'peertube355.pocketnet.app',
						ip: '185.148.146.11',
						upload: false,
						special: true,
						online: false,
					},
				],
			},
		},
	}

	const hosts = LocalNodePeertube.extractArchivedHosts(list355)
	assert.ok(hosts.indexOf('peertube355.pocketnet.app') !== -1)
	assert.ok(hosts.indexOf('peertube.archive.pocketnet.app') !== -1)

	const calls = []
	const pt = new LocalNodePeertube({
		listFetch: function () {
			return Promise.resolve(list355)
		},
		httpGet: function (host, path) {
			if (path.indexOf('/api/v1/videos/') === 0) {
				calls.push(host)
				if (host === 'peertube.archive.pocketnet.app') {
					return Promise.resolve({
						uuid: 'vid-355',
						previewPath: '/lazy-static/previews/x.jpg',
						thumbnailPath: '/lazy-static/thumbnails/x.jpg',
						views: 1,
						duration: 10,
						aspectRatio: 1.77,
					})
				}
				return Promise.reject({ status: 500 })
			}
			return Promise.resolve({})
		},
	})

	const body = await pt.video({
		url: 'peertube://peertube355.pocketnet.app/vid-355',
	})
	assert.equal(body.from, 'peertube.archive.pocketnet.app')
	assert.ok(calls.indexOf('peertube.archive.pocketnet.app') !== -1)
	assert.ok(
		calls.indexOf('peertube355.pocketnet.app') === -1 ||
			calls.indexOf('peertube355.pocketnet.app') >
				calls.indexOf('peertube.archive.pocketnet.app')
	)
})

test('_map.js registers peertube.js before index.js', () => {
	const mapSrc = fs.readFileSync(path.join(root, 'js/_map.js'), 'utf8')
	const peertubeAt = mapSrc.indexOf('localnode/peertube.js')
	const indexAt = mapSrc.indexOf('localnode/index.js')
	assert.ok(peertubeAt !== -1)
	assert.ok(indexAt !== -1)
	assert.ok(peertubeAt < indexAt)
})

test('api.js mentions peertube/* in localnodes fetch comment', () => {
	const apiSrc = fs.readFileSync(
		path.join(root, 'js/lib/client/api.js'),
		'utf8'
	)
	assert.match(apiSrc, /peertubeserversList\s*\/\s*peertube\/\*/)
	// Empty [] must not stick forever in peertubeserversListRecieved.
	assert.match(apiSrc, /Array\.isArray\(s\)\s*&&\s*s\.length/)
})
