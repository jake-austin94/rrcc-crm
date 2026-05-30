import { createServerSupabaseClient } from '@/lib/supabase-server'
import Link from 'next/link'
import { PROGRESS_COLORS, type Progress } from '@/types'

export default async function Dashboard() {
  const supabase = await createServerSupabaseClient()

  // Fetch stats in parallel
  const [
    { count: totalLeads },
    { count: totalQuotes },
    { count: sentQuotes },
    { count: paidJobs },
    { data: recentLeads },
    { data: pipeline },
    { data: revenueRows },
  ] = await Promise.all([
    supabase.from('leads').select('*', { count: 'exact', head: true }),
    supabase.from('quotes').select('*', { count: 'exact', head: true }),
    supabase.from('quotes').select('*', { count: 'exact', head: true }).eq('status', 'sent'),
    supabase.from('leads').select('*', { count: 'exact', head: true }).eq('progress', 'Paid'),
    supabase.from('leads').select('id,name,town,progress,created_at').order('created_at', { ascending: false }).limit(8),
    supabase.from('pipeline_summary').select('progress,total'),
    supabase.from('invoices').select('price,tip').eq('status', 'paid'),
  ])

  const revenue = (revenueRows || []).reduce((sum, r) => sum + Number(r.price) + Number(r.tip), 0)

  const statCards = [
    { label: 'Total Leads', value: totalLeads ?? 0, href: '/leads', color: 'text-teal' },
    { label: 'Quotes Sent', value: sentQuotes ?? 0, href: '/quotes?status=sent', color: 'text-orange-500' },
    { label: 'Jobs Done', value: paidJobs ?? 0, href: '/leads?progress=Paid', color: 'text-green-600' },
    { label: 'Revenue', value: `£${revenue.toLocaleString('en-GB', { minimumFractionDigits: 0 })}`, href: '/invoices', color: 'text-purple-600' },
  ]

  return (
    <>
      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        {statCards.map(s => (
          <Link key={s.label} href={s.href}
            className="card p-4 text-center hover:border-teal transition-colors no-underline text-brand-dark">
            <div className={`text-3xl font-semibold mb-1 ${s.color}`}>{s.value}</div>
            <div className="text-xs text-brand-mid">{s.label}</div>
          </Link>
        ))}
      </div>

      {/* Pipeline summary */}
      {pipeline && pipeline.length > 0 && (
        <div className="card mb-5">
          <div className="card-header">Pipeline</div>
          <div className="p-4 flex flex-wrap gap-2">
            {pipeline.map(p => (
              <Link key={p.progress} href={`/leads?progress=${encodeURIComponent(p.progress)}`}
                className={`badge no-underline ${PROGRESS_COLORS[p.progress as Progress] ?? 'bg-gray-100 text-gray-600'}`}>
                {p.progress} ({p.total})
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Recent leads */}
      <div className="card mb-5">
        <div className="card-header">
          <span>Recent Leads</span>
          <Link href="/leads/new" className="btn btn-primary btn-sm">+ New Lead</Link>
        </div>
        {recentLeads && recentLeads.length > 0 ? (
          recentLeads.map(lead => (
            <Link key={lead.id} href={`/leads/${lead.id}`} className="list-row">
              <div className="flex-1 min-w-0">
                <span className="font-medium text-sm">{lead.name}</span>
                {lead.town && <span className="text-brand-mid text-xs ml-2">{lead.town}</span>}
              </div>
              <span className={`badge ml-2 flex-shrink-0 ${PROGRESS_COLORS[lead.progress as Progress] ?? 'bg-gray-100 text-gray-600'}`}>
                {lead.progress}
              </span>
            </Link>
          ))
        ) : (
          <div className="p-8 text-center text-brand-mid text-sm">
            No leads yet. <Link href="/leads/new" className="text-teal">Add your first one.</Link>
          </div>
        )}
        {(totalLeads ?? 0) > 8 && (
          <Link href="/leads" className="block text-center text-xs text-teal py-3 border-t border-brand-border">
            View all {totalLeads} leads →
          </Link>
        )}
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3">
        <Link href="/leads/new" className="btn btn-primary btn-lg justify-center">+ New Lead</Link>
        <Link href="/quotes/new" className="btn btn-outline btn-lg justify-center">+ New Quote</Link>
      </div>
    </>
  )
}
