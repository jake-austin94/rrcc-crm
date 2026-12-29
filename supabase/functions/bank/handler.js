// Everything the bank function does. index.ts supplies the real database and network; tests supply stand-ins.
import { decidePayment, decideReceipt, describeExpense, findTotal, keyProblem, moved, toRow } from './logic.js'

const STARLING = 'https://api.starlingbank.com/api/v2'
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-job-key',
}
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
class Problem extends Error { constructor(message, status = 400) { super(message); this.status = status } }
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data }

export async function handle(req, { db, fetch }) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  try {
    const body = await req.json().catch(() => ({}))
    const caller = await whoIs(req, db)
    if (!caller) return json({ error: 'Please sign in again.' }, 401)
    const run = (caller === 'owner' ? OWNER : JOB)[body.action]
    if (!run) return json({ error: 'Unknown action' }, 400)
    return json(await run({ db, fetch, body }))
  } catch (e) {
    if (e instanceof Problem) return json({ error: e.message }, e.status)
    console.error('bank:', e.message)
    return json({ error: 'Something went wrong. Please try again.' }, 500)
  }
}

async function whoIs(req, db) {
  const job = req.headers.get('x-job-key')
  if (job) return await sameText(job, must(await db.rpc('bank_secret', { p_name: 'bank_job_key' })) ?? '') ? 'job' : null
  const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '')
  if (!jwt) return null
  const { data } = await db.auth.getUser(jwt)
  if (!data?.user) return null
  const rows = must(await db.from('crm_owners').select('user_id').eq('user_id', data.user.id))
  return rows.length ? 'owner' : null
}

/** Compares hashes, so timing gives nothing away. */
async function sameText(a, b) {
  if (!b) return false
  const [x, y] = await Promise.all([a, b].map(async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))))
  return x.reduce((d, v, i) => d | (v ^ y[i]), 0) === 0
}

// Only ever GETs: there is no code here that could move money, whatever the key allowed.
async function starling(fetch, token, path, tries = 3) {
  const r = await fetch(STARLING + path, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } })
  if (r.status === 429 && tries > 1) { await new Promise(done => setTimeout(done, 2000)); return starling(fetch, token, path, tries - 1) }
  if (r.status === 401 || r.status === 403) throw new Problem("Starling didn't accept the key. It may have been deleted, so make a new one and connect again.")
  if (!r.ok) console.error('starling:', r.status, path.split('?')[0].split('/').pop(), (await r.text()).slice(0, 300))
  if (!r.ok) throw new Problem(`Starling isn't answering properly (${r.status}). It will try again next time.`, 502)
  return r.json()
}

const OWNER = { connect, disconnect, sync }
const JOB = { sync, 'email-receipt': emailReceipt, 'known-emails': knownEmails, 'receipts-to-ask-for': toAskFor }

async function connect({ db, fetch, body }) {
  const token = String(body.token ?? '').trim()
  const start = String(body.startFrom ?? '')
  if (!token) throw new Problem('Paste the key from Starling first.')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || isNaN(new Date(start))) throw new Problem('Choose a start date.')
  const bad = keyProblem((await starling(fetch, token, '/identity/token')).scopes)
  if (bad) throw new Problem(bad)
  const accounts = ((await starling(fetch, token, '/accounts')).accounts ?? []).filter(a => a.currency === 'GBP')
  if (!accounts.length) throw new Problem('No pound accounts came back for that key.')
  const acc = accounts.length === 1 ? accounts[0] : accounts.find(a => a.accountUid === body.accountUid)
  if (!acc) return { choose: accounts.map(a => ({ uid: a.accountUid, name: a.name })) }

  const had = must(await db.from('bank_connection').select('account_uid'))[0]
  if (had && had.account_uid !== acc.accountUid && must(await db.from('bank_transactions').select('id').limit(1)).length)
    throw new Problem('That key is for a different account from the one already here.')
  must(await db.rpc('bank_save_token', { p_token: token }))
  must(await db.from('bank_connection').upsert({
    id: true, account_uid: acc.accountUid, category_uid: acc.defaultCategory, account_name: acc.name, start_from: start,
    synced_to: null, last_error: null, ...(had ? {} : { connected_at: new Date().toISOString() }),
  }))
  return sync({ db, fetch })
}

