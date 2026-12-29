'use client'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useAsync, Loading } from '@/lib/data'
import Link from 'next/link'
import InvoiceForm from '@/components/InvoiceForm'
import { leadHref } from '@/lib/routes'

export default function NewInvoicePage() {
  return <Suspense fallback={<Loading />}><NewInvoice /></Suspense>
}

function NewInvoice() {
  const sp = useSearchParams()
  const leadId  = sp.get('lead_id') ?? ''
  const quoteId = sp.get('quote_id') ?? ''
  const tx      = sp.get('tx') ?? ''

  const { data, loading } = useAsync(async () => {
    const supabase = createClient()

    // Generate next invoice number (continuing your existing NNN series)
    const { data: lastInv } = await supabase
      .from('invoices')
      .select('invoice_number')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    let nextInvNum = '26001'
    if (lastInv?.invoice_number) {
      const last = parseInt(lastInv.invoice_number)
      nextInvNum = isNaN(last) ? '26001' : String(last + 1)
    }

    // Fetch leads for dropdown
    const { data: leads } = await supabase.from('leads').select('id, name, town').order('name')

    // Fetch quotes for selected lead
    let quotes: { id: string; quote_number: string }[] = []
    if (leadId) {
      const { data } = await supabase
        .from('quotes')
        .select('id, quote_number')
        .eq('lead_id', leadId)
        .eq('status', 'accepted')
      quotes = data ?? []
    }
    return { nextInvNum, leads: leads ?? [], quotes }
  }, [leadId])

  if (loading || !data) return <Loading />
  const { nextInvNum, leads, quotes } = data

  return (
    <>
      <div className="flex items-center gap-3 mb-4">
        <Link href={leadId ? leadHref(leadId) : '/invoices'} className="btn btn-outline btn-sm">← Back</Link>
        <h1 className="text-lg font-semibold">New Invoice</h1>
        <span className="text-sm text-brand-mid ml-auto font-mono">#{nextInvNum}</span>
      </div>
      <InvoiceForm
        invoiceNumber={nextInvNum}
        leads={leads}
        quotes={quotes}
        preselectedLeadId={leadId}
        preselectedQuoteId={quoteId}
        payment={tx ? { tx, price: sp.get('price') ?? '' } : undefined}
      />
    </>
  )
}
