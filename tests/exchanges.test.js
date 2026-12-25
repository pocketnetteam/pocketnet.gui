const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { createRequire } = require('node:module')
const proxyRequire = createRequire(path.join(__dirname, '../proxy16/package.json'))
const _ = proxyRequire('underscore')
const f = require('../proxy16/functions')

const root = path.resolve(__dirname, '..')
const source = name => fs.readFileSync(path.join(root, name), 'utf8')

function exchangeFixture() {
	const context = { module: { exports: {} }, require: () => f, _ }
	vm.runInNewContext(source('proxy16/exchanges.js'), context)
	const exchanges = new context.module.exports()
	const fixture = {
		exchanges,
		quote: { usd: 0.123597, usd_24h_change: -4.002161814318615 },
		ticker: { symbol: 'pkoin_usdt', last: 0.1118, change: -14.32 },
		ok: true,
		failGecko: false,
		failDigi: false,
		urls: []
	}
	exchanges.transports = {
		axios: { get: async () => {
			if (fixture.failDigi) throw new Error('unavailable')
			return { data: { ticker: fixture.ticker ? [fixture.ticker] : [] } }
		} },
		fetch: async url => {
			fixture.urls.push(url)
			if (fixture.failGecko) throw new Error('unavailable')
			return { ok: fixture.ok, json: async () => ({ pocketcoin: fixture.quote }) }
		}
	}
	fixture.refresh = async () => {
		await exchanges.history.prices()
		return (await exchanges.kit.get.history()).prices
	}
	return fixture
}

const latest = history => history.common[history.common.length - 1].prices

test('common uses the exact CoinGecko quote and daily change, regardless of DigiFinex price', async () => {
	const fixture = exchangeFixture()
	fixture.ticker.last = 0.9
	const history = await fixture.refresh()
	assert.equal(latest(history).USD.data.last, fixture.quote.usd)
	assert.equal(latest(history).USDT.data.last, fixture.quote.usd)
	assert.equal(latest(history).USD.data.change, fixture.quote.usd_24h_change)
	assert.equal(history.coingecko[0].prices.USD.data.price, fixture.quote.usd)
	assert.equal(history.digifinex[0].prices.USD.data.last, 0.9)
	const url = new URL(fixture.urls[0])
	assert.equal(url.pathname, '/api/v3/simple/price')
	assert.equal(url.searchParams.get('ids'), 'pocketcoin')
	assert.equal(url.searchParams.get('include_24hr_change'), 'true')
})

test('unavailable, rate limited and invalid CoinGecko responses fall back to DigiFinex', async () => {
	const cases = [
		{ failGecko: true }, { ok: false }, { quote: null }, { quote: {} },
		...[0, -1, null, '', '0.12', true, NaN, Infinity].map(usd => ({ quote: { usd } }))
	]
	for (const options of cases) {
		const fixture = Object.assign(exchangeFixture(), options)
		const prices = latest(await fixture.refresh())
		assert.equal(prices.USD.data.last, 0.1118)
		assert.equal(prices.USD.data.change, -14.32)
	}
})

test('failed refreshes do not republish stale quotes, and CoinGecko recovers automatically', async () => {
	const fixture = exchangeFixture()
	await fixture.refresh()
	fixture.failGecko = true
	fixture.ticker = { symbol: 'pkoin_usdt', last: 0.109876, change: -3 }
	assert.equal(latest(await fixture.refresh()).USD.data.last, 0.109876)
	fixture.failDigi = true
	assert.equal(Object.keys(latest(await fixture.refresh())).length, 0)
	fixture.failGecko = false
	fixture.quote.usd = 0.125678
	assert.equal(latest(await fixture.refresh()).USD.data.last, 0.125678)
})

test('missing daily changes remain unknown, while a zero daily change is preserved', async () => {
	for (const value of [undefined, null, NaN, Infinity, '']) {
		const fixture = exchangeFixture()
		fixture.quote.usd_24h_change = value
		assert.equal(latest(await fixture.refresh()).USD.data.change, undefined)
	}
	const fixture = exchangeFixture()
	fixture.quote.usd_24h_change = 0
	assert.equal(latest(await fixture.refresh()).USD.data.change, 0)
})

