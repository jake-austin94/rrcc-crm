'use client'
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient, BASE } from '@/lib/supabase'
import { useAsync, Loading } from '@/lib/data'
import { quoteHref } from '@/lib/routes'
import { leadHref } from '@/lib/routes'

export default function NewQuotePage() {
  return <Suspense fallback={<Loading />}><NewQuote /></Suspense>
}

type LeadInfo = { id: string; name: string; email: string | null; address: string | null; town: string | null; postcode: string | null }

function NewQuote() {
  const router = useRouter()
  const leadId = useSearchParams().get('lead_id') ?? ''
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const { data, loading } = useAsync(async () => {
    const supabase = createClient()
    const year = new Date().getFullYear()
    const { data: lastQuote } = await supabase
      .from('quotes')
      .select('quote_number')
      .like('quote_number', `RRC-${year}-%`)
      .order('quote_number', { ascending: false })
      .limit(1)
      .maybeSingle()

    let nextNum = 1
    if (lastQuote?.quote_number) {
      const parts = lastQuote.quote_number.split('-')
      nextNum = parseInt(parts[parts.length - 1]) + 1
    }
    const quoteRef = `RRC-${year}-${String(nextNum).padStart(3, '0')}`

    let lead: LeadInfo | null = null
    if (leadId) {
      const { data } = await supabase
        .from('leads')
        .select('id, name, email, address, town, postcode')
        .eq('id', leadId)
        .maybeSingle()
      lead = data
    }
    return { quoteRef, lead }
  }, [leadId])

  if (loading || !data) return <Loading />
  const { quoteRef, lead } = data

  // Log the quote in the CRM (was the /api/quotes/create route)
  async function saveQuote(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const quote_number = String(form.get('quote_number') ?? '').trim()
    const notes = String(form.get('notes') ?? '')
    const price = parseFloat(String(form.get('price') ?? ''))
    const status = String(form.get('status') ?? '') || 'draft'
    if (!quote_number) return setError('Enter a quote reference.')

    setSaving(true); setError('')
    const supabase = createClient()
    const { data: q, error: qErr } = await supabase.from('quotes').insert({
      lead_id: leadId || null,
      quote_number,
      status,
      notes: notes || null,
    }).select('id').single()
    if (qErr || !q) { setSaving(false); return setError(qErr?.message ?? 'Could not save the quote.') }

    // Store price as a single line item if provided
    if (!isNaN(price) && price > 0) {
      await supabase.from('quote_items').insert({
        quote_id: q.id, service_type: 'custom', description: notes || 'Quote',
        subdesc: '', pricing_type: 'flat', quantity: 1, unit_price: price,
      })
    }
    // Move lead to Quoted
    if (leadId) await supabase.from('leads').update({ progress: 'Quoted' }).eq('id', leadId)

    router.push(quoteHref(q.id))
  }

  const urlParams = new URLSearchParams({ ref: quoteRef })
  if (lead) {
    if (lead.name)     urlParams.set('name',     lead.name)
    if (lead.email)    urlParams.set('email',    lead.email)
    if (lead.address)  urlParams.set('addr1',    lead.address)
    if (lead.town)     urlParams.set('addr2',    lead.town)
    if (lead.postcode) urlParams.set('postcode', lead.postcode)
  }

  const generatorUrl = `${BASE}/quote-generator.html?${urlParams.toString()}`

  return (
    <>
      <div className="flex items-center gap-3 mb-6">
        <Link href={lead ? leadHref(lead.id) : '/quotes'} className="btn btn-outline btn-sm">← Back</Link>
        <h1 className="text-lg font-semibold">New Quote</h1>
        <span className="text-sm text-brand-mid ml-auto font-mono">{quoteRef}</span>
      </div>

      {/* Step 1 — Open generator */}
      <div className="card p-6 text-center mb-4">
        <div className="text-4xl mb-3">📄</div>
        <h2 className="font-semibold text-base mb-1">Step 1 — Build the quote</h2>
        <p className="text-sm text-brand-mid mb-5">
          {lead ? `Opens pre-filled with ${lead.name}'s details.` : 'Opens the quote builder.'}
        </p>
        <a href={generatorUrl} target="_blank" className="btn btn-primary btn-lg justify-center w-full">
          Open Quote Generator →
        </a>
      </div>

      {/* Step 2 — Log it */}
      <div className="card p-4">
        <div className="text-sm font-medium mb-1">Step 2 — Log it in the CRM</div>
        <p className="text-xs text-brand-mid mb-4">After downloading the PDF, save a record here so you can track it.</p>
        <form onSubmit={saveQuote}>
          <div className="grid grid-cols-2 gap-3">
            <div className="field">
              <label>Quote Reference</label>
              <input name="quote_number" defaultValue={quoteRef} className="font-mono" />
            </div>
            <div className="field">
              <label>Price (£)</label>
              <input name="price" type="number" step="0.01" min="0" placeholder="0.00" />
            </div>
          </div>
          <div className="field">
            <label>Status</label>
            <select name="status" defaultValue="sent">
              <option value="draft">Draft</option>
              <option value="sent">Sent</option>
              <option value="accepted">Accepted</option>
              <option value="declined">Declined</option>
            </select>
          </div>
          <div className="field">
            <label>Notes (optional)</label>
            <textarea name="notes" placeholder="Any notes…" rows={2} />
          </div>
          {error && <p className="text-xs text-red-600 mb-3 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
          <button type="submit" disabled={saving} className="btn btn-primary w-full justify-center">
            {saving ? 'Saving…' : 'Save as Draft'}
          </button>
        </form>
      </div>
    </>
  )
}
