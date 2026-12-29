'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useRefresh } from '@/lib/data'
import { createClient } from '@/lib/supabase'
import { invoiceHref } from '@/lib/routes'

type Lead  = { id: string; name: string; town: string | null }
type Quote = { id: string; quote_number: string }

export default function InvoiceForm({
  invoiceNumber,
  leads,
  quotes: initialQuotes,
  preselectedLeadId,
  preselectedQuoteId,
  payment,
}: {
  invoiceNumber: string
  leads: Lead[]
  quotes: Quote[]
  preselectedLeadId: string
  preselectedQuoteId: string
  /** A bank payment that had no invoice. The new invoice is matched to it straight away. */
  payment?: { tx: string; price: string }
}) {
  const router = useRouter()
  const refresh = useRefresh()
  const supabase = createClient()
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState('')
  const [leadId, setLeadId]     = useState(preselectedLeadId)
  const [quotes, setQuotes]     = useState<Quote[]>(initialQuotes)
  const [isPaid, setIsPaid]     = useState(false)

  async function onLeadChange(id: string) {
    setLeadId(id)
    if (!id) { setQuotes([]); return }
    const { data } = await supabase
      .from('quotes')
      .select('id, quote_number')
      .eq('lead_id', id)
    setQuotes(data ?? [])
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const fd = new FormData(e.currentTarget)

    const price = parseFloat(fd.get('price') as string) || 0
    const tip   = parseFloat(fd.get('tip')   as string) || 0

    const payload = {
      lead_id:        leadId || null,
      quote_id:       fd.get('quote_id') as string || null,
      invoice_number: fd.get('invoice_number') as string,
      status:         isPaid ? 'paid' : 'unpaid',
      price,
      tip,
      total_paid:     isPaid ? price + tip : null,
      payment_method: isPaid ? fd.get('payment_method') as string || null : null,
      date_paid:      isPaid ? fd.get('date_paid') as string || null : null,
      notes:          fd.get('notes') as string || null,
    }

    const { data, error: err } = await supabase.from('invoices').insert(payload).select('id').single()
    if (err) {
      setError(err.message)
      setSaving(false)
    } else {
      // If marked as paid, update the lead progress
      if (isPaid && leadId) {
        await supabase.from('leads').update({ progress: 'Paid' }).eq('id', leadId)
      } else if (leadId) {
        await supabase.from('leads').update({ progress: 'Invoiced' }).eq('id', leadId)
      }
      if (payment) {
        await supabase.rpc('bank_match', { p_tx: payment.tx, p_invoice: data.id, p_already_counted: false })
        router.push('/money/in')
      } else {
        router.push(invoiceHref(data.id))
      }
      refresh()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="bg-red-50 text-red-700 text-sm px-4 py-3 rounded-xl border border-red-200">{error}</div>
      )}

      <div className="card p-4 space-y-3">
        <div className="text-xs font-semibold uppercase tracking-widest text-teal mb-1">Invoice Details</div>
        <div className="field mb-0">
          <label>Invoice Number</label>
          <input name="invoice_number" defaultValue={invoiceNumber} className="font-mono" />
        </div>
        <div className="field mb-0">
          <label>Customer</label>
          <select name="lead_id" value={leadId} onChange={e => onLeadChange(e.target.value)} required>
            <option value="">Select customer…</option>
            {leads.map(l => (
              <option key={l.id} value={l.id}>{l.name}{l.town ? ` — ${l.town}` : ''}</option>
            ))}
          </select>
        </div>
        {quotes.length > 0 && (
          <div className="field mb-0">
            <label>Linked Quote (optional)</label>
            <select name="quote_id" defaultValue={preselectedQuoteId}>
              <option value="">None</option>
              {quotes.map(q => (
                <option key={q.id} value={q.id}>{q.quote_number}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="card p-4 space-y-3">
        <div className="text-xs font-semibold uppercase tracking-widest text-teal mb-1">Amounts</div>
        <div className="grid grid-cols-2 gap-3">
          <div className="field mb-0">
            <label>Price (£)</label>
            <input name="price" type="number" step="0.01" min="0" placeholder="0.00" defaultValue={payment?.price} required />
          </div>
          <div className="field mb-0">
            <label>Tip (£)</label>
            <input name="tip" type="number" step="0.01" min="0" placeholder="0.00" />
          </div>
        </div>
      </div>

      <div className="card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-semibold uppercase tracking-widest text-teal">Payment</div>
          {payment && <span className="text-xs text-brand-mid">Marked paid from the bank payment</span>}
          <label className={payment ? 'hidden' : 'flex items-center gap-2 cursor-pointer'}>
            <input
              type="checkbox"
              checked={isPaid}
              onChange={e => setIsPaid(e.target.checked)}
              className="w-4 h-4 rounded accent-teal"
            />
            <span className="text-sm font-medium">Already paid</span>
          </label>
        </div>
        {isPaid && (
          <>
            <div className="field mb-0">
              <label>Payment Method</label>
              <select name="payment_method">
                <option value="">Select…</option>
                <option>Bank Transfer</option>
                <option>Cash</option>
                <option>Cheque</option>
              </select>
            </div>
            <div className="field mb-0">
              <label>Date Paid</label>
              <input name="date_paid" type="date" defaultValue={new Date().toISOString().split('T')[0]} />
            </div>
          </>
        )}
        <div className="field mb-0">
          <label>Notes</label>
          <textarea name="notes" placeholder="Any notes about this invoice…" rows={2} />
        </div>
      </div>

      <div className="flex gap-3">
        <button type="submit" disabled={saving} className="btn btn-primary btn-lg flex-1 justify-center">
          {saving ? 'Saving…' : 'Create Invoice'}
        </button>
      </div>
    </form>
  )
}