/** Forgets the key. What has already been read stays. */
async function disconnect({ db }) {
  must(await db.rpc('bank_save_token', { p_token: null }))
  must(await db.from('bank_connection').update({ last_error: 'Not connected' }).eq('id', true))
  return { ok: true }
}

/** Starling refuses more than about a year in one go (QUERY_EXCEEDING_MAX_TIME_RANGE), so older history is read in pieces. */
async function readFeed(fetch, token, conn, since, now) {
  const feed = `/feed/account/${conn.account_uid}/category/${conn.category_uid}`, items = new Map()
  const add = r => (r.feedItems ?? []).forEach(i => items.set(i.feedItemUid, i))
  while (now - since > PIECE) {
    const to = new Date(since.getTime() + PIECE)
    add(await starling(fetch, token, `${feed}/transactions-between?minTransactionTimestamp=${since.toISOString()}&maxTransactionTimestamp=${to.toISOString()}`))
    since = to
  }
  // changesSince also brings back older payments that have since settled or been reversed.
  add(await starling(fetch, token, `${feed}?changesSince=${since.toISOString()}`))
  return [...items.values()]
}
const PIECE = 300 * 86400000

export async function sync({ db, fetch }) {
  const conn = must(await db.from('bank_connection').select('*'))[0]
  const token = must(await db.rpc('bank_secret', { p_name: 'starling_token' }))
  if (!conn || !token) throw new Problem("Starling isn't connected yet.")
  const began = new Date()
  try {
    // An hour's overlap loses nothing.
    const since = conn.synced_to ? new Date(new Date(conn.synced_to) - 3600000) : new Date(conn.start_from + 'T00:00:00Z')
    const feedItems = await readFeed(fetch, token, conn, since, began)
    const rows = feedItems.filter(i => new Date(i.transactionTime) >= new Date(conn.start_from + 'T00:00:00Z')).map(i => [i, toRow(i)]).filter(([, r]) => r)
    await saveItems(db, rows)
    const done = await matchPayments(db, conn)
    const receipts = await matchReceipts(db)
    must(await db.from('bank_connection').update({ synced_to: began.toISOString(), last_sync_at: new Date().toISOString(), last_error: null }).eq('id', true))
    return { read: rows.length, matched: done, receipts }
  } catch (e) {
    await db.from('bank_connection').update({ last_error: e instanceof Problem ? e.message : 'The last check failed.', last_sync_at: new Date().toISOString() }).eq('id', true)
    throw e
  }
}

const pieces = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))

async function saveItems(db, rows) {
  const had = new Map()
  for (const some of pieces(rows, 100))
    for (const t of must(await db.from('bank_transactions').select('id, feed_uid, state').in('feed_uid', some.map(([, r]) => r.feed_uid)))) had.set(t.feed_uid, t)
  // New ones go in together: years of history one at a time would run out of time.
  const fresh = rows.filter(([, r]) => !had.has(r.feed_uid) && moved(r.bank_status))
    .map(([item, r]) => ({ ...r, ...(r.direction === 'IN' ? { state: 'review', expense_type: null, business: 'roof_render' } : describeExpense(item)) }))
  for (const some of pieces(fresh, 200)) must(await db.from('bank_transactions').upsert(some, { onConflict: 'feed_uid', ignoreDuplicates: true }))
  for (const [, row] of rows) if (had.has(row.feed_uid)) await updateItem(db, had.get(row.feed_uid), row)
}

async function updateItem(db, had, row) {
  if (!moved(row.bank_status)) {
    // Declined, cancelled or taken back. Undo anything it was used for, then drop it.
    if (had.state === 'matched') must(await db.rpc('bank_unmatch', { p_tx: had.id }))
    must(await db.from('bank_transactions').delete().eq('id', had.id))
    return
  }
  // Card payments can settle at a different amount. A matched payment keeps what it was matched at.
  const { amount_pence, occurred_at, bank_status, counterparty, reference } = row
  must(await db.from('bank_transactions').update(had.state === 'matched' ? { bank_status } : { amount_pence, occurred_at, bank_status, counterparty, reference }).eq('id', had.id))
}