test('invalid fallback quotes produce an empty common price instead of zero or NaN', async () => {
	for (const last of [0, -1, NaN, Infinity]) {
		const fixture = exchangeFixture()
		fixture.failGecko = true
		fixture.ticker.last = last
		assert.equal(Object.keys(latest(await fixture.refresh())).length, 0)
	}
	const fixture = exchangeFixture()
	fixture.failGecko = true
	fixture.ticker = null
	assert.equal(Object.keys(latest(await fixture.refresh())).length, 0)
})

test('price conversion keeps full precision and does not share mutable quote data', async () => {
	const input = { PKOIN_USDT: { last: 0.123597123, change: 2 } }
	const slice = await f.getPkoinPrice(input, 'last')
	assert.equal(slice.prices.USD.data.last, input.PKOIN_USDT.last)
	slice.prices.USDT.data.last = 10
	assert.equal(input.PKOIN_USDT.last, 0.123597123)
	assert.equal(slice.prices.USD.data.last, 0.123597123)
})

async function stakingView(prices, fail) {
	const views = [], series = []
	const element = {
		find() { return this }, on() {}, inputmask() {}, blur() {},
		text() { return '0' }, animateNumber() {}, empty() {}, html() {}
	}
	const appModule = {
		map: { id: 'staking' }, iclbks: {},
		addEssense(essenses, factory, options) { return factory(options) },
		init(essense) { essense.init({ el: element, clbk() {} }) },
		shell(options, callback) {
			views.push(options.data)
			if (callback) callback({ el: element })
		},
		app: {
			api: { fetch: async () => {
				if (fail) throw new Error('unavailable')
				return { prices }
			} },
			platform: {
				mp: { dollars: value => value.toFixed(2), acoin: String },
				sdk: { node: { get: { info: callback => callback(null) } } },
				objects: { graph: function() {
					this.render = () => series.push(this.series[0].data)
				} }
			}
		}
	}
	const context = {
		module: { exports: {} }, nModule: function() { return appModule },
		_: _, deep: f.deep, html: {}, $: () => element, fromutc: value => value,
		ParametersLive() {}, parameters: {}, rand: () => 400,
		localStorage: { getItem() { return null } }
	}
	vm.runInNewContext(source('components/staking/index.js'), context)
	context.module.exports.run({})
	await new Promise(setImmediate)
	assert.equal(views.length, 1)
	const html = _.template(source('components/staking/templates/lastprice.html'))(views[0])
	return { data: views[0], html, series }
}

const slice = (price, change) => ({
	date: new Date().toISOString(),
	prices: { USD: { currency: 'USD', data: { last: price, change } } }
})

test('staking displays the provider daily percentage, including zero, without needing history', async () => {
	for (const change of [-4.002161814318615, 0, 2.5]) {
		const view = await stakingView({ common: [slice(0.123597, change)] })
		assert.equal(view.data.price, '0.12')
		assert.equal(view.data.change.percent, change / 100)
		assert.ok(view.html.includes(change.toFixed(2) + '%'))
	}
})

test('staking remains compatible with older proxies and calculates changes against the previous price', async () => {
	const view = await stakingView({ common: [slice(0.13), slice(0.11)] })
	assert.ok(Math.abs(view.data.change.percent - (0.11 - 0.13) / 0.13) < 1e-12)
	assert.ok(view.html.includes('-15.38%'))
})

test('staking renders an empty state for unavailable quotes and skips empty chart samples', async () => {
	for (const prices of [undefined, {}, { common: [] }, { common: [{ prices: {} }] }]) {
		const view = await stakingView(prices)
		assert.equal(view.data.price, '')
		assert.equal(view.data.change.value, undefined)
		assert.ok(view.html.includes('&mdash;'))
		assert.ok(!view.html.includes('NaN'))
		assert.equal(view.series[0].length, 0)
	}
	const failed = await stakingView(null, true)
	assert.equal(failed.data.price, '')
	const gap = await stakingView({ common: [slice(0.12), { prices: {} }, slice(0.13)] })
	assert.equal(gap.series[0].length, 2)
})
