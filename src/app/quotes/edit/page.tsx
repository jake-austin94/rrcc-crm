'use client'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient, BASE } from '@/lib/supabase'
import { useAsync, Loading, NotFound } from '@/lib/data'
import { quoteHref } from '@/lib/routes'

// Quote editing opens the standalone quote generator pre-filled with the
// customer's details, preserving its exact format.
export default function EditQuotePage() {
  return <Suspense fallback={<Loading />}><EditQuote /></Suspense>
}

function EditQuote() {
  const id = useSearchParams().get('id') ?? ''
  const { data: quote, loading } = useAsync(async () => {
    const { data } = await createClient()
      .from('quotes')
      .select('*, leads(name, email, address, town, postcode)')
      .eq('id', id)
      .maybeSingle()
    return data
  }, [id])

  if (loading) return <Loading />
  if (!quote) return <NotFound what="Quote" />
  const lead = quote.leads as { name: string; email: string; address: string; town: string; postcode: string } | null

  const params_ = new URLSearchParams({
    name:     lead?.name     ?? '',
    email:    lead?.email    ?? '',
    addr1:    lead?.address  ?? '',
    addr2:    lead?.town     ?? '',
    postcode: lead?.postcode ?? '',
    ref:      quote.quote_number,
  })

  return (
    <div className="text-center py-12">
      <p className="text-brand-mid text-sm mb-4">Open the quote generator with this customer pre-filled.</p>
      <a
        href={`${BASE}/quote-generator.html?${params_.toString()}`}
        className="btn btn-primary btn-lg"
        target="_blank"
      >
        Open Quote Generator
      </a>
      <div className="mt-4">
        <Link href={quoteHref(id)} className="text-xs text-brand-mid hover:underline">
          ← Back to quote
        </Link>
      </div>
    </div>
  )
}
