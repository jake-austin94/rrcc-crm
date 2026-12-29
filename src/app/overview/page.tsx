'use client'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useAsync, Loading, NotFound } from '@/lib/data'
import Link from 'next/link'
import { PROGRESS_COLORS, type Progress } from '@/types'
import RevenueChart, { type ChartDataPoint } from '@/components/RevenueChart'
import PeriodSelect from '@/components/PeriodSelect'
import { leadHref } from '@/lib/routes'

type Period = 'tax-year' | 'this-month' | '3-months' | '6-months' | 'ytd' | 'all-time'

function getDateRange(period: Period): { start: string | null; granularity: 'day' | 'month' } {
  const now = new Date()
  const todayStr = now.toISOString().split('T')[0]

  switch (period) {
    case 'this-month':
      return {
        start: new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0],
        granularity: 'day',
      }
    case '3-months': {
      const d = new Date(now); d.setMonth(d.getMonth() - 3)
      return { start: d.toISOString().split('T')[0], granularity: 'month' }
    }
    case '6-months': {
      const d = new Date(now); d.setMonth(d.getMonth() - 6)
      return { start: d.toISOString().split('T')[0], granularity: 'month' }
    }
    case 'ytd':
      return { start: `${now.getFullYear()}-01-01`, granularity: 'month' }
    case 'all-time':
      return { start: null, granularity: 'month' }
    case 'tax-year':
    default: {
      const isBefore6April = now.getMonth() < 3 || (now.getMonth() === 3 && now.getDate() < 6)
      const taxYear = isBefore6April ? now.getFullYear() - 1 : now.getFullYear()
      return { start: `${taxYear}-04-06`, granularity: 'month' }
    }
  }
}

type InvoiceRow = {
  invoice_date: string | null
  price: number
  tip: number
}

function buildChartData(rows: InvoiceRow[], start: string | null, granularity: 'day' | 'month'): ChartDataPoint[] {
  const now = new Date()

  if (granularity === 'day') {
    // Daily buckets for the current month
    const daysToShow = now.getDate()
    const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const buckets = Array.from({ length: daysToShow }, (_, i) => ({
      label: String(i + 1),
      revenue: 0,
      key: `${yearMonth}-${String(i + 1).padStart(2, '0')}`,
    }))
    for (const row of rows) {
      if (!row.invoice_date) continue
      const b = buckets.find(bk => bk.key === row.invoice_date!.slice(0, 10))
      if (b) b.revenue += Number(row.price) + Number(row.tip)
    }
    return buckets
  }

  // Monthly buckets
  const startDate: Date = start
    ? (() => { const d = new Date(start); return new Date(d.getFullYear(), d.getMonth(), 1) })()
    : (() => {
        const withDates = rows.filter(r => r.invoice_date)
        if (!withDates.length) return new Date(now.getFullYear(), now.getMonth(), 1)
        const earliest = Math.min(...withDates.map(r => new Date(r.invoice_date!).getTime()))
        const d = new Date(earliest)
        return new Date(d.getFullYear(), d.getMonth(), 1)
      })()

  const endDate = new Date(now.getFullYear(), now.getMonth(), 1)
  const buckets: (ChartDataPoint & { key: string })[] = []
  const cur = new Date(startDate)
  while (cur <= endDate) {
    buckets.push({
      label: cur.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }),
      revenue: 0,
      key: `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}`,
    })
    cur.setMonth(cur.getMonth() + 1)
  }
  for (const row of rows) {
    if (!row.invoice_date) continue
    const key = row.invoice_date.slice(0, 7)
    const b = buckets.find(bk => bk.key === key)
    if (b) b.revenue += Number(row.price) + Number(row.tip)
  }
  return buckets
}

export default function DashboardPage() {
  return <Suspense fallback={<Loading />}><Dashboard /></Suspense>
}

