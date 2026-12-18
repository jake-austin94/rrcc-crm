'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useRefresh } from '@/lib/data'
import { createClient } from '@/lib/supabase'

export default function QuickQuoteForm({ leadId }: { leadId: string }) {
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()
  const refresh = useRefresh()
  const supabase = createClient()

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const fd = new FormData(e.currentTarget)
    const price  = parseFloat(fd.get('price') as string)
    const ref    = (fd.get('ref') as string).trim()
    const notes  = (fd.get('notes') as string).trim() || null
    const status = fd.get('status') as string

    if (!ref) { setError('Quote reference is required.'); setSaving(false); return }
    if (isNaN(price) || price < 0) { setError('Enter a valid price.'); setSaving(false); return }

    // Create the quote record
    const { data: quote, error: qErr } = await supabase
      .from('quotes')
      .insert({ lead_id: leadId, quote_number: ref, status, notes })
      .select('id')
      .single()

    if (qErr) { setError(qErr.message); setSaving(false); return }

    // Create a single line item to store the price
    const { error: iErr } = await supabase.from('quote_items').insert({
      quote_id:     quote.id,
      service_type: 'custom',
      description:  notes || 'Quote',
      subdesc:      '',
      pricing_type: 'flat',
      quantity:     1,
      unit_price:   price,
    })

    if (iErr) { setError(iErr.message); setSaving(false); return }

    // Move lead to Quoted
    await supabase.from('leads').update({ progress: 'Quoted' }).eq('id', leadId)

    refresh()
    setOpen(false)
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="btn btn-primary btn-sm">+ Quote</button>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="w-full mt-3 px-4 pb-4 space-y-3">
      {error && <div className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</div>}
      <div className="grid grid-cols-2 gap-3">
        <div className="field mb-0">
          <label>Price (£) *</label>
          <input name="price" type="number" step="0.01" min="0" placeholder="0.00" required autoFocus />
        </div>
        <div className="field mb-0">
          <label>Reference</label>
          <input name="ref" placeholder={`RRC-${new Date().getFullYear()}-`} required />
        </div>
      </div>
      <div className="field mb-0">
        <label>Status</label>
        <select name="status" defaultValue="sent">
          <option value="draft">Draft</option>
          <option value="sent">Sent</option>
          <option value="accepted">Accepted</option>
          <option value="declined">Declined</option>
        </select>
      </div>
      <div className="field mb-0">
        <label>Notes</label>
        <textarea name="notes" placeholder="Services included, any details…" rows={2} />
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="btn btn-primary btn-sm flex-1 justify-center">
          {saving ? 'Saving…' : 'Save Quote'}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn btn-outline btn-sm">
          Cancel
        </button>
      </div>
    </form>
  )
}
