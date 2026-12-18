// Supabase Edge Function: quote-app-save
// Called by the standalone Quote App (and its "CRM" sync) to log quotes/invoices.
// Replaces the old Next.js route /api/quote-app/save.
//
// Secrets (Supabase → Edge Functions → Secrets): QUOTE_APP_API_KEY
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
}

function json(body: unknown, init: { status?: number; headers?: Record<string, string> } = {}) {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  })
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, { status: 405, headers: CORS })

  // ── Auth ─────────────────────────────────────────────────────────────────
  const authHeader = request.headers.get('Authorization')
  const expectedKey = Deno.env.get('QUOTE_APP_API_KEY')
  if (!expectedKey) {
    return json({ error: 'QUOTE_APP_API_KEY secret not set' }, { status: 500, headers: CORS })
  }
  if (!authHeader || authHeader !== `Bearer ${expectedKey}`) {
    return json({ error: 'Unauthorized' }, { status: 401, headers: CORS })
  }

  // ── Supabase (service role — bypasses RLS) ────────────────────────────────
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  let body: { type?: string; data?: Record<string, unknown> }
  try { body = await request.json() } catch { return json({ error: 'Invalid JSON' }, { status: 400, headers: CORS }) }
  const { type, data } = body

  if (type === 'quote' && data) return saveQuote(supabase, data)
  if (type === 'invoice' && data) return saveInvoice(supabase, data)
  if (type === 'ping') return json({ ok: true }, { headers: CORS })

  return json({ error: 'Invalid type' }, { status: 400, headers: CORS })
})

// ── Helpers ────────────────────────────────────────────────────────────────

type LeadInput = {
  customerName: string
  addr1?: string
  addr2?: string
  postcode?: string
  customerEmail?: string
}

function parseDate(ddmmyy: string): string | null {
  // Convert DD/MM/YYYY → YYYY-MM-DD for Supabase
  if (!ddmmyy) return null
  const parts = ddmmyy.split('/')
  if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`
  return null
}

// deno-lint-ignore no-explicit-any
async function findOrCreateLead(
  supabase: any,
  data: LeadInput,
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

// deno-lint-ignore no-explicit-any
async function saveQuote(supabase: any, data: Record<string, unknown>) {
  try {
    const lead = await findOrCreateLead(supabase, data as unknown as LeadInput, 'Quoted')

    // Duplicate check
    const { data: existing } = await supabase
      .from('quotes')
      .select('id')
      .eq('quote_number', data.ref)
      .maybeSingle()

    if (existing?.id) {
      return json(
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

    return json(
      { success: true, lead_id: lead.id, quote_id: quote.id, lead_created: lead.created },
      { headers: CORS }
    )
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return json({ error: msg }, { status: 500, headers: CORS })
  }
}

// ── Invoice save ────────────────────────────────────────────────────────────

// deno-lint-ignore no-explicit-any
async function saveInvoice(supabase: any, data: Record<string, unknown>) {
  try {
    const lead = await findOrCreateLead(supabase, data as unknown as LeadInput, 'Invoiced')

    // Duplicate check
    const { data: existing } = await supabase
      .from('invoices')
      .select('id')
      .eq('invoice_number', data.ref)
      .maybeSingle()

    if (existing?.id) {
      return json(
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

    return json(
      { success: true, lead_id: lead.id, invoice_id: invoice.id, lead_created: lead.created },
      { headers: CORS }
    )
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return json({ error: msg }, { status: 500, headers: CORS })
  }
}
