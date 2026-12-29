'use client'
import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useAsync, Loading } from '@/lib/data'
import { day, expenseHref, loadMonth, pounds, thisMonth, type BankTx, type Receipt } from '@/lib/money'
import { Failed, MoneyTabs, MonthPicker } from '@/components/MoneyTabs'

const BADGE: Record<string, [string, string]> = {
  needs_receipt: ['Receipt missing', 'bg-red-100 text-red-800'],
  has_receipt: ['Receipt saved', 'bg-green-100 text-green-800'],
  no_receipt: ['No receipt needed', 'bg-gray-100 text-gray-600'],
  not_expense: ['Not an expense', 'bg-gray-100 text-gray-600'],
}

export default function ExpensesPage() {
  return <Suspense fallback={<Loading />}><Expenses /></Suspense>
}

function Expenses() {
  const [month, setMonth] = useState(thisMonth())
  const [missingOnly, setMissingOnly] = useState(useSearchParams().get('show') === 'missing')

  const { data, loading, error } = useAsync(async () => {
    const db = createClient()
    const [list, loose] = await Promise.all([
      missingOnly
        ? db.from('bank_transactions').select('*').eq('state', 'needs_receipt').order('occurred_at', { ascending: false }).then(r => (r.data ?? []) as BankTx[])
        : loadMonth('OUT', month),
      db.from('receipts').select('*').is('tx_id', null).eq('dismissed', false).order('receipt_date', { ascending: false }),
    ])
    return { list, loose: (loose.data ?? []) as Receipt[] }
  }, [month, missingOnly])

  if (loading && !data) return <Loading />
  if (error || !data) return <Failed message="Couldn't load this. Check your signal and try again." />

  const spent = data.list.filter(t => t.state !== 'not_expense')
  const total = spent.reduce((n, t) => n + t.amount_pence, 0)
  const foner = spent.filter(t => t.business === 'foner').reduce((n, t) => n + t.amount_pence, 0)
  const types = new Map<string, number>()
  spent.forEach(t => types.set(t.expense_type ?? 'Other', (types.get(t.expense_type ?? 'Other') ?? 0) + t.amount_pence))

  return (
    <>
      <h1 className="text-lg font-semibold mb-4">Money</h1>
      <MoneyTabs />
      <label className="flex items-center gap-2 text-sm mb-3 py-1">
        <input type="checkbox" checked={missingOnly} onChange={e => setMissingOnly(e.target.checked)} className="w-4 h-4 accent-teal" />
        Only show missing receipts, from any month
      </label>
      {!missingOnly && <MonthPicker month={month} onChange={setMonth} />}

      {!missingOnly && spent.length > 0 && (
        <div className="card mb-4 p-4">
          <div className="flex justify-between font-semibold mb-2"><span>Spent</span><span>{pounds(total)}</span></div>
          {Array.from(types).sort((a, b) => b[1] - a[1]).map(([t, n]) => (
            <div key={t} className="flex justify-between text-sm text-brand-mid py-0.5"><span>{t}</span><span>{pounds(n)}</span></div>
          ))}
          {foner > 0 && <div className="text-xs text-brand-mid border-t border-brand-border mt-2 pt-2">Includes {pounds(foner)} for foner</div>}
        </div>
      )}

      <div className="card mb-4">
        {data.list.length === 0 && <div className="p-6 text-center text-sm text-brand-mid">{missingOnly ? 'No receipts missing.' : 'No expenses this month.'}</div>}
        {data.list.map(t => (
          <Link key={t.id} href={expenseHref(t.id)} className="list-row justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-medium truncate">{t.counterparty}</div>
              <div className="text-xs text-brand-mid">{day(t.occurred_at)}. {t.expense_type}{t.business === 'foner' && ', foner'}</div>
            </div>
            <div className="text-right flex-shrink-0">
              <div className="text-sm font-semibold">{pounds(t.amount_pence)}</div>
              <span className={`badge ${BADGE[t.state][1]}`}>{BADGE[t.state][0]}</span>
            </div>
          </Link>
        ))}
      </div>

      {data.loose.length > 0 && (
        <p className="text-xs text-brand-mid">{data.loose.length} emailed {data.loose.length === 1 ? 'receipt hasn’t' : 'receipts haven’t'} been matched to a payment yet. Open an expense to pick from them.</p>
      )}
    </>
  )
}
