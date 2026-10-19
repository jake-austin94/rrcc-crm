import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS })
}

export async function POST(request: NextRequest) {
  // ── Auth ─────────────────────────────────────────────────────────────────
  const authHeader = request.headers.get('Authorization')
  const expectedKey = process.env.QUOTE_APP_API_KEY
  if (!expectedKey) {
    return NextResponse.json(
      { error: 'QUOTE_APP_API_KEY env var not set on server' },
      { status: 500, headers: CORS }
    )
  }
  if (!authHeader || authHeader !== `Bearer ${expectedKey}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: CORS })
  }

  // ── Supabase (service role — bypasses RLS) ────────────────────────────────
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const body = await request.json()
  const { type, data } = body

  if (type === 'quote') return saveQuote(supabase, data)
  if (type === 'invoice') return saveInvoice(supabase, data)
  if (type === 'ping') return NextResponse.json({ ok: true }, { headers: CORS })

  return NextResponse.json({ error: 'Invalid type' }, { status: 400, headers: CORS })
}

// ── Helpers ────────────────────────────────────────────────────────────────

function parseDate(ddmmyy: string): string | null {
  // Convert DD/MM/YYYY → YYYY-MM-DD for Supabase
  if (!ddmmyy) return null
  const parts = ddmmyy.split('/')
  if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`
  return null
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function findOrCreateLead(
  supabase: any,
  data: {
    customerName: string
    addr1?: string
    addr2?: string
    postcode?: string
    customerEmail?: string
  },
  targetProgress: string
) {
  // Try to match by name + postcode (case-insensitive)
  const { data: existing } = await supabase
    .from('leads')
    .select('id, progress')
    .ilike('name', data.customerName.trim())
    .ilike('postcode', (data.postcode || '').trim())
    .limit(1)
    .maybeSingle()

  if (existing?.id) {
    // Only advance the pipeline — never move it backwards
    const stages = [
      'New Enquiry','Requested Photos','Site Visit Booked','Assessment Booked',
      'Quoted','Chased','Booked','Invoiced','Paid','Maybe Future','Declined','Not Available',
    ]
    const currentIdx = stages.indexOf(existing.progress)
    const targetIdx  = stages.indexOf(targetProgress)
    if (targetIdx > currentIdx) {
      await supabase.from('leads').update({ progress: targetProgress }).eq('id', existing.id)
    }
    return { id: existing.id as string, created: false }
  }

  // Create new lead
  const address = [data.addr1, data.addr2].filter(Boolean).join(', ')
  const { data: newLead, error } = await supabase
    .from('leads')
    .insert({
      name:     data.customerName.trim(),
      address:  address || null,
      postcode: data.postcode?.trim() || null,
      email:    data.customerEmail?.trim() || null,
      source:   'quote_app',
      progress: targetProgress,
    })
    .select('id')
    .single()

  if (error) throw new Error(`Lead insert failed: ${error.message}`)
  return { id: newLead.id as string, created: true }
}

// ── Quote save ─────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function saveQuote(supabase: any, data: Record<string, unknown>) {
  try {
    const lead = await findOrCreateLead(supabase, data as Parameters<typeof findOrCreateLead>[1], 'Quoted')

    // Duplicate check
    const { data: existing } = await supabase
      .from('quotes')
      .select('id')
      .eq('quote_number', data.ref)
      .maybeSingle()

    if (existing?.id) {
      return NextResponse.json(
        { success: true, lead_id: lead.id, quote_id: existing.id, duplicate: true },
        { headers: CORS }
      )
    }

    // Insert quote
    const { data: quote, error: qErr } = await supabase
      .from('quotes')
      .insert({
        lead_id:      lead.id,
        quote_number: (data.ref as string).trim(),
        status:       'sent',
      })
      .select('id')
      .single()

    if (qErr) throw new Error(`Quote insert failed: ${qErr.message}`)

    // Insert line items
    const items = (data.items as Record<string, unknown>[]) || []
    const itemRows = items
      .filter(item => !item.isOr)
      .map((item, idx) => ({
        quote_id:     quote.id,
        service_type: 'custom',
        description:  (item.desc as string) || '',
        subdesc:      (item.subdesc as string) || '',
        pricing_type: item.type === 'm2' ? 'm2' : item.type === 'flat' ? 'flat' : 'tbc',
        quantity:     1,
        unit_price:   item.type === 'flat' ? parseFloat((item.flatPrice as string) || '0') : 0,
        m2:           item.m2 ? parseFloat(item.m2 as string) : null,
        price_per_m2: item.pricePerM2 ? parseFloat(item.pricePerM2 as string) : null,
        is_or:        false,
        is_optional:  !!(item.optional),
        sort_order:   idx,
      }))

    if (itemRows.length > 0) {
      await supabase.from('quote_items').insert(itemRows)
    }

    return NextResponse.json(
      { success: true, lead_id: lead.id, quote_id: quote.id, lead_created: lead.created },
      { headers: CORS }
    )
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: msg }, { status: 500, headers: CORS })
  }
}

// ── Invoice save ────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function saveInvoice(supabase: any, data: Record<string, unknown>) {
  try {
    const lead = await findOrCreateLead(supabase, data as Parameters<typeof findOrCreateLead>[1], 'Invoiced')

    // Duplicate check
    const { data: existing } = await supabase
      .from('invoices')
      .select('id')
      .eq('invoice_number', data.ref)
      .maybeSingle()

    if (existing?.id) {
      return NextResponse.json(
        { success: true, lead_id: lead.id, invoice_id: existing.id, duplicate: true },
        { headers: CORS }
      )
    }

    // Try to link to existing quote
    let quoteId: string | null = null
    if (data.quoteRef) {
      const { data: q } = await supabase
        .from('quotes')
        .select('id')
        .eq('quote_number', (data.quoteRef as string).trim())
        .maybeSingle()
      quoteId = q?.id || null
      if (quoteId) {
        await supabase.from('quotes').update({ status: 'accepted' }).eq('id', quoteId)
      }
    }

    // Insert invoice
    const { data: invoice, error: iErr } = await supabase
      .from('invoices')
      .insert({
        lead_id:        lead.id,
        quote_id:       quoteId,
        invoice_number: (data.ref as string).trim(),
        status:         'unpaid',
        price:          (data.total as number) ?? 0,
        tip:            0,
        notes:          null,
      })
      .select('id')
      .single()

    if (iErr) throw new Error(`Invoice insert failed: ${iErr.message}`)

    return NextResponse.json(
      { success: true, lead_id: lead.id, invoice_id: invoice.id, lead_created: lead.created },
      { headers: CORS }
    )
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: msg }, { status: 500, headers: CORS })
  }
}
