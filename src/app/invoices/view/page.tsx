'use client'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useAsync, Loading, NotFound } from '@/lib/data'
import Link from 'next/link'
import InvoiceStatusUpdater from '@/components/InvoiceStatusUpdater'
import DatePaidEditor from '@/components/DatePaidEditor'
import InvoicePriceEditor from '@/components/InvoicePriceEditor'
import { leadHref } from '@/lib/routes'

export default function InvoiceDetailPage() {
  return <Suspense fallback={<Loading />}><InvoiceDetail /></Suspense>
}

function InvoiceDetail() {
  const id = useSearchParams().get('id') ?? ''

  const { data: inv, loading } = useAsync(async () => {
    const { data } = await createClient()
      .from('invoices')
      .select('*, leads(id, name, address, town, postcode, phone, email), quotes(quote_number)')
      .eq('id', id)
      .maybeSingle()
    return data
  }, [id])

  if (loading) return <Loading />
  if (!inv) return <NotFound what="Invoice" />

  const lead  = inv.leads  as unknown as { id: string; name: string; address: string; town: string; postcode: string; phone: string; email: string } | null
  const quote = inv.quotes as unknown as { quote_number: string } | null

  const STATUS_COLORS: Record<string, string> = {
    unpaid:  'bg-yellow-100 text-yellow-800',
    paid:    'bg-green-100 text-green-800',
    overdue: 'bg-red-100 text-red-800',
  }

  return (
    <>
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <Link href="/invoices" className="btn btn-outline btn-sm">← Back</Link>
        <div className="flex-1">
          <h1 className="text-xl font-semibold">Invoice #{inv.invoice_number}</h1>
          {lead && <p className="text-sm text-brand-mid">{lead.name}</p>}
        </div>
      </div>

      {/* Status card */}
      <div className="card mb-4 p-4">
        <div className="flex items-center justify-between mb-3">
          <span className={`badge px-3 py-1 ${STATUS_COLORS[inv.status]}`}>{inv.status}</span>
          <span className="text-xs text-brand-mid">
            Created {new Date(inv.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
          </span>
        </div>
        <InvoiceStatusUpdater invoiceId={inv.id} current={inv.status} />
      </div>

      {/* Customer */}
      {lead && (
        <div className="card mb-4 p-4">
          <div className="text-xs font-medium text-brand-mid mb-2">Customer</div>
          <Link href={leadHref(lead.id)} className="font-medium text-teal text-sm">{lead.name}</Link>
          {lead.address && <div className="text-sm text-brand-mid mt-0.5">{[lead.address, lead.town, lead.postcode].filter(Boolean).join(', ')}</div>}
          {lead.phone && <div className="text-sm mt-1"><a href={`tel:${lead.phone}`} className="text-teal">{lead.phone}</a></div>}
        </div>
      )}

      {/* Invoice details */}
      <div className="card mb-4">
        <div className="card-header">Invoice Details</div>
        <div className="p-4 space-y-3">
          {quote && (
            <div className="flex justify-between text-sm">
              <span className="text-brand-mid">Quote</span>
              <span className="font-medium">{quote.quote_number}</span>
            </div>
          )}
          <div className="flex justify-between text-sm items-start">
            <span className="text-brand-mid">Price</span>
            <InvoicePriceEditor invoiceId={inv.id} price={Number(inv.price)} tip={Number(inv.tip)} />
          </div>
          <div className="flex justify-between text-sm font-semibold border-t border-brand-border pt-3">
            <span>Total</span>
            <span className="text-base">£{Number(inv.total_paid ?? (Number(inv.price) + Number(inv.tip))).toLocaleString('en-GB', { minimumFractionDigits: 2 })}</span>
          </div>
          {inv.payment_method && (
            <div className="flex justify-between text-sm">
              <span className="text-brand-mid">Payment</span>
              <span>{inv.payment_method}</span>
            </div>
          )}
          {inv.status === 'paid' && (
            <div className="flex justify-between text-sm items-center">
              <span className="text-brand-mid">Paid on</span>
              <DatePaidEditor invoiceId={inv.id} datePaid={inv.date_paid} />
            </div>
          )}
        </div>
        {inv.notes && (
          <div className="px-4 pb-4 border-t border-brand-border pt-3">
            <div className="text-xs font-medium text-brand-mid mb-1">Notes</div>
            <p className="text-sm whitespace-pre-line">{inv.notes}</p>
          </div>
        )}
      </div>
    </>
  )
}
