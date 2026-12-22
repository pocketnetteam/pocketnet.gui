const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const WAValidator = require('../js/vendor/wallet-address-validator.min.js')

const root = path.resolve(__dirname, '..')

test('the donation address form offers Nano (XNO)', () => {
	const template = fs.readFileSync(path.join(root, 'components/test/templates/addaddress.html'), 'utf8')
	assert.match(template, /<option value="nano">Nano\/XNO<\/option>/)
})

test('the bundled validator accepts Nano addresses and their checksum', () => {
	assert.equal(WAValidator.validate('nano_3t6k35gi95xu6tergt6p69ck76ogmitsa8mnijtpxm9fkcm736xtoncuohr3', 'nano'), true)
	assert.equal(WAValidator.validate('xrb_3t6k35gi95xu6tergt6p69ck76ogmitsa8mnijtpxm9fkcm736xtoncuohr3', 'nano'), true)
	assert.equal(WAValidator.validate('nano_3t6k35gi95xu6tergt6p69ck76ogmitsa8mnijtpxm9fkcm736xtoncuohr4', 'nano'), false)
	assert.equal(WAValidator.validate('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', 'nano'), false)
})
