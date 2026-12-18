'use client'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useAsync, Loading, NotFound } from '@/lib/data'
import Link from 'next/link'
import QuoteStatusUpdater from '@/components/QuoteStatusUpdater'
import { leadHref, quoteEditHref } from '@/lib/routes'

const SERVICE_LABELS: Record<string, string> = {
  steam_clean:       'Roof Steam Clean',
  roof_scrape:       'Roof Scrape & Clean',
  render_treatment:  'Render Treatment',
  patio_driveway:    'Patio / Driveway Clean',
  colour_coating:    'Colour Coating',
  clear_sealant:     'Clear Sealant',
  flat_price:        'Fixed Price',
  custom:            'Other',
}

function itemTotal(item: { pricing_type: string; m2: number | null; price_per_m2: number | null; quantity: number; unit_price: number }) {
  if (item.pricing_type === 'm2') return (item.m2 ?? 0) * (item.price_per_m2 ?? 0)
  return item.quantity * item.unit_price
}

export default function QuoteDetailPage() {
  return <Suspense fallback={<Loading />}><QuoteDetail /></Suspense>
}

function QuoteDetail() {
  const id = useSearchParams().get('id') ?? ''

  const { data, loading } = useAsync(async () => {
    const supabase = createClient()
    const [{ data: quote }, { data: items }] = await Promise.all([
      supabase.from('quotes').select('*, leads(id,name,address,town,postcode,phone,email)').eq('id', id).maybeSingle(),
      supabase.from('quote_items').select('*').eq('quote_id', id).order('sort_order'),
    ])
    return { quote, items }
  }, [id])

  if (loading) return <Loading />
  if (!data?.quote) return <NotFound what="Quote" />
  const { quote, items } = data
  const lead = quote.leads as unknown as { id: string; name: string; address: string; town: string; postcode: string; phone: string; email: string } | null

  const mainItems     = (items ?? []).filter(i => !i.is_or && !i.is_optional)
  const orItems       = (items ?? []).filter(i => i.is_or)
  const optionalItems = (items ?? []).filter(i => i.is_optional && !i.is_or)
  const total         = mainItems.reduce((s, i) => s + itemTotal(i), 0)

  const STATUS_COLORS: Record<string, string> = {
    draft:    'bg-gray-100 text-gray-600',
    sent:     'bg-blue-100 text-blue-800',
    accepted: 'bg-green-100 text-green-800',
    declined: 'bg-red-100 text-red-800',
  }

  return (
    <>
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <Link href="/quotes" className="btn btn-outline btn-sm">← Back</Link>
        <div className="flex-1">
          <h1 className="text-xl font-semibold">{quote.quote_number}</h1>
          {lead && <p className="text-sm text-brand-mid">{lead.name}</p>}
        </div>
        <Link href={quoteEditHref(quote.id)} className="btn btn-outline btn-sm">Edit</Link>
      </div>

      {/* Status */}
      <div className="card mb-4 p-4">
        <div className="flex items-center justify-between mb-3">
          <span className={`badge px-3 py-1 ${STATUS_COLORS[quote.status]}`}>{quote.status}</span>
          <span className="text-xs text-brand-mid">
            {new Date(quote.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
          </span>
        </div>
        <QuoteStatusUpdater quoteId={quote.id} current={quote.status} />
      </div>

      {/* Customer info */}
      {lead && (
        <div className="card mb-4 p-4">
          <div className="text-xs font-medium text-brand-mid mb-2">Customer</div>
          <Link href={leadHref(lead.id)} className="font-medium text-teal text-sm">{lead.name}</Link>
          {lead.address && <div className="text-sm text-brand-mid mt-0.5">{[lead.address, lead.town, lead.postcode].filter(Boolean).join(', ')}</div>}
          {lead.phone && <div className="text-sm mt-1"><a href={`tel:${lead.phone}`} className="text-teal">{lead.phone}</a></div>}
          {lead.email && <div className="text-sm"><a href={`mailto:${lead.email}`} className="text-teal">{lead.email}</a></div>}
        </div>
      )}

      {/* Line items */}
      <div className="card mb-4">
        <div className="card-header">Quote Items</div>
        {mainItems.map((item, i) => (
          <div key={item.id} className="px-4 py-3 border-b border-brand-border last:border-b-0">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <div className="text-sm font-medium">{item.description}</div>
                {item.subdesc && <div className="text-xs text-brand-mid mt-0.5">{item.subdesc}</div>}
                <div className="text-xs text-brand-mid mt-0.5">
                  {SERVICE_LABELS[item.service_type] ?? item.service_type}
                  {item.pricing_type === 'm2' && item.m2 && ` · ${item.m2}m² @ £${item.price_per_m2}/m²`}
                  {item.pricing_type === 'flat' && item.quantity > 1 && ` · qty ${item.quantity}`}
                </div>
              </div>
              <div className="text-sm font-semibold text-right flex-shrink-0">
                {item.pricing_type === 'tbc' ? 'TBC' : `£${itemTotal(item).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`}
              </div>
            </div>
          </div>
        ))}
        {orItems.length > 0 && (
          <>
            <div className="px-4 py-2 bg-brand-light text-xs font-medium text-brand-mid">OR alternatives</div>
            {orItems.map(item => (
              <div key={item.id} className="px-4 py-3 border-b border-brand-border last:border-b-0 bg-orange-50/30">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="text-sm font-medium">{item.description}</div>
                    {item.subdesc && <div className="text-xs text-brand-mid">{item.subdesc}</div>}
                  </div>
                  <div className="text-sm font-semibold">
                    {item.pricing_type === 'tbc' ? 'TBC' : `£${itemTotal(item).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`}
                  </div>
                </div>
              </div>
            ))}
          </>
        )}
        {optionalItems.length > 0 && (
          <>
            <div className="px-4 py-2 bg-brand-light text-xs font-medium text-brand-mid">Optional extras</div>
            {optionalItems.map(item => (
              <div key={item.id} className="px-4 py-3 border-b border-brand-border last:border-b-0 bg-blue-50/20">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="text-sm font-medium">{item.description}</div>
                    {item.subdesc && <div className="text-xs text-brand-mid">{item.subdesc}</div>}
                  </div>
                  <div className="text-sm font-semibold">
                    {item.pricing_type === 'tbc' ? 'TBC' : `£${itemTotal(item).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`}
                  </div>
                </div>
              </div>
            ))}
          </>
        )}
        <div className="px-4 py-3 bg-brand-light flex items-center justify-between font-semibold">
          <span className="text-sm">Total</span>
          <span className="text-base">£{total.toLocaleString('en-GB', { minimumFractionDigits: 2 })}</span>
        </div>
      </div>

      {quote.notes && (
        <div className="card mb-4 p-4">
          <div className="text-xs font-medium text-brand-mid mb-1">Notes</div>
          <p className="text-sm whitespace-pre-line">{quote.notes}</p>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        {lead && (
          <Link href={`/invoices/new?lead_id=${lead.id}&quote_id=${quote.id}`}
            className="btn btn-primary btn-lg flex-1 justify-center">
            Create Invoice
          </Link>
        )}
        <Link href={quoteEditHref(quote.id)} className="btn btn-outline btn-lg flex-1 justify-center">
          Edit Quote
        </Link>
      </div>
    </>
  )
}
