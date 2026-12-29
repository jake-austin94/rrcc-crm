// node --test supabase/functions/bank/logic.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { decidePayment, decideReceipt, describeExpense, findTotal, keyProblem, toRow } from './logic.js'

const CONNECTED = '2027-01-01T00:00:00Z'
const inv = (o = {}) => ({ id: 'i1', invoice_number: 'INVEXAMPLE100127', customer: 'Ann Example', price: 450, tip: 0, total_paid: null, status: 'unpaid', date_paid: null, linked: false, ...o })
const pay = (o = {}) => ({ amount_pence: 45000, counterparty: 'A EXAMPLE', reference: '', source: 'FASTER_PAYMENTS_IN', occurred_at: '2027-01-12T10:00:00Z', ...o })
const decide = (t, i) => decidePayment(t, i, CONNECTED)

test('amount and surname agree', () => assert.deepEqual(decide(pay(), [inv()]), { action: 'match', invoice: 'i1', alreadyCounted: false }))
test('amount and invoice number agree when someone else pays', () =>
  assert.equal(decide(pay({ counterparty: 'J SMITH', reference: 'inv example 100127' }), [inv()]).action, 'match'))
test('amount alone is never enough', () => assert.deepEqual(decide(pay({ counterparty: 'J SMITH' }), [inv()]), { action: 'review', suggestions: ['i1'] }))
test('name alone is never enough', () => assert.deepEqual(decide(pay({ amount_pence: 10000 }), [inv()]), { action: 'review', suggestions: ['i1'] }))
test('two invoices fit: asks', () => {
  const two = [inv(), inv({ id: 'i2', invoice_number: 'INVEXAMPLE120127' })]
  assert.deepEqual(decide(pay(), two).suggestions, ['i1', 'i2'])
  assert.equal(decide(pay({ reference: 'INVEXAMPLE120127' }), two).invoice, 'i2')
})
test('nothing fits: no suggestions', () => assert.deepEqual(decide(pay({ counterparty: 'J SAMPLE', amount_pence: 18000 }), [inv()]), { action: 'review', suggestions: [] }))
test('surname has to be a whole word', () => assert.equal(decide(pay({ counterparty: 'P HILLIARD' }), [inv({ customer: 'Bob Hill' })]).action, 'review'))
test('a numeric invoice number has to stand alone', () => {
  const i = inv({ invoice_number: '27008', customer: 'Bob Hill' })
  assert.equal(decide(pay({ counterparty: 'X', reference: '07270081234' }), [i]).action, 'review')
  assert.equal(decide(pay({ counterparty: 'X', reference: 'Inv 27008' }), [i]).action, 'match')
})
test('tips count towards what is owed', () => assert.equal(decide(pay({ amount_pence: 47000 }), [inv({ tip: 20 })]).action, 'match'))
test('final payment on a part-paid invoice', () => {
  const part = inv({ price: 1000, total_paid: 550 })
  assert.equal(decide(pay(), [part]).action, 'match')
  assert.equal(decide(pay({ occurred_at: '2026-12-20T10:00:00Z' }), [part]).action, 'review', 'before the bank was connected it could already be in the 550')
})
test('an invoice ticked off by hand is linked, not paid twice', () => {
  const paid = inv({ status: 'paid', total_paid: 450, date_paid: '2027-01-12' })
  assert.deepEqual(decide(pay(), [paid]), { action: 'match', invoice: 'i1', alreadyCounted: true })
  assert.equal(decide(pay(), [{ ...paid, linked: true }]).action, 'review')
  assert.equal(decide(pay(), [{ ...paid, date_paid: '2026-10-01' }]).action, 'review')
})
test('refunds and own transfers are not customer payments', () => {
  assert.equal(decide(pay({ source: 'INTERNAL_TRANSFER' }), [inv()]).action, 'not_customer')
  assert.equal(decide(pay({ source: 'MASTER_CARD' }), [inv()]).action, 'not_customer')
})

