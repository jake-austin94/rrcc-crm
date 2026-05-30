import { createServerSupabaseClient } from '@/lib/supabase-server'
import { notFound } from 'next/navigation'
import Link from 'next/link'

// Quote editing redirects to the standalone quote generator
// pre-filled with the customer's details, preserving its exact format.
export default async function EditQuotePage({ params }: { params: { id: string } }) {
  const supabase = await createServerSupabaseClient()
  const { data: quote } = await supabase
    .from('quotes')
    .select('*, leads(name, email, address, town, postcode)')
    .eq('id', params.id)
    .single()

  if (!quote) notFound()
  const lead = quote.leads as { name: string; email: string; address: string; town: string; postcode: string } | null

  const params_ = new URLSearchParams({
    name:     lead?.name     ?? '',
    email:    lead?.email    ?? '',
    addr1:    lead?.address  ?? '',
    addr2:    lead?.town     ?? '',
    postcode: lead?.postcode ?? '',
    ref:      quote.quote_number,
  })

  // Redirect to the standalone quote generator with pre-filled params
  return (
    <div className="text-center py-12">
      <p className="text-brand-mid text-sm mb-4">Opening quote generator…</p>
      <a
        href={`/quote-generator.html?${params_.toString()}`}
        className="btn btn-primary btn-lg"
        target="_blank"
      >
        Open Quote Generator
      </a>
      <div className="mt-4">
        <Link href={`/quotes/${params.id}`} className="text-xs text-brand-mid hover:underline">
          ← Back to quote
        </Link>
      </div>
      <script dangerouslySetInnerHTML={{
        __html: `window.location.href = '/quote-generator.html?${params_.toString()}';`
      }} />
    </div>
  )
}
