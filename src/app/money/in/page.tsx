'use client'
import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { useAsync, useRefresh, Loading } from '@/lib/data'
import { change, day, loadMonth, pounds, thisMonth, type BankTx } from '@/lib/money'
import { invoiceHref } from '@/lib/routes'
import { Failed, MoneyTabs, MonthPicker } from '@/components/MoneyTabs'

type Inv = { id: string; invoice_number: string; price: number; tip: number; total_paid: number | null; status: string; customer: string }
const left = (i: Inv) => Math.round((Number(i.price) + Number(i.tip) - Number(i.total_paid ?? 0)) * 100)

export default function PaymentsInPage() {
  const refresh = useRefresh()
  const [month, setMonth] = useState(thisMonth())
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState('')

  const { data, loading, error } = useAsync(async () => {
    const db = createClient()
    const [review, monthTx, inv, leads, links] = await Promise.all([
      db.from('bank_transactions').select('*').eq('state', 'review').order('occurred_at', { ascending: false }),
      loadMonth('IN', month),
      db.from('invoices').select('id, lead_id, invoice_number, price, tip, total_paid, status').order('invoice_date', { ascending: false }),
      db.from('leads').select('id, name'),
      db.from('invoice_payments').select('tx_id, invoice_id, automatic'),
    ])
    const names = new Map((leads.data ?? []).map(l => [l.id, l.name as string]))
    return {
      review: (review.data ?? []) as BankTx[],
      done: monthTx.filter(t => t.state !== 'review'),
      invoices: (inv.data ?? []).map(i => ({ ...i, customer: names.get(i.lead_id) ?? '' })) as Inv[],
      links: new Map((links.data ?? []).map(l => [l.tx_id as string, l as { invoice_id: string; automatic: boolean }])),
    }
  }, [month])

  async function go(tx: string, fn: string, args: Record<string, unknown>) {
    setBusy(tx); setProblem('')
    try { await change(fn, { p_tx: tx, ...args }) } catch (e) { setProblem((e as Error).message) }
    setBusy('')
    refresh()
  }

  if (loading && !data) return <Loading />
  if (error || !data) return <Failed message="Couldn't load this. Check your signal and try again." />
  const byId = new Map(data.invoices.map(i => [i.id, i]))

  return (
    <>
      <h1 className="text-lg font-semibold mb-4">Money</h1>
      <MoneyTabs />
      <Failed message={problem} />

      {data.review.map(t => <Review key={t.id} tx={t} invoices={data.invoices} byId={byId} busy={busy === t.id} go={go} />)}

      <MonthPicker month={month} onChange={setMonth} />
      <div className="card">
        {data.done.length === 0 && <div className="p-6 text-center text-sm text-brand-mid">No sorted payments this month.</div>}
        {data.done.map(t => {
          const link = data.links.get(t.id)
          const inv = link && byId.get(link.invoice_id)
          return (
            <div key={t.id} className="list-row justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{t.counterparty || 'Unknown payer'}</div>
                <div className="text-xs text-brand-mid">
                  {day(t.occurred_at)}. {inv
                    ? <Link href={invoiceHref(inv.id)} className="text-teal">#{inv.invoice_number}</Link>
                    : 'Not a customer payment'}
                  {link?.automatic && ' (matched for you)'}
                  {inv && inv.status !== 'paid' && left(inv) > 0 && `. ${pounds(left(inv))} still owed`}
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <div className="text-sm font-semibold">{pounds(t.amount_pence)}</div>
                <button disabled={busy === t.id} className="text-xs text-teal py-1"
                  onClick={() => inv ? go(t.id, 'bank_unmatch', {}) : go(t.id, 'bank_set_not_customer', { p_on: false })}>Undo</button>
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}

function Review({ tx, invoices, byId, busy, go }: {
  tx: BankTx; invoices: Inv[]; byId: Map<string, Inv>; busy: boolean
  go: (tx: string, fn: string, args: Record<string, unknown>) => void
}) {
  const [picked, setPicked] = useState<Inv | null>(null)
  const [searching, setSearching] = useState(false)
  const settled = tx.bank_status === 'SETTLED'
  const suggested = tx.suggestions.map(id => byId.get(id)).filter((i): i is Inv => !!i && i.status !== 'paid')

  function pick(i: Inv) {
    // Money already on a part-paid invoice might be this very payment, so ask.
    if (Number(i.total_paid ?? 0) > 0 && i.status !== 'paid') setPicked(i)
    else go(tx.id, 'bank_match', { p_invoice: i.id, p_already_counted: false })
  }

  return (
    <div className="card mb-4 p-4">
      <div className="flex justify-between gap-3">
        <div className="min-w-0">
          <div className="font-medium truncate">{tx.counterparty || 'Unknown payer'}</div>
          <div className="text-xs text-brand-mid">{day(tx.occurred_at)}{tx.reference && `. Reference "${tx.reference}"`}</div>
        </div>
        <div className="text-right flex-shrink-0">
          <div className="font-semibold">{pounds(tx.amount_pence)}</div>
          <span className={`badge ${suggested.length ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>{suggested.length ? 'Not sure' : 'No invoice'}</span>
        </div>
      </div>

      {!settled ? <p className="text-sm text-brand-mid mt-3">Still clearing at the bank.</p> : picked ? (
        <div className="mt-3">
          <p className="text-sm mb-2">#{picked.invoice_number} already has {pounds(Math.round(Number(picked.total_paid) * 100))} recorded as paid. Is this payment part of that?</p>
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} className="btn btn-primary btn-sm py-2.5" onClick={() => go(tx.id, 'bank_match', { p_invoice: picked.id, p_already_counted: true })}>Yes, already recorded</button>
            <button disabled={busy} className="btn btn-primary btn-sm py-2.5" onClick={() => go(tx.id, 'bank_match', { p_invoice: picked.id, p_already_counted: false })}>No, it&apos;s new money</button>
            <button className="btn btn-outline btn-sm py-2.5" onClick={() => setPicked(null)}>Back</button>
          </div>
        </div>
      ) : (
        <>
          {suggested.length > 0 && <p className="text-sm mt-3">Which invoice is this for?</p>}
          <div className="flex flex-col gap-2 mt-2">
            {suggested.map(i => (
              <button key={i.id} disabled={busy} onClick={() => pick(i)} className="btn btn-outline justify-between w-full text-left">
                <span className="truncate">{i.customer}<span className="block text-xs text-brand-mid font-normal">#{i.invoice_number}</span></span>
                <span className="text-xs text-brand-mid flex-shrink-0">{pounds(left(i))} owed</span>
              </button>
            ))}
          </div>
          {searching && (
            <div className="field mt-3 mb-0">
              <label htmlFor={`pick-${tx.id}`}>Pick an invoice</label>
              <select id={`pick-${tx.id}`} defaultValue="" onChange={e => { const i = byId.get(e.target.value); if (i) pick(i) }}>
                <option value="" disabled>Choose…</option>
                {invoices.map(i => <option key={i.id} value={i.id}>{i.customer} #{i.invoice_number} ({i.status === 'paid' ? 'paid' : pounds(left(i)) + ' owed'})</option>)}
              </select>
            </div>
          )}
          <div className="flex flex-wrap gap-2 mt-3">
            <Link className="btn btn-primary btn-sm py-2.5" href={`/invoices/new?tx=${tx.id}&price=${(tx.amount_pence / 100).toFixed(2)}`}>Create invoice</Link>
            {!searching && <button className="btn btn-outline btn-sm py-2.5" onClick={() => setSearching(true)}>Pick another invoice</button>}
            <button disabled={busy} className="btn btn-outline btn-sm py-2.5" onClick={() => go(tx.id, 'bank_set_not_customer', { p_on: true })}>Not a customer payment</button>
          </div>
        </>
      )}
    </div>
  )
}
