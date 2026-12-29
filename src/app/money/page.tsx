'use client'
import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { useAsync, useRefresh, Loading } from '@/lib/data'
import { bank, expenseHref, day, loadMonth, pounds, thisMonth, type BankTx, type Connection } from '@/lib/money'
import { Failed, MoneyTabs } from '@/components/MoneyTabs'

export default function MoneyPage() {
  const refresh = useRefresh()
  const [checking, setChecking] = useState(false)
  const [problem, setProblem] = useState('')

  const { data, loading, error } = useAsync(async () => {
    const db = createClient()
    const [conn, review, missing, month] = await Promise.all([
      db.from('bank_connection').select('*').maybeSingle(),
      db.from('bank_transactions').select('*').eq('state', 'review').order('occurred_at', { ascending: false }),
      db.from('bank_transactions').select('*').eq('state', 'needs_receipt').order('occurred_at', { ascending: false }),
      loadMonth(null, thisMonth()),
    ])
    if (conn.error) throw conn.error
    return {
      conn: conn.data as Connection | null,
      review: (review.data ?? []) as BankTx[],
      missing: (missing.data ?? []) as BankTx[],
      in: month.filter(t => t.state === 'matched' || t.state === 'review').reduce((n, t) => n + t.amount_pence, 0),
      out: month.filter(t => t.direction === 'OUT' && t.state !== 'not_expense').reduce((n, t) => n + t.amount_pence, 0),
    }
  })

  if (loading) return <Loading />
  if (error || !data) return <Failed message="Couldn't load this. Check your signal and try again." />

  if (!data.conn) {
    return (
      <>
        <h1 className="text-lg font-semibold mb-4">Money</h1>
        <div className="card p-5">
          <div className="font-semibold mb-1">Connect your Starling account</div>
          <p className="text-sm text-brand-mid mb-4">It can read your payments but can&apos;t move money.</p>
          <Link href="/money/connect" className="btn btn-primary btn-lg w-full justify-center">Connect Starling</Link>
        </div>
      </>
    )
  }

  async function check() {
    setChecking(true); setProblem('')
    try { await bank('sync') } catch (e) { setProblem((e as Error).message) }
    setChecking(false)
    refresh()
  }

  const nothing = !data.review.length && !data.missing.length
  return (
    <>
      <div className="flex items-center gap-3 mb-4">
        <h1 className="text-lg font-semibold flex-1">Money</h1>
        <button onClick={check} disabled={checking} className="btn btn-outline btn-sm">{checking ? 'Checking…' : 'Check now'}</button>
      </div>
      <MoneyTabs />
      <Failed message={problem || data.conn.last_error || ''} />

      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="card p-4"><div className="text-xs text-brand-mid">From customers this month</div><div className="text-xl font-semibold">{pounds(data.in)}</div></div>
        <div className="card p-4"><div className="text-xs text-brand-mid">Spent this month</div><div className="text-xl font-semibold">{pounds(data.out)}</div></div>
      </div>

      {nothing && <div className="card p-6 text-center text-sm text-brand-mid mb-4">Nothing needs you. Every payment has an invoice and every expense is dealt with.</div>}

      {data.review.length > 0 && (
        <div className="card mb-4">
          <div className="card-header"><span>Payments to sort out</span><span className="text-brand-mid">{data.review.length}</span></div>
          {data.review.slice(0, 5).map(t => (
            <Link key={t.id} href="/money/in" className="list-row justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{t.counterparty || 'Unknown payer'}</div>
                <div className="text-xs text-brand-mid">{day(t.occurred_at)}. {t.suggestions.length ? 'Which invoice is this for?' : 'No invoice found'}</div>
              </div>
              <span className="text-sm font-semibold">{pounds(t.amount_pence)}</span>
            </Link>
          ))}
          {data.review.length > 5 && <Link href="/money/in" className="list-row text-sm text-teal">See all {data.review.length}</Link>}
        </div>
      )}

      {data.missing.length > 0 && (
        <div className="card mb-4">
          <div className="card-header"><span>Receipts missing</span><span className="text-brand-mid">{data.missing.length}</span></div>
          {data.missing.slice(0, 5).map(t => (
            <Link key={t.id} href={expenseHref(t.id)} className="list-row justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{t.counterparty}</div>
                <div className="text-xs text-brand-mid">{day(t.occurred_at)}. {t.expense_type}</div>
              </div>
              <span className="text-sm font-semibold">{pounds(t.amount_pence)}</span>
            </Link>
          ))}
          {data.missing.length > 5 && <Link href="/money/out?show=missing" className="list-row text-sm text-teal">See all {data.missing.length}</Link>}
        </div>
      )}

      <p className="text-xs text-brand-mid">
        {data.conn.account_name ?? 'Starling'}, read only.
        {data.conn.last_sync_at && ` Last checked ${new Date(data.conn.last_sync_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.`}
        {' '}<Link href="/money/connect" className="text-teal">Bank connection</Link>
      </p>
    </>
  )
}
