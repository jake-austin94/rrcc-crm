'use client'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useAsync, Loading, NotFound } from '@/lib/data'
import Link from 'next/link'
import { PROGRESS_COLORS, PROGRESS_STAGES, type Progress } from '@/types'
import { leadHref } from '@/lib/routes'

export default function LeadsPage() {
  return <Suspense fallback={<Loading />}><Leads /></Suspense>
}

function Leads() {
  const searchParams = useSearchParams()
  const search   = searchParams.get('q')?.trim() ?? ''
  const progress = searchParams.get('progress') ?? ''

  const { data: leads, loading } = useAsync(async () => {
    const supabase = createClient()
    let query = supabase.from('leads').select('id,name,town,postcode,phone,progress,job_type,created_at').order('created_at', { ascending: false })

    if (progress && PROGRESS_STAGES.includes(progress as Progress)) {
      query = query.eq('progress', progress)
    }
    if (search) {
      query = query.or(`name.ilike.%${search}%,town.ilike.%${search}%,postcode.ilike.%${search}%,phone.ilike.%${search}%`)
    }
    const { data } = await query
    return data ?? []
  }, [search, progress])

  if (loading) return <Loading />

  return (
    <>
      <div className="flex items-center gap-3 mb-4">
        <h1 className="text-lg font-semibold flex-1">Leads</h1>
        <Link href="/leads/new" className="btn btn-primary btn-sm">+ New</Link>
      </div>

      {/* Search + filter */}
      <form className="card mb-4 p-3 flex gap-2" method="get">
        <input
          name="q"
          defaultValue={search}
          placeholder="Search name, town, postcode, phone…"
          className="flex-1 px-3 py-2 border border-brand-border rounded-xl text-sm
                     focus:outline-none focus:border-teal focus:ring-2 focus:ring-teal/10"
        />
        <button type="submit" className="btn btn-primary btn-sm">Search</button>
      </form>

      {/* Stage filter chips */}
      <div className="flex flex-wrap gap-1.5 mb-4">
        <Link href="/leads"
          className={`badge no-underline ${!progress ? 'bg-teal text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
          All
        </Link>
        {PROGRESS_STAGES.map(s => (
          <Link key={s} href={`/leads?progress=${encodeURIComponent(s)}`}
            className={`badge no-underline transition-colors ${
              progress === s
                ? PROGRESS_COLORS[s]
                : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
            }`}>
            {s}
          </Link>
        ))}
      </div>

      {/* List */}
      <div className="card">
        {leads && leads.length > 0 ? (
          leads.map(lead => (
            <Link key={lead.id} href={leadHref(lead.id)} className="list-row">
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm">{lead.name}</div>
                <div className="text-xs text-brand-mid truncate">
                  {[lead.town, lead.postcode].filter(Boolean).join(', ')}
                  {lead.phone && <span className="ml-2">{lead.phone}</span>}
                </div>
                {lead.job_type && (
                  <div className="text-xs text-brand-mid truncate mt-0.5">{lead.job_type}</div>
                )}
              </div>
              <div className="ml-3 flex flex-col items-end gap-1 flex-shrink-0">
                <span className={`badge ${PROGRESS_COLORS[lead.progress as Progress] ?? 'bg-gray-100 text-gray-600'}`}>
                  {lead.progress}
                </span>
                <span className="text-[11px] text-brand-mid">
                  {new Date(lead.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                </span>
              </div>
            </Link>
          ))
        ) : (
          <div className="p-8 text-center text-brand-mid text-sm">
            {search || progress ? 'No leads match your filters.' : 'No leads yet.'}
          </div>
        )}
      </div>
    </>
  )
}
