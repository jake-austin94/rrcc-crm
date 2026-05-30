import { createServerSupabaseClient } from '@/lib/supabase-server'
import Link from 'next/link'
import InvoiceForm from '@/components/InvoiceForm'

export default async function NewInvoicePage({ searchParams }: { searchParams: { lead_id?: string; quote_id?: string } }) {
  const supabase = await createServerSupabaseClient()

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
  if (searchParams.lead_id) {
    const { data } = await supabase
      .from('quotes')
      .select('id, quote_number')
      .eq('lead_id', searchParams.lead_id)
      .eq('status', 'accepted')
    quotes = data ?? []
  }

  return (
    <>
      <div className="flex items-center gap-3 mb-4">
        <Link href={searchParams.lead_id ? `/leads/${searchParams.lead_id}` : '/invoices'} className="btn btn-outline btn-sm">← Back</Link>
        <h1 className="text-lg font-semibold">New Invoice</h1>
        <span className="text-sm text-brand-mid ml-auto font-mono">#{nextInvNum}</span>
      </div>
      <InvoiceForm
        invoiceNumber={nextInvNum}
        leads={leads ?? []}
        quotes={quotes}
        preselectedLeadId={searchParams.lead_id ?? ''}
        preselectedQuoteId={searchParams.quote_id ?? ''}
      />
    </>
  )
}
