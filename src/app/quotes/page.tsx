'use client'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useAsync, Loading, NotFound } from '@/lib/data'
import Link from 'next/link'
import { quoteHref } from '@/lib/routes'

const STATUS_COLORS: Record<string, string> = {
  draft:    'bg-gray-100 text-gray-600',
  sent:     'bg-blue-100 text-blue-800',
  accepted: 'bg-green-100 text-green-800',
  declined: 'bg-red-100 text-red-800',
}

export default function QuotesPage() {
  return <Suspense fallback={<Loading />}><Quotes /></Suspense>
}

function Quotes() {
  const searchParams = useSearchParams()
  const status = searchParams.get('status') ?? ''

  const { data: quotes, loading } = useAsync(async () => {
    const supabase = createClient()
    let query = supabase
      .from('quotes')
      .select('id, quote_number, status, created_at, leads(id, name, town)')
      .order('created_at', { ascending: false })

    if (['draft','sent','accepted','declined'].includes(status)) {
      query = query.eq('status', status)
    }
    const { data } = await query
    return data ?? []
  }, [status])

  if (loading) return <Loading />

  return (
    <>
      <div className="flex items-center gap-3 mb-4">
        <h1 className="text-lg font-semibold flex-1">Quotes</h1>
        <Link href="/quotes/new" className="btn btn-primary btn-sm">+ New</Link>
      </div>

      {/* Status filter */}
      <div className="flex gap-1.5 mb-4 flex-wrap">
        {(['', 'draft', 'sent', 'accepted', 'declined'] as const).map(s => (
          <Link key={s} href={s ? `/quotes?status=${s}` : '/quotes'}
            className={`badge no-underline transition-colors ${
              status === s
                ? s ? STATUS_COLORS[s] : 'bg-teal text-white'
                : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
            }`}>
            {s || 'All'}
          </Link>
        ))}
      </div>

      <div className="card">
        {quotes && quotes.length > 0 ? (
          quotes.map(q => {
            const lead = q.leads as unknown as { id: string; name: string; town: string } | null
            return (
              <Link key={q.id} href={quoteHref(q.id)} className="list-row">
                <div className="flex-1">
                  <div className="font-medium text-sm">{q.quote_number}</div>
                  {lead && (
                    <div className="text-xs text-brand-mid">
                      {lead.name}{lead.town ? `, ${lead.town}` : ''}
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1 ml-3">
                  <span className={`badge ${STATUS_COLORS[q.status]}`}>{q.status}</span>
                  <span className="text-[11px] text-brand-mid">
                    {new Date(q.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                </div>
              </Link>
            )
          })
        ) : (
          <div className="p-8 text-center text-sm text-brand-mid">
            No quotes{status ? ` with status "${status}"` : ''}.
          </div>
        )}
      </div>
    </>
  )
}