async function matchPayments(db, conn) {
  const waiting = must(await db.from('bank_transactions').select('*').eq('direction', 'IN').eq('state', 'review').eq('bank_status', 'SETTLED').order('occurred_at', { ascending: true }))
  if (!waiting.length) return 0
  const [inv, leads, links] = await Promise.all([
    db.from('invoices').select('id, lead_id, invoice_number, price, tip, total_paid, status, date_paid, invoice_date'),
    db.from('leads').select('id, name'), db.from('invoice_payments').select('invoice_id')]).then(a => a.map(must))
  const names = new Map(leads.map(l => [l.id, l.name])), linked = new Set(links.map(l => l.invoice_id))
  const invoices = inv.map(i => ({ ...i, customer: names.get(i.lead_id), linked: linked.has(i.id) }))
  let n = 0
  for (const tx of waiting) {
    const d = decidePayment(tx, invoices, conn.connected_at)
    if (d.action === 'match' && tx.hands_off) continue
    if (d.action === 'match') {
      must(await db.rpc('bank_match', { p_tx: tx.id, p_invoice: d.invoice, p_already_counted: d.alreadyCounted, p_automatic: true }))
      const i = invoices.find(x => x.id === d.invoice)
      i.linked = true
      if (!d.alreadyCounted) { i.total_paid = Number(i.total_paid ?? 0) + tx.amount_pence / 100; i.status = 'paid'; i.date_paid = tx.occurred_at.slice(0, 10) }
      n++
    } else if (d.action !== 'review' || String(d.suggestions) !== String(tx.suggestions)) {
      must(await db.from('bank_transactions').update(d.action === 'review' || tx.hands_off ? { suggestions: d.suggestions ?? [] } : { state: 'not_customer' }).eq('id', tx.id))
    }
  }
  return n
}

async function matchReceipts(db) {
  const loose = must(await db.from('receipts').select('*').is('tx_id', null).eq('dismissed', false).eq('hands_off', false))
  if (!loose.length) return 0
  const expenses = must(await db.from('bank_transactions').select('id, amount_pence, occurred_at, counterparty, state').eq('direction', 'OUT').eq('state', 'needs_receipt'))
  let n = 0
  for (const r of loose) {
    const hit = decideReceipt(r, expenses)
    if (!hit) continue
    must(await db.rpc('bank_link_receipt', { p_receipt: r.id, p_tx: hit }))
    expenses.find(e => e.id === hit).state = 'has_receipt'
    n++
  }
  return n
}

// ── Called by the n8n email job ─────────────────────────────────────────────
async function knownEmails({ db, body }) {
  const keys = (Array.isArray(body.keys) ? body.keys : []).map(String).slice(0, 200)
  if (!keys.length) return { known: [] }
  return { known: must(await db.from('receipts').select('email_key').in('email_key', keys)).map(r => r.email_key) }
}

const KINDS = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' }
async function emailReceipt({ db, body }) {
  const key = String(body.key ?? '')
  if (!key || !/^\d{4}-\d{2}-\d{2}/.test(body.date ?? '')) throw new Problem('key and date are needed')
  if (must(await db.from('receipts').select('id').eq('email_key', key)).length) return { duplicate: true }
  const amount = findTotal(body.text)
  const ext = KINDS[body.mime]
  // Only things that show a price or carry a file are worth keeping.
  if (amount === null && !(body.file && ext)) return { skipped: true }
  let path = null
  if (body.file && ext) {
    path = `email/${body.date.slice(0, 7)}/${crypto.randomUUID()}.${ext}`
    const { error } = await db.storage.from('receipts').upload(path, Uint8Array.from(atob(body.file), c => c.charCodeAt(0)), { contentType: body.mime })
    if (error) throw new Error(error.message)
  }
  const short = (s, n) => s ? String(s).slice(0, n) : null
  must(await db.from('receipts').insert({
    source: 'email', email_key: key, storage_path: path, filename: short(body.filename, 200), supplier: short(body.from, 200),
    subject: short(body.subject, 300), amount_pence: amount, receipt_date: body.date.slice(0, 10),
  }))
  return { saved: true, matched: await matchReceipts(db) }
}

/** Card payments from the last fortnight with no receipt that haven't been asked about yet. Marks them as asked. */
async function toAskFor({ db }) {
  const rows = must(await db.from('bank_transactions').select('id, counterparty, amount_pence, occurred_at').eq('state', 'needs_receipt')
    .is('asked_at', null).gte('occurred_at', new Date(Date.now() - 14 * 86400000).toISOString()).order('occurred_at', { ascending: false }))
  if (rows.length) must(await db.from('bank_transactions').update({ asked_at: new Date().toISOString() }).in('id', rows.map(r => r.id)))
  return { expenses: rows }
}
