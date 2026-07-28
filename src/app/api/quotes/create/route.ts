import { createServerSupabaseClient } from '@/lib/supabase-server'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(new URL('/login', request.url))

  const formData = await request.formData()
  const lead_id      = formData.get('lead_id') as string
  const quote_number = formData.get('quote_number') as string
  const notes        = formData.get('notes') as string
  const price        = parseFloat(formData.get('price') as string)
  const status       = (formData.get('status') as string) || 'draft'

  if (!quote_number) {
    return NextResponse.redirect(new URL('/quotes/new', request.url))
  }

  const { data, error } = await supabase.from('quotes').insert({
    lead_id:      lead_id || null,
    quote_number: quote_number.trim(),
    status,
    notes:        notes || null,
  }).select('id').single()

  if (error) {
    console.error(error)
    return NextResponse.redirect(new URL('/quotes', request.url))
  }

  // Store price as a single line item if provided
  if (!isNaN(price) && price > 0) {
    await supabase.from('quote_items').insert({
      quote_id:     data.id,
      service_type: 'custom',
      description:  notes || 'Quote',
      subdesc:      '',
      pricing_type: 'flat',
      quantity:     1,
      unit_price:   price,
    })
  }

  // Move lead to Quoted
  if (lead_id) {
    await supabase.from('leads').update({ progress: 'Quoted' }).eq('id', lead_id)
  }

  return NextResponse.redirect(new URL(`/quotes/${data.id}`, request.url))
}
