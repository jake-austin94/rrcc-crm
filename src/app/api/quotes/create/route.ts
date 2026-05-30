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

  if (!quote_number) {
    return NextResponse.redirect(new URL('/quotes/new', request.url))
  }

  const { data, error } = await supabase.from('quotes').insert({
    lead_id:      lead_id || null,
    quote_number: quote_number.trim(),
    status:       'draft',
    notes:        notes || null,
  }).select('id').single()

  if (error) {
    console.error(error)
    return NextResponse.redirect(new URL('/quotes', request.url))
  }

  // Move lead to Quoted
  if (lead_id) {
    await supabase.from('leads').update({ progress: 'Quoted' }).eq('id', lead_id)
  }

  return NextResponse.redirect(new URL(`/quotes/${data.id}`, request.url))
}
