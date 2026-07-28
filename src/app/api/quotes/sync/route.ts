import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

// Called by the standalone quote-generator.html when a quote is previewed.
// Uses the service role key to bypass RLS — no user session available.
export async function POST(request: NextRequest) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  let body: {
    customerName: string
    customerEmail?: string
    addr1?: string
    addr2?: string
    postcode?: string
    ref: string
    items: {
      type: string
      presetKey?: string
      desc: string
      subdesc?: string
      m2?: string
      pricePerM2?: string
      flatPrice?: string
      isOr?: boolean
      optional?: boolean
    }[]
  }

  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const { customerName, customerEmail, addr1, addr2, postcode, ref, items } = body
  if (!customerName || !ref) {
    return NextResponse.json({ error: 'customerName and ref are required' }, { status: 400 })
  }

  // ── Find or create lead ───────────────────────────────────────────────────
  let leadId: string | null = null

  if (customerEmail) {
    const { data } = await supabase
      .from('leads')
      .select('id')
      .ilike('email', customerEmail.trim())
      .limit(1)
      .maybeSingle()
    if (data) leadId = data.id
  }

  if (!leadId) {
    const normName = customerName.trim().toLowerCase()
    const { data: allLeads } = await supabase.from('leads').select('id,name')
    const match = (allLeads ?? []).find(
      l => (l.name ?? '').trim().toLowerCase() === normName
    )
    if (match) leadId = match.id
  }

  if (!leadId) {
    const { data: newLead } = await supabase.from('leads').insert({
      name:     customerName.trim(),
      email:    customerEmail || null,
      address:  addr1 || null,
      town:     addr2 || null,
      postcode: postcode || null,
      progress: 'Quoted',
      source:   'manual',
    }).select('id').single()
    if (newLead) leadId = newLead.id
  }

  if (!leadId) {
    return NextResponse.json({ error: 'Failed to find or create lead' }, { status: 500 })
  }

  // ── Create quote (upsert on ref to avoid duplicates on re-preview) ────────
  const { data: quote, error: qErr } = await supabase
    .from('quotes')
    .upsert({ lead_id: leadId, quote_number: ref.trim(), status: 'sent' }, { onConflict: 'quote_number' })
    .select('id')
    .single()

  if (qErr || !quote) {
    return NextResponse.json({ error: qErr?.message ?? 'Quote insert failed' }, { status: 500 })
  }

  // Delete existing items before re-inserting (handles re-preview of same ref)
  await supabase.from('quote_items').delete().eq('quote_id', quote.id)

  // ── Insert quote items ────────────────────────────────────────────────────
  const quoteItems = (items ?? [])
    .filter(item => item.desc)
    .map((item, idx) => {
      const pricingType = item.type === 'm2' ? 'm2' : item.type === 'tbc' ? 'tbc' : 'flat'
      const m2Val       = item.type === 'm2' ? parseFloat(item.m2 ?? '0') || null : null
      const pricePerM2  = item.type === 'm2' ? parseFloat(item.pricePerM2 ?? '0') || null : null
      const unitPrice   = item.type === 'flat'
        ? parseFloat(item.flatPrice ?? '0') || 0
        : item.type === 'm2' && m2Val && pricePerM2
          ? m2Val * pricePerM2
          : 0

      return {
        quote_id:     quote.id,
        service_type: item.presetKey ?? 'custom',
        description:  item.desc,
        subdesc:      item.subdesc ?? '',
        pricing_type: pricingType,
        quantity:     1,
        unit_price:   unitPrice,
        m2:           m2Val,
        price_per_m2: pricePerM2,
        is_or:        item.isOr ?? false,
        is_optional:  item.optional ?? false,
        sort_order:   idx,
      }
    })

  if (quoteItems.length > 0) {
    await supabase.from('quote_items').insert(quoteItems)
  }

  // Update lead to Quoted
  await supabase.from('leads').update({ progress: 'Quoted' }).eq('id', leadId)

  return NextResponse.json({ success: true, quoteId: quote.id, leadId })
}
