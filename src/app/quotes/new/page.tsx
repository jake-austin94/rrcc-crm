import { createServerSupabaseClient } from '@/lib/supabase-server'
import Link from 'next/link'

export default async function NewQuotePage({ searchParams }: { searchParams: { lead_id?: string } }) {
  const supabase = await createServerSupabaseClient()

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

  let lead: { id: string; name: string; email: string | null; address: string | null; town: string | null; postcode: string | null } | null = null
  if (searchParams.lead_id) {
    const { data } = await supabase
      .from('leads')
      .select('id, name, email, address, town, postcode')
      .eq('id', searchParams.lead_id)
      .single()
    lead = data
  }

  const urlParams = new URLSearchParams({ ref: quoteRef })
  if (lead) {
    if (lead.name)     urlParams.set('name',     lead.name)
    if (lead.email)    urlParams.set('email',    lead.email)
    if (lead.address)  urlParams.set('addr1',    lead.address)
    if (lead.town)     urlParams.set('addr2',    lead.town)
    if (lead.postcode) urlParams.set('postcode', lead.postcode)
  }

  const generatorUrl = `/quote-generator.html?${urlParams.toString()}`

  return (
    <>
      <div className="flex items-center gap-3 mb-6">
        <Link href={lead ? `/leads/${lead.id}` : '/quotes'} className="btn btn-outline btn-sm">← Back</Link>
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
        <form action="/api/quotes/create" method="POST">
          <input type="hidden" name="lead_id" value={searchParams.lead_id ?? ''} />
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
          <button type="submit" className="btn btn-primary w-full justify-center">
            Save as Draft
          </button>
        </form>
      </div>
    </>
  )
}
