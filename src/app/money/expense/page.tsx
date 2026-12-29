'use client'
import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useAsync, useRefresh, Loading, NotFound } from '@/lib/data'
import { change, day, EXPENSE_TYPES, pounds, type BankTx, type Receipt } from '@/lib/money'
import { Failed } from '@/components/MoneyTabs'

const FILES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif', 'application/pdf': 'pdf' }

export default function ExpensePage() {
  return <Suspense fallback={<Loading />}><Expense /></Suspense>
}

function Expense() {
  const id = useSearchParams().get('id') ?? ''
  const refresh = useRefresh()
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')

  const { data, loading } = useAsync(async () => {
    const db = createClient()
    const [tx, mine, loose] = await Promise.all([
      db.from('bank_transactions').select('*').eq('id', id).maybeSingle(),
      db.from('receipts').select('*').eq('tx_id', id),
      db.from('receipts').select('*').is('tx_id', null).eq('dismissed', false).order('receipt_date', { ascending: false }),
    ])
    return { tx: tx.data as BankTx | null, mine: (mine.data ?? []) as Receipt[], loose: (loose.data ?? []) as Receipt[] }
  }, [id])

  if (loading && !data) return <Loading />
  if (!data?.tx) return <NotFound what="Expense" />
  const { tx, mine, loose } = data
  // Same price first, then newest.
  const offers = [...loose].sort((a, b) => Number(b.amount_pence === tx.amount_pence) - Number(a.amount_pence === tx.amount_pence)).slice(0, 6)

  async function run(what: string, work: () => Promise<unknown>) {
    setBusy(what); setProblem('')
    try { await work() } catch (e) { setProblem((e as Error).message) }
    setBusy('')
    refresh()
  }

  function upload(file: File | undefined) {
    if (!file) return
    const ext = FILES[file.type]
    if (!ext) return setProblem('That needs to be a photo or a PDF.')
    if (file.size > 15 * 1024 * 1024) return setProblem('That file is over 15 MB. Try a smaller photo.')
    run('upload', async () => {
      const path = `photo/${tx.occurred_at.slice(0, 7)}/${crypto.randomUUID()}.${ext}`
      const { error } = await createClient().storage.from('receipts').upload(path, file, { contentType: file.type })
      if (error) throw new Error("The photo didn't upload. Check your signal and try again.")
      await change('bank_add_photo', { p_tx: tx.id, p_path: path, p_filename: file.name })
    })
  }

  async function open(r: Receipt) {
    const win = window.open('', '_blank') // opened now, or the phone blocks it as a pop-up
    const { data: link } = await createClient().storage.from('receipts').createSignedUrl(r.storage_path!, 300)
    if (link && win) win.location.href = link.signedUrl
    else { win?.close(); setProblem("Couldn't open that receipt.") }
  }

  const label = (r: Receipt) => r.supplier || r.filename || 'Receipt'
  return (
    <>
      <div className="flex items-center gap-3 mb-4">
        <Link href="/money/out" className="btn btn-outline btn-sm">← Back</Link>
        <h1 className="text-lg font-semibold">Expense</h1>
      </div>
      <Failed message={problem} />

      <div className="card mb-4 p-4">
        <div className="flex justify-between gap-3 mb-4">
          <div className="min-w-0">
            <div className="font-semibold truncate">{tx.counterparty}</div>
            <div className="text-xs text-brand-mid">{day(tx.occurred_at)}{tx.reference && `. ${tx.reference}`}{tx.bank_status === 'PENDING' && '. Still clearing'}</div>
          </div>
          <div className="text-lg font-semibold">{pounds(tx.amount_pence)}</div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="field mb-0">
            <label htmlFor="type">Type</label>
            <select id="type" value={tx.expense_type ?? 'Other'} onChange={e => run('type', () => change('bank_set_expense', { p_tx: tx.id, p_type: e.target.value, p_business: null }))}>
              {EXPENSE_TYPES.map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="field mb-0">
            <label htmlFor="biz">Business</label>
            <select id="biz" value={tx.business} onChange={e => run('biz', () => change('bank_set_expense', { p_tx: tx.id, p_type: null, p_business: e.target.value }))}>
              <option value="roof_render">Roof &amp; Render</option>
              <option value="foner">foner</option>
            </select>
          </div>
        </div>
      </div>

      {mine.map(r => (
        <div key={r.id} className="card mb-4 p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-medium truncate">{label(r)}</div>
            <div className="text-xs text-brand-mid">{r.source === 'email' ? 'Found in your email' : 'Added by you'}</div>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <OpenIt r={r} onFile={open} />
            <button className="btn btn-outline btn-sm" disabled={!!busy} onClick={() => run('unlink', () => change('bank_unlink_receipt', { p_receipt: r.id }))}>Wrong one</button>
          </div>
        </div>
      ))}

      <div className="space-y-2.5 mb-4">
        <label className="btn btn-primary btn-lg w-full justify-center">
          {busy === 'upload' ? 'Saving…' : mine.length ? 'Add another photo' : 'Take a photo'}
          <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={!!busy} onChange={e => { upload(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <label className="btn btn-outline btn-lg w-full justify-center">
          Choose a picture or PDF
          <input type="file" accept="image/*,application/pdf" className="sr-only" disabled={!!busy} onChange={e => { upload(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        {tx.state === 'needs_receipt' && <>
          <button className="btn btn-outline btn-lg w-full justify-center" disabled={!!busy} onClick={() => run('none', () => change('bank_set_receipt_state', { p_tx: tx.id, p_state: 'no_receipt' }))}>No receipt for this one</button>
          <button className="btn btn-outline btn-lg w-full justify-center" disabled={!!busy} onClick={() => run('not', () => change('bank_set_receipt_state', { p_tx: tx.id, p_state: 'not_expense' }))}>Not a business expense</button>
        </>}
        {(tx.state === 'no_receipt' || tx.state === 'not_expense') && (
          <p className="text-sm text-brand-mid text-center">
            {tx.state === 'no_receipt' ? 'Marked as having no receipt.' : 'Marked as not a business expense, so it isn’t in your totals.'}{' '}
            <button className="text-teal" onClick={() => run('back', () => change('bank_set_receipt_state', { p_tx: tx.id, p_state: 'needs_receipt' }))}>Undo</button>
          </p>
        )}
      </div>

      {!mine.length && offers.length > 0 && (
        <div className="card">
          <div className="card-header">Is it one of these from your email?</div>
          {offers.map(r => (
            <div key={r.id} className="list-row justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{label(r)}</div>
                <div className="text-xs text-brand-mid truncate">{r.receipt_date && day(r.receipt_date)}{r.amount_pence !== null && `. ${pounds(r.amount_pence)}`}. {r.subject}</div>
              </div>
              <div className="flex gap-2 flex-shrink-0">
                <OpenIt r={r} onFile={open} />
                <button className="btn btn-primary btn-sm" disabled={!!busy} onClick={() => run('link', () => change('bank_link_receipt', { p_receipt: r.id, p_tx: tx.id }))}>Use</button>
                <button className="btn btn-outline btn-sm" aria-label={`Not a receipt: ${label(r)}`} disabled={!!busy} onClick={() => run('dismiss', () => change('bank_dismiss_receipt', { p_receipt: r.id }))}>✕</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}

/** The saved file, or the email itself when the receipt was only in its text. */
function OpenIt({ r, onFile }: { r: Receipt; onFile: (r: Receipt) => void }) {
  if (r.storage_path) return <button className="btn btn-outline btn-sm" onClick={() => onFile(r)}>Open</button>
  if (!r.email_key) return null
  return <a className="btn btn-outline btn-sm" href={`https://mail.google.com/mail/#all/${encodeURIComponent(r.email_key)}`} target="_blank" rel="noopener noreferrer">Email</a>
}