test('totals on receipts', () => {
  assert.equal(findTotal('Subtotal £24.00 VAT (20%) £4.80 Total £28.80'), 2880)
  assert.equal(findTotal('Cloud Starter £24.00 VAT £4.80 Amount Paid £28.80 View receipt'), 2880)
  assert.equal(findTotal('Invoice\nTotal due: £1,250.00'), 125000)
  assert.equal(findTotal('You paid £12.50 today'), 1250)
  assert.equal(findTotal('Up to £10.00 off, or £20.00'), null)
  assert.equal(findTotal('$20.00 total'), null)
  assert.equal(findTotal('Sub-total £50.00 Delivery £5.00 Total £55.00'), 5500)
})
const exp = (o = {}) => ({ id: 'e1', state: 'needs_receipt', amount_pence: 31800, counterparty: 'COATINGS SUPPLIES LTD', occurred_at: '2027-01-12T10:00:00Z', ...o })
const rec = (o = {}) => ({ amount_pence: 31800, receipt_date: '2027-01-12', supplier: 'Coatings Supplies', subject: 'Order', ...o })
test('receipts find their expense', () => {
  assert.equal(decideReceipt(rec(), [exp()]), 'e1')
  assert.equal(decideReceipt(rec({ receipt_date: '2026-12-20' }), [exp()]), 'e1', 'an invoice paid three weeks later')
  assert.equal(decideReceipt(rec({ supplier: 'Other' }), [exp()]), 'e1', 'same day and price, nothing else fits')
  assert.equal(decideReceipt(rec({ supplier: 'Other' }), [exp(), exp({ id: 'e2', counterparty: 'THIRD' })]), null)
  assert.equal(decideReceipt(rec({ supplier: 'Other', receipt_date: '2026-12-20' }), [exp()]), null)
  assert.equal(decideReceipt(rec({ amount_pence: 31801 }), [exp()]), null)
  assert.equal(decideReceipt(rec(), [exp({ state: 'has_receipt' })]), null)
  const usd = rec({ amount_pence: null, supplier: 'Eleven Labs Inc.', subject: 'Your receipt from Eleven Labs Inc.' })
  assert.equal(decideReceipt(usd, [exp({ counterparty: 'ELEVENLABS.IO' }), exp({ id: 'e2' })]), 'e1', 'no pound total, one payment to them that day')
  assert.equal(decideReceipt(usd, [exp({ counterparty: 'ELEVENLABS.IO' }), exp({ id: 'e2', counterparty: 'ELEVENLABS.IO' })]), null)
  assert.equal(decideReceipt(usd, [exp()]), null)
})
test('expenses are sorted from what Starling says', () => {
  assert.deepEqual(describeExpense({ counterPartyName: 'Fuel station', spendingCategory: 'FUEL', source: 'MASTER_CARD' }), { expense_type: 'Fuel and vehicle', business: 'roof_render', state: 'needs_receipt' })
  assert.equal(describeExpense({ counterPartyName: 'PADDLE.NET* N8N', source: 'MASTER_CARD' }).business, 'foner')
  assert.equal(describeExpense({ counterPartyName: 'Me', source: 'INTERNAL_TRANSFER' }).state, 'not_expense')
})
test('only read keys are accepted', () => {
  const ok = ['account:read', 'account-list:read', 'balance:read', 'transaction:read']
  assert.equal(keyProblem(ok), null)
  assert.match(keyProblem([...ok, 'pay-local:create']), /more than read/)
  assert.match(keyProblem(['account:read']), /missing/)
  assert.match(keyProblem(undefined), /didn't say/)
})
test('only pounds are read', () => assert.equal(toRow({ amount: { currency: 'EUR', minorUnits: 1 }, direction: 'IN' }), null))

test('an old payment never pays off a later invoice', () => {
  const later = inv({ invoice_date: '2027-01-10' })
  assert.deepEqual(decide(pay({ occurred_at: '2025-06-01T10:00:00Z' }), [later]), { action: 'review', suggestions: [] })
  assert.equal(decide(pay({ occurred_at: '2026-12-20T10:00:00Z' }), [later]).action, 'match')
})
