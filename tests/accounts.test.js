const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const source = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8')
const sdk = source('js/satolist.js')
const poolSource = sdk.slice(sdk.indexOf('        pool: {'), sdk.indexOf('        system16: {'))

function setup() {
    const localStorage = {}
    const user = {
        address: { value: 'first' },
        private: { value: 'one' },
        isState: cb => cb(true),
        keysPairFromPrivate: key => key && ({ publicKey: key, privateKey: 'two' })
    }
    const self = {
        app: { user },
        sdk: { address: { pnet: () => ({ address: user.address.value }), pnetsimple: address => ({ address }) } },
        cryptography: { api: { aeswc: {
            encryption: (value, key, options, cb) => cb('wrapped-' + value),
            decryption: (value, key, options, cb) => cb(value.slice(8))
        } } }
    }
    const context = {
        self, localStorage, window: {}, setTimeout, clearTimeout,
        _: {
            clone: obj => ({ ...obj }),
            indexOf: (a, v) => a.indexOf(v),
            each: (obj, cb) => Object.keys(obj).forEach(key => cb(obj[key], key))
        },
        lazyEach({ array, action, all }) {
            let i = 0
            function next() {
                if (i === array.length) return all.success()
                action({ item: array[i], success: next }, i++)
            }
            next()
        }
    }
    const pool = self.sdk.pool = vm.runInNewContext('({' + poolSource + '}).pool', context)
    pool.current = {
        packs: { a: { addresses: ['first'], keys: ['wrapped-one'], aes: ['wrapped-group'] } },
        map: { first: 'a' }
    }
    const add = key => new Promise(resolve => pool.addAccount('a', key, (address, error) => resolve(error || address)))
    return { pool, add, localStorage, user, context }
}

test('adding an account persists both addresses and either account can reopen the pack', async () => {
    const { pool, add, localStorage, user } = setup()
    assert.equal(await add('second'), 'second')
    pool.current = null
    const [pack, id] = pool.getPack('second')
    assert.equal(id, 'a')
    assert.deepEqual([...pack.addresses], ['first', 'second'])
    assert.deepEqual([...pack.keys], ['wrapped-one', 'wrapped-two'])
    assert.equal(pack.private, undefined)
    user.address.value = 'second'
    user.private.value = 'two'
    const expanded = await new Promise(resolve => pool.expand(pack, resolve))
    assert.deepEqual([...expanded.private], ['one', 'two'])
    assert.equal(JSON.parse(localStorage.pool).map.first, 'a')
})

test('failed save preserves the current pack and the standalone account being imported', async () => {
    const { pool, add, localStorage } = setup()
    pool.current.packs.b = { addresses: ['second'], keys: ['wrapped-two'], aes: ['wrapped-other'] }
    pool.current.map.second = 'b'
    const before = JSON.stringify(pool.current)
    Object.defineProperty(localStorage, 'pool', { configurable: true, set() { throw Error('quota') } })
    assert.equal(await add('second'), 'accountSaveFailed')
    assert.equal(JSON.stringify(pool.current), before)
    delete localStorage.pool
    assert.equal(await add('second'), 'second')
    assert.equal(pool.current.packs.b, undefined)
})

test('invalid keys, duplicates and account limits do not trigger a write', async () => {
    const { pool, add, localStorage, context } = setup()
    assert.equal(await add(''), 'accfailedkeypair')
    assert.equal(await add('first'), 'acchasinthispack')
    pool.current.packs.a.addresses.length = 5
    assert.equal(await add('second'), 'max5acc')
    context.window.testpocketnet = true
    pool.current.packs.a.addresses.length = 20
    assert.equal(await add('second'), 'max5acc')
    assert.equal(localStorage.pool, undefined)
})

test('changing the active user before export completes cancels the write', async () => {
    const { pool, add, localStorage, user } = setup()
    const original = pool.export
    pool.export = (pack, cb) => {
        user.address.value = 'other'
        original(pack, cb)
    }
    assert.equal(await add('second'), 'errorreload')
    assert.equal(localStorage.pool, undefined)
})

test('registration keeps the active account address without generating a second key', () => {
    const registration = source('components/registration/index.js')
    const generate = registration.slice(registration.indexOf('generate : function(clbk)'), registration.indexOf('waitgeneration : function'))
    const k = { mainAddress: 'second', mk: 'two' }
    const actions = vm.runInNewContext('({' + generate + '})', { k })
    let called = false
    actions.generate(() => { called = true })
    assert.equal(called, true)
    assert.equal(k.mainAddress, 'second')
})

test('only creation switches the user and opens registration after persistence', () => {
    for (const created of [false, true]) {
        const { pool, user, localStorage, context } = setup()
        let open, submit, route
        const element = {
            find: () => element,
            on(event, handler) { open = handler }
        }
        pool.info = (pack, cb) => cb()
        user.signout = cb => {
            assert.equal(JSON.parse(localStorage.pool).map.second, 'a')
            cb()
        }
        user.signin = (key, cb) => {
            assert.equal(key, 'two')
            user.address.value = 'second'
            cb(true)
        }
        user.validate = () => false
        const app = {
            user, platform: { sdk: { pool } },
            nav: { api: { load: p => { submit = p.essenseData.success } } },
            reload: options => { route = options.href }
        }
        function nModule() {
            this.app = app
            this.user = user
            this.map = { id: 'accounts' }
            this.addEssense = (all, factory, p) => factory(p)
            this.init = (instance, p) => instance.getdata(() => instance.init(p), p)
            this.shell = this.closeContainer = () => {}
        }
        const module = {}
        vm.runInNewContext(source('components/accounts/index.js'), {
            ...context, module, nModule, deep: (obj, path) => path.split('.').reduce((v, k) => v && v[k], obj),
            globalpreloader() {}, makeid: () => 'id', isMobile: () => false
        })
        module.exports.run({ el: element, clbk() {} })
        open()
        submit('second', created, error => {
            assert.equal(error, undefined)
            return true
        })
        assert.equal(user.address.value, created ? 'second' : 'first')
        assert.equal(route, created ? 'registration' : undefined)
    }
})
