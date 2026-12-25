// Run with npx electron tests/asset-transport/electron-sdk.js
// Hidden Chromium iframe, actual packaged SDK, no server or account required.
const { app, BrowserWindow } = require('electron')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const sdk = require('../../js/lib/apps/sdk-serve.js')
const guard = require('../../js/lib/apps/loopback-guard.js')

const profile = path.join(app.getPath('temp'), 'bastyon-electron-sdk-test')
fs.mkdirSync(profile, { recursive: true })
app.setPath('userData', profile)
app.setPath('sessionData', profile)

const child = `
	<script src="https://bastyon.com/js/lib/apps/sdk.js?v=1" onload="window.first = typeof BastyonSdk"></script>
	<script>
		window.next = typeof BastyonSdk
		const script = document.createElement('script')
		script.src = 'https://pocketnet.app/js/lib/apps/sdk.js'
		script.onload = async function () {
			window.dynamic = typeof BastyonSdk
			const instance = new BastyonSdk()
			const application = await instance.init()
			instance.emit('loaded', application.id)
		}
		document.head.appendChild(script)
	</script>`
const page = `
	<script>
		window.loaded = new Promise(resolve => {
			window.addEventListener('message', event => {
				if (event.source !== document.querySelector('iframe').contentWindow) return
				const msg = event.data
				if (msg.action === 'appinfo') {
					const data = { theme: { rootid: 'light' }, application: { id: 'demo.app' } }
					event.source.postMessage({ response: msg.id, data }, '*')
				}
				if (msg.event === 'loaded') resolve(msg.data)
			})
		})
	</script>
	<iframe sandbox="allow-scripts allow-same-origin allow-forms" srcdoc="${child.replace(/"/g, '&quot;')}"></iframe>`

async function check() {
	const win = new BrowserWindow({
		show: false,
		webPreferences: { partition: 'sdk-test', sandbox: true, contextIsolation: true, nodeIntegration: false }
	})
	const contents = win.webContents
	const session = contents.session
	const errors = []
	let served = 0

	sdk.installElectronInterceptor(session, guard.shouldBlockMiniappLoopbackRequest)
	session.webRequest.onBeforeSendHeaders((details, callback) => {
		const external = /^https?:/.test(details.url)
		if (external) errors.push('external request')
		callback({ cancel: external })
	})
	session.webRequest.onCompleted(details => {
		if (details.url === 'bastyon-sdk://local/sdk.js' && details.statusCode === 200) served++
	})
	contents.on('console-message', event => {
		if (/ERR_UNSAFE_REDIRECT|Uncaught/.test(event.message)) errors.push(event.message)
	})

	await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(page))
	assert.deepEqual(errors, [])
	const frame = contents.mainFrame.frames[0]
	const order = await frame.executeJavaScript('[window.first, window.next, window.dynamic]')
	assert.deepEqual(order, ['function', 'function', 'function'])
	const source = await frame.executeJavaScript('String(BastyonSdk)')
	assert.ok(sdk.readSdkSource().includes(source))
	assert.equal(await contents.executeJavaScript('window.loaded'), 'demo.app')
	assert.equal(served, 2)
	assert.deepEqual(errors, [])
	assert.equal(win.isVisible(), false)
	console.log('PASS: offline SDK, script order, dynamic load, init and loaded')
}

setTimeout(() => {
	console.error('Timed out waiting for the miniapp SDK')
	app.exit(1)
}, 15000)
app.whenReady().then(check).then(() => app.exit(0)).catch(error => {
	console.error(error)
	app.exit(1)
})
