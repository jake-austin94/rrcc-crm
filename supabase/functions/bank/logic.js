// The rules, kept apart from the network and database so they can be tested. Money is whole pence.

const norm = s => String(s ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
const squash = s => norm(s).replace(/ /g, '')
const pence = n => Math.round(Number(n ?? 0) * 100)
const DAY = 86400000
const TITLES = new Set(['mr', 'mrs', 'ms', 'miss', 'dr', 'and', 'the', 'ltd', 'limited'])

export const owed = inv => pence(inv.price) + pence(inv.tip) - pence(inv.total_paid)

/** Does the payment's reference carry this invoice's number? */
export function hasNumber(tx, inv) {
  const n = squash(inv.invoice_number)
  if (n.length < 4) return false
  // A plain number has to stand alone, so 27008 isn't found inside a phone number.
  if (/^\d+$/.test(n)) return norm(tx.reference).split(' ').some(w => w === n || w === 'inv' + n)
  return squash(tx.reference).includes(n)
}

/** Does the customer's surname appear in who paid, or in the reference? */
export function hasName(tx, inv) {
  const words = norm(inv.customer).split(' ').filter(w => w.length > 2 && !TITLES.has(w))
  if (!words.length) return false
  const said = new Set(norm(tx.counterparty + ' ' + tx.reference).split(' '))
  return said.has(words[words.length - 1])
}

const NOT_CUSTOMER = new Set(['INTERNAL_TRANSFER', 'INTEREST_PAYMENT', 'INTEREST_V2_PAYMENT', 'MASTER_CARD', 'MASTERCARD_CHARGEBACK',
  'STRIPE_FUNDING', 'FASTER_PAYMENTS_REVERSAL', 'FASTER_PAYMENTS_REFUND', 'DIRECT_DEBIT_DISPUTE', 'MARKETING_REFERRALS_REWARD',
  'BUSINESS_REFERRALS_REWARD', 'OVERDRAFT_INTEREST_WAIVED', 'LOAN_REFUND'])

/**
 * What to do with money coming in.
 * invoices: [{id, invoice_number, customer, price, tip, total_paid, status, date_paid, invoice_date, linked}]
 * Only acts by itself when the amount AND the name or invoice number agree, and only one invoice fits.
 */
export function decidePayment(tx, invoices, connectedAt) {
  if (NOT_CUSTOMER.has(tx.source)) return { action: 'not_customer' }
  const seen = invoices.map(inv => ({ inv, num: hasNumber(tx, inv), name: hasName(tx, inv) }))
  const only = list => {
    const byNumber = list.filter(c => c.num)
    return byNumber.length === 1 ? byNumber[0] : byNumber.length === 0 && list.length === 1 ? list[0] : null
  }

  // Money that was on the CRM's books before the bank was connected can't be told apart from new money on a
  // part-paid invoice, so those are always asked about.
  const old = new Date(tx.occurred_at) < new Date(connectedAt)
  const open = seen.filter(c => c.inv.status !== 'paid')
  // A regular customer pays the same amount again and again, so a payment well before the invoice was for an earlier job.
  const inTime = c => !c.inv.invoice_date || new Date(c.inv.invoice_date) - new Date(tx.occurred_at) <= 31 * DAY
  const fits = open.filter(c => owed(c.inv) === tx.amount_pence && (c.num || c.name) && inTime(c))
  const hit = only(fits)
  if (hit && !(old && pence(hit.inv.total_paid) > 0)) return { action: 'match', invoice: hit.inv.id, alreadyCounted: false }

  // Paid invoices somebody already ticked off: link the two and leave the invoice alone.
  if (!fits.length) {
    const done = only(seen.filter(c => c.inv.status === 'paid' && !c.inv.linked && (c.num || c.name)
      && [pence(c.inv.total_paid), pence(c.inv.price) + pence(c.inv.tip)].includes(tx.amount_pence)
      && c.inv.date_paid && Math.abs(new Date(c.inv.date_paid) - new Date(tx.occurred_at)) <= 14 * DAY))
    if (done) return { action: 'match', invoice: done.inv.id, alreadyCounted: true }
  }

  const rank = c => (c.num ? 4 : 0) + (c.name ? 2 : 0) + (owed(c.inv) === tx.amount_pence ? 1 : 0)
  const suggestions = open.filter(c => rank(c) > 0 && inTime(c)).sort((a, b) => rank(b) - rank(a)).slice(0, 4).map(c => c.inv.id)
  return { action: 'review', suggestions }
}

// ── Expenses ────────────────────────────────────────────────────────────────
export const EXPENSE_TYPES = ['Materials', 'Fuel and vehicle', 'Labour', 'Tools and equipment', 'Software', 'Marketing',
  'Insurance', 'Phone and internet', 'Professional fees', 'Bank charges', 'Travel and food', 'Other']
const TYPES = {
  Materials: ['INVENTORY', 'COST_OF_SALES', 'STOCK', 'DIY'],
  'Fuel and vehicle': ['FUEL', 'CAR', 'VEHICLES', 'VEHICLE_AND_FUEL_COSTS', 'VEHICLE_PURCHASES'],
  Labour: ['STAFF', 'EMPLOYEE_BENEFITS', 'CONSULTANCY_FEES'],
  'Tools and equipment': ['EQUIPMENT', 'EQUIPMENT_HIRE', 'REPAIRS_AND_MAINTENANCE', 'FURNITURE_AND_EQUIPMENT', 'COMPUTER_HARDWARE'],
  Software: ['SOFTWARE', 'SOFTWARE_AND_SUBSCRIPTIONS', 'SUBSCRIPTIONS'],
  Marketing: ['MARKETING', 'ADVERTISING'],
  Insurance: ['INSURANCE'],
  'Phone and internet': ['PHONE_AND_INTERNET'],
  'Professional fees': ['PROFESSIONAL_SERVICES', 'ACCOUNTANCY_FEES'],
  'Bank charges': ['BANK_CHARGES', 'PLATFORM_FEES', 'INTEREST_PAYMENTS'],
  'Travel and food': ['TRAVEL', 'TRANSPORT', 'TAXI', 'FOOD_AND_DRINK', 'EATING_OUT', 'COFFEE', 'TAKEAWAY', 'MILEAGE_AND_OTHER_TRAVEL_COSTS'],
}
const FEES = new Set(['SUBSCRIPTION_CHARGE', 'CARD_FEE_CHARGE', 'CASH_DEPOSIT_CHARGE', 'CASH_WITHDRAWAL_CHARGE', 'OVERDRAFT', 'OVERDRAFT_FEE'])
const FONER = ['n8n', 'elevenlabs', 'eleven labs', 'twilio', 'supabase']

export function describeExpense(item) {
  const who = norm(item.counterPartyName)
  const type = Object.keys(TYPES).find(t => TYPES[t].includes(item.spendingCategory)) ?? (FEES.has(item.source) ? 'Bank charges' : 'Other')
  return {
    expense_type: type,
    business: FONER.some(f => who.includes(f)) ? 'foner' : 'roof_render',
    state: item.source === 'INTERNAL_TRANSFER' ? 'not_expense' : FEES.has(item.source) ? 'no_receipt' : 'needs_receipt',
  }
}

/** A Starling feed item as a row, or null when no money has moved. */
export function toRow(item) {
  if (item.amount?.currency !== 'GBP' || !['IN', 'OUT'].includes(item.direction)) return null
  return {
    feed_uid: item.feedItemUid,
    direction: item.direction,
    amount_pence: item.amount.minorUnits,
    counterparty: item.counterPartyName ?? '',
    reference: item.reference ?? '',
    source: item.source ?? '',
    occurred_at: item.transactionTime,
    bank_status: item.status,
  }
}
export const moved = status => ['SETTLED', 'PENDING', 'REFUNDED'].includes(status)

// ── Receipts from email ─────────────────────────────────────────────────────
/** The total on a receipt, in pence, or null when it can't be read. */
export function findTotal(text) {
  const t = String(text ?? '').replace(/\u00a0/g, ' ')
  const money = '(?:£|GBP)\\s*([\\d,]+\\.\\d{2})'
  // Best wording first. "Subtotal" must not count as "total".
  for (const label of ['(?:amount|total) paid', 'grand total', 'total (?:due|to pay|amount|inc[^\\n£]{0,20})', 'amount due', 'balance due', '(?<!sub[ -]?)\\btotal\\b']) {
    const all = [...t.matchAll(new RegExp(label + '[^\\d£]{0,40}' + money, 'gi'))]
    if (all.length) return Math.max(...all.map(m => pence(m[1].replace(/,/g, ''))))
  }
  const every = [...new Set([...t.matchAll(new RegExp(money, 'gi'))].map(m => pence(m[1].replace(/,/g, ''))))]
  return every.length === 1 ? every[0] : null
}

const COMMON = new Set(['ltd', 'limited', 'inc', 'services', 'service', 'the', 'and', 'com', 'www', 'co', 'uk', 'group', 'business', 'orders', 'sales', 'info', 'noreply', 'reply', 'mail', 'email', 'paypal', 'your', 'receipt', 'invoice'])
const nameWords = s => norm(s).split(' ').filter(w => w.length > 2 && !COMMON.has(w))
export function sameSupplier(a, b) {
  const x = nameWords(a), y = nameWords(b)
  const pairs = x.slice(1).map((w, i) => x[i] + w) // "Eleven Labs" is ELEVENLABS.IO on a statement
  return [...x, ...pairs].some(w => y.includes(w)) || (squash(a).length > 4 && squash(b).includes(squash(a)))
}

/** The one expense a receipt belongs to, or null. Same amount, close in time, and either the name agrees or nothing else fits. */
export function decideReceipt(receipt, expenses) {
  if (!receipt.receipt_date) return null
  const at = new Date(receipt.receipt_date).getTime()
  const near = expenses.filter(e => e.state === 'needs_receipt' && (!receipt.amount_pence || e.amount_pence === receipt.amount_pence))
    .map(e => ({ e, days: (new Date(e.occurred_at).getTime() - at) / DAY, name: sameSupplier((receipt.supplier ?? '') + ' ' + (receipt.subject ?? ''), e.counterparty) }))
  // No pound total, such as a receipt in dollars: only the same supplier within three days, and only if there's just one.
  if (!receipt.amount_pence) {
    const same = near.filter(c => c.name && Math.abs(c.days) <= 3)
    return same.length === 1 ? same[0].e.id : null
  }
  const named = near.filter(c => c.name && c.days > -10 && c.days < 45)  // invoices can be paid weeks later
  if (named.length) return named.sort((a, b) => Math.abs(a.days) - Math.abs(b.days))[0].e.id
  const close = near.filter(c => Math.abs(c.days) <= 3)
  return close.length === 1 ? close[0].e.id : null
}

/** Starling tells us what a key can do. Anything beyond reading is refused. */
export function keyProblem(scopes) {
  if (!Array.isArray(scopes)) return "Starling didn't say what this key can do, so it wasn't saved."
  const extra = scopes.filter(s => !/:read$/.test(s))
  if (extra.length) return `This key can do more than read (${extra.join(', ')}). Make a new one with only the "read" boxes ticked.`
  const missing = ['account:read', 'account-list:read', 'transaction:read'].filter(s => !scopes.includes(s))
  if (missing.length) return `This key is missing: ${missing.join(', ')}.`
  return null
}
