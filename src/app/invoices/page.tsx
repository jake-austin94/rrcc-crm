'use client'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useAsync, Loading, NotFound } from '@/lib/data'
import Link from 'next/link'
import { invoiceHref } from '@/lib/routes'

const STATUS_COLORS: Record<string, string> = {
  unpaid:  'bg-yellow-100 text-yellow-800',
  paid:    'bg-green-100 text-green-800',
  overdue: 'bg-red-100 text-red-800',
}

export default function InvoicesPage() {
  return <Suspense fallback={<Loading />}><Invoices /></Suspense>
}

function Invoices() {
  const searchParams = useSearchParams()
  const status = searchParams.get('status') ?? ''

  const { data: invoices, loading } = useAsync(async () => {
    const supabase = createClient()
    let query = supabase
      .from('invoices')
      .select('id, invoice_number, status, price, tip, total_paid, date_paid, payment_method, created_at, leads(id, name, town)')
      .order('created_at', { ascending: false })

    if (['unpaid', 'paid', 'overdue'].includes(status)) {
      query = query.eq('status', status)
    }
    const { data } = await query
    return data ?? []
  }, [status])

  if (loading) return <Loading />

  const totalRevenue = (invoices ?? [])
    .filter(i => i.status === 'paid')
    .reduce((sum, i) => sum + Number(i.total_paid ?? i.price), 0)

  return (
    <>
      <div className="flex items-center gap-3 mb-4">
        <h1 className="text-lg font-semibold flex-1">Invoices</h1>
        <Link href="/invoices/new" className="btn btn-primary btn-sm">+ New</Link>
      </div>

      {/* Revenue summary */}
      {totalRevenue > 0 && (
        <div className="card mb-4 p-4 bg-green-50 border-green-200">
          <div className="text-xs text-green-700 font-medium">
            {status === 'paid' ? 'Filtered Revenue' : 'Total Revenue (paid)'}
          </div>
          <div className="text-2xl font-semibold text-green-700">
            £{totalRevenue.toLocaleString('en-GB', { minimumFractionDigits: 2 })}
          </div>
        </div>
      )}

      {/* Filter */}
      <div className="flex gap-1.5 mb-4 flex-wrap">
        {(['', 'unpaid', 'paid', 'overdue'] as const).map(s => (
          <Link key={s} href={s ? `/invoices?status=${s}` : '/invoices'}
            className={`badge no-underline transition-colors ${
              status === s
                ? s ? STATUS_COLORS[s] : 'bg-teal text-white'
                : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
            }`}>
            {s || 'All'}
          </Link>
        ))}
      </div>

      <div className="card">
        {invoices && invoices.length > 0 ? (
          invoices.map(inv => {
            const lead = inv.leads as unknown as { id: string; name: string; town: string } | null
            return (
              <Link key={inv.id} href={invoiceHref(inv.id)} className="list-row">
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm">#{inv.invoice_number}</div>
                  {lead && (
                    <div className="text-xs text-brand-mid truncate">
                      {lead.name}{lead.town ? `, ${lead.town}` : ''}
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1 ml-3 flex-shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">
                      £{Number(inv.total_paid ?? inv.price).toLocaleString('en-GB', { minimumFractionDigits: 2 })}
                    </span>
                    <span className={`badge ${STATUS_COLORS[inv.status]}`}>{inv.status}</span>
                  </div>
                  {inv.date_paid && (
                    <span className="text-[11px] text-brand-mid">
                      Paid {new Date(inv.date_paid).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  )}
                </div>
              </Link>
            )
          })
        ) : (
          <div className="p-8 text-center text-sm text-brand-mid">
            No invoices{status ? ` with status "${status}"` : ''}.
          </div>
        )}
      </div>
    </>
  )
}