function Dashboard() {
  const searchParams = useSearchParams()
  const period = (searchParams.get('period') ?? 'tax-year') as Period
  const { start, granularity } = getDateRange(period)

  const { data } = useAsync(async () => {
  const supabase = createClient()

  // Build period-filtered queries
  let leadsQ = supabase.from('leads').select('*', { count: 'exact', head: true })
  if (start) leadsQ = leadsQ.gte('created_at', start)

  let quotesQ = supabase.from('quotes').select('*', { count: 'exact', head: true }).eq('status', 'sent')
  if (start) quotesQ = quotesQ.gte('created_at', start)

  // Jobs done = paid invoices in period (date_paid is more reliable than lead updated_at)
  let jobsQ = supabase.from('invoices').select('*', { count: 'exact', head: true }).eq('status', 'paid')
  if (start) jobsQ = jobsQ.gte('date_paid', start)

  let chartQ = supabase
    .from('invoices')
    .select('total_paid, price, tip, date_paid, invoice_number, leads(id, name, town)')
    .eq('status', 'paid')
    .not('date_paid', 'is', null)
    .order('date_paid', { ascending: false })
  if (start) chartQ = chartQ.gte('date_paid', start)

  // Chart = everything invoiced in the period (paid or not), by invoice date
  let invoicedQ = supabase.from('invoices').select('price, tip, invoice_date')
  if (start) invoicedQ = invoicedQ.gte('invoice_date', start)

  const [
    { count: totalLeads },
    { count: sentQuotes },
    { count: paidJobs },
    { data: recentLeads },
    { data: pipeline },
    { data: chartRows },
    { data: invoicedRows },
  ] = await Promise.all([
    leadsQ,
    quotesQ,
    jobsQ,
    supabase.from('leads').select('id,name,town,progress,created_at').order('created_at', { ascending: false }).limit(8),
    supabase.from('pipeline_summary').select('progress,total'),
    chartQ,
    invoicedQ,
  ])
  return { totalLeads, sentQuotes, paidJobs, recentLeads, pipeline, chartRows, invoicedRows }
  }, [period])

  if (!data) return <Loading />
  const { totalLeads, sentQuotes, paidJobs, recentLeads, pipeline, chartRows, invoicedRows } = data

  // Revenue = everything invoiced in the period (matches the chart)
  const revenue = (invoicedRows ?? []).reduce(
    (sum, r) => sum + Number(r.price) + Number(r.tip),
    0
  )
  const chartData = buildChartData(invoicedRows ?? [], start, granularity)

  const statCards = [
    { label: 'Leads',       value: totalLeads ?? 0,  href: '/leads',              color: 'text-teal' },
    { label: 'Quotes Sent', value: sentQuotes ?? 0,  href: '/quotes?status=sent', color: 'text-orange-500' },
    { label: 'Jobs Done',   value: paidJobs ?? 0,    href: '/invoices?status=paid', color: 'text-green-600' },
    { label: 'Invoiced',
      value: `£${revenue.toLocaleString('en-GB', { minimumFractionDigits: 0 })}`,
      href: '/invoices',
      color: 'text-purple-600',
    },
  ]

  return (
    <>
      {/* Period filter header */}
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm font-semibold text-brand-mid">Overview</span>
        <PeriodSelect current={period} />
      </div>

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

      {/* Revenue chart */}
      <div className="card mb-5">
        <div className="card-header">Invoiced</div>
        <div className="px-2 pt-4 pb-2">
          <RevenueChart data={chartData} />
        </div>
      </div>

      {/* Paid jobs list */}
      {(chartRows ?? []).length > 0 && (
        <div className="card mb-5">
          <div className="card-header">Paid Jobs</div>
          {(chartRows ?? []).map((inv, i) => {
            const lead = inv.leads as any
            const amount = Number(inv.total_paid ?? (Number(inv.price) + Number(inv.tip)))
            const date = inv.date_paid
              ? new Date(inv.date_paid).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
              : ''
            return (
              <div key={i} className="list-row">
                <div className="flex-1 min-w-0">
                  <span className="font-medium text-sm">
                    {lead ? (
                      <Link href={leadHref(lead.id)} className="hover:text-teal transition-colors">
                        {lead.name}
                      </Link>
                    ) : '—'}
                  </span>
                  {lead?.town && <span className="text-brand-mid text-xs ml-2">{lead.town}</span>}
                </div>
                <div className="flex flex-col items-end ml-3 flex-shrink-0">
                  <span className="text-sm font-semibold text-green-600">
                    £{amount.toLocaleString('en-GB', { minimumFractionDigits: 2 })}
                  </span>
                  <span className="text-[11px] text-brand-mid">{date}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}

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
            <Link key={lead.id} href={leadHref(lead.id)} className="list-row">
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
        <Link href="/leads" className="block text-center text-xs text-teal py-3 border-t border-brand-border">
          View all leads →
        </Link>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3">
        <Link href="/leads/new" className="btn btn-primary btn-lg justify-center">+ New Lead</Link>
        <Link href="/quotes/new" className="btn btn-outline btn-lg justify-center">+ New Quote</Link>
      </div>
    </>
  )
}
