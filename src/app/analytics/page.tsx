'use client'
import { createClient } from '@/lib/supabase'
import { useAsync, Loading } from '@/lib/data'
import RevenueChart from '@/components/RevenueChart'
import BarChartWidget from '@/components/BarChartWidget'
import YoYChart from '@/components/YoYChart'
import type { ChartDataPoint } from '@/components/RevenueChart'

function getTaxYearStart(offset = 0) {
  const now = new Date()
  const isBefore6April = now.getMonth() < 3 || (now.getMonth() === 3 && now.getDate() < 6)
  const taxYear = (isBefore6April ? now.getFullYear() - 1 : now.getFullYear()) - offset
  return `${taxYear}-04-06`
}

function fmt(n: number) {
  return `£${n.toLocaleString('en-GB', { minimumFractionDigits: 0 })}`
}

// Supabase FK joins can return an array or a single object at runtime.
// This helper normalises to a single object or null.
function getLead(inv: any): any | null {
  const l = inv?.leads
  if (!l) return null
  if (Array.isArray(l)) return l[0] ?? null
  return l
}

const FUNNEL_ORDER = [
  'New Enquiry', 'Requested Photos', 'Site Visit Booked', 'Assessment Booked',
  'Quoted', 'Chased', 'Booked', 'Invoiced', 'Paid',
]
const FUNNEL_COLORS: Record<string, string> = {
  'New Enquiry':       'bg-blue-400',
  'Requested Photos':  'bg-purple-400',
  'Site Visit Booked': 'bg-indigo-400',
  'Assessment Booked': 'bg-violet-400',
  'Quoted':            'bg-yellow-400',
  'Chased':            'bg-orange-400',
  'Booked':            'bg-teal-400',
  'Invoiced':          'bg-cyan-400',
  'Paid':              'bg-green-500',
}

export default function AnalyticsPage() {
  const taxYearStart     = getTaxYearStart(0)
  const prevTaxYearStart = getTaxYearStart(1)
  const now = new Date()

  const { data } = useAsync(async () => {
  const supabase = createClient()
  return Promise.all([
    supabase
      .from('invoices')
      .select('total_paid, price, tip, date_paid, payment_method, leads(job_type, town)')
      .eq('status', 'paid')
      .not('date_paid', 'is', null),
    supabase
      .from('leads')
      .select('progress, contact_method, created_at'),
    supabase
      .from('invoices')
      .select('total_paid, price, tip, status')
      .in('status', ['unpaid', 'overdue']),
    supabase
      .from('invoices')
      .select('total_paid, price, tip, date_paid')
      .eq('status', 'paid')
      .not('date_paid', 'is', null)
      .gte('date_paid', taxYearStart),
    supabase
      .from('invoices')
      .select('total_paid, price, tip, date_paid')
      .eq('status', 'paid')
      .not('date_paid', 'is', null)
      .gte('date_paid', prevTaxYearStart)
      .lt('date_paid', taxYearStart),
  ])
  }, [])

  if (!data) return <Loading />
  const [
    { data: paidInvoices },
    { data: allLeads },
    { data: outstanding },
    { data: thisYearPaid },
    { data: lastYearPaid },
  ] = data

  const invVal = (r: any) => Number(r?.total_paid ?? (Number(r?.price ?? 0) + Number(r?.tip ?? 0)))

  // ── KPI summary ──────────────────────────────────────────────────────────
  const safePaid       = paidInvoices ?? []
  const safeLeads      = allLeads ?? []
  const safeOutstanding = outstanding ?? []
  const safeThisYear   = thisYearPaid ?? []
  const safeLastYear   = lastYearPaid ?? []

  const totalRevAllTime  = safePaid.reduce((s, r) => s + invVal(r), 0)
  const totalRevThisYear = safeThisYear.reduce((s, r) => s + invVal(r), 0)
  const totalRevLastYear = safeLastYear.reduce((s, r) => s + invVal(r), 0)
  const avgJobValue      = safePaid.length ? totalRevAllTime / safePaid.length : 0
  const outstandingTotal = safeOutstanding.reduce((s, r) => s + invVal(r), 0)
  const totalLeads       = safeLeads.length
  const paidLeads        = safeLeads.filter(l => l.progress === 'Paid').length
  const conversionRate   = totalLeads ? Math.round((paidLeads / totalLeads) * 100) : 0
  const yoyChange        = totalRevLastYear ? Math.round(((totalRevThisYear - totalRevLastYear) / totalRevLastYear) * 100) : null

  // ── Last 12 months trend ─────────────────────────────────────────────────
  const monthlyTrend: (ChartDataPoint & { key: string })[] = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1)
    return {
      label: d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }),
      revenue: 0,
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
    }
  })
  for (const row of safePaid) {
    if (!row.date_paid) continue
    const b = monthlyTrend.find(m => m.key === row.date_paid!.slice(0, 7))
    if (b) b.revenue += invVal(row)
  }

  // ── Year-on-year ─────────────────────────────────────────────────────────
  const taxStart  = new Date(taxYearStart)
  const prevStart = new Date(prevTaxYearStart)

  type YoYEntry = {
    label: string
    thisYear: number
    lastYear: number
    thisKey: string
    lastKey: string
  }
  const yoyData: YoYEntry[] = []
  for (let i = 0; i < 12; i++) {
    const ty = new Date(taxStart.getFullYear(), taxStart.getMonth() + i, 1)
    const ly = new Date(prevStart.getFullYear(), prevStart.getMonth() + i, 1)
    if (ty > now) break
    yoyData.push({
      label:    ty.toLocaleDateString('en-GB', { month: 'short' }),
      thisYear: 0,
      lastYear: 0,
      thisKey:  `${ty.getFullYear()}-${String(ty.getMonth() + 1).padStart(2, '0')}`,
      lastKey:  `${ly.getFullYear()}-${String(ly.getMonth() + 1).padStart(2, '0')}`,
    })
  }
  for (const row of safeThisYear) {
    if (!row.date_paid) continue
    const b = yoyData.find(m => m.thisKey === row.date_paid!.slice(0, 7))
    if (b) b.thisYear += invVal(row)
  }
  for (const row of safeLastYear) {
    if (!row.date_paid) continue
    const b = yoyData.find(m => m.lastKey === row.date_paid!.slice(0, 7))
    if (b) b.lastYear += invVal(row)
  }

  // ── Conversion funnel ─────────────────────────────────────────────────────
  const progressCounts: Record<string, number> = {}
  for (const l of safeLeads) {
    const p = l.progress ?? 'Unknown'
    progressCounts[p] = (progressCounts[p] || 0) + 1
  }
  const funnelData = FUNNEL_ORDER
    .map(stage => ({ stage, count: progressCounts[stage] || 0 }))
    .filter(f => f.count > 0)
  const funnelMax = funnelData.length > 0 ? Math.max(...funnelData.map(f => f.count)) : 1

  // ── Job types ─────────────────────────────────────────────────────────────
  const jtMap: Record<string, { count: number; revenue: number }> = {}
  for (const inv of safePaid) {
    const lead = getLead(inv)
    const jt = lead?.job_type || 'Unknown'
    if (!jtMap[jt]) jtMap[jt] = { count: 0, revenue: 0 }
    jtMap[jt].count++
    jtMap[jt].revenue += invVal(inv)
  }
  const jobTypeRevenue = Object.entries(jtMap)
    .sort((a, b) => b[1].revenue - a[1].revenue)
    .slice(0, 10)
    .map(([name, { revenue }]) => ({ name, value: revenue }))
  const jobTypeCount = Object.entries(jtMap)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 10)
    .map(([name, { count }]) => ({ name, value: count }))

  // ── Geography ─────────────────────────────────────────────────────────────
  const townMap: Record<string, { count: number; revenue: number }> = {}
  for (const inv of safePaid) {
    const lead = getLead(inv)
    const town = lead?.town || 'Unknown'
    if (!townMap[town]) townMap[town] = { count: 0, revenue: 0 }
    townMap[town].count++
    townMap[town].revenue += invVal(inv)
  }
  const townRevenue = Object.entries(townMap)
    .sort((a, b) => b[1].revenue - a[1].revenue)
    .slice(0, 10)
    .map(([name, { count, revenue }]) => ({ name, value: revenue, count }))

  // ── Lead sources ─────────────────────────────────────────────────────────
  const srcMap: Record<string, { leads: number; paid: number }> = {}
  for (const l of safeLeads) {
    const src = l.contact_method || 'Unknown'
    if (!srcMap[src]) srcMap[src] = { leads: 0, paid: 0 }
    srcMap[src].leads++
    if (l.progress === 'Paid') srcMap[src].paid++
  }
  const sourceData = Object.entries(srcMap)
    .sort((a, b) => b[1].leads - a[1].leads)
    .map(([name, { leads, paid }]) => ({
      name,
      leads,
      paid,
      rate: leads ? Math.round((paid / leads) * 100) : 0,
    }))

  // ── Payment methods ───────────────────────────────────────────────────────
  const pmMap: Record<string, number> = {}
  for (const inv of safePaid) {
    const m = (inv as any).payment_method || 'Unknown'
    pmMap[m] = (pmMap[m] || 0) + invVal(inv)
  }
  const paymentData = Object.entries(pmMap)
    .sort((a, b) => b[1] - a[1])
    .map(([name, value]) => ({ name, value }))
  const paymentTotal = paymentData.reduce((s, p) => s + p.value, 0)

  // ── Tax year label ────────────────────────────────────────────────────────
  const taxYearLabel = (() => {
    const y = parseInt(taxYearStart.split('-')[0])
    return `${y}/${String(y + 1).slice(2)}`
  })()
  const prevTaxYearLabel = (() => {
    const y = parseInt(prevTaxYearStart.split('-')[0])
    return `${y}/${String(y + 1).slice(2)}`
  })()

  return (
    <>
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-lg font-semibold">Analytics</h1>
        <span className="text-xs text-brand-mid">All time unless noted</span>
      </div>

      {/* ── KPI Cards ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="card p-4 text-center">
          <div className="text-2xl font-semibold text-purple-600">{fmt(totalRevThisYear)}</div>
          <div className="text-xs text-brand-mid mt-0.5">Revenue {taxYearLabel}</div>
          {yoyChange !== null && (
            <div className={`text-xs mt-1 font-medium ${yoyChange >= 0 ? 'text-green-600' : 'text-red-500'}`}>
              {yoyChange >= 0 ? '▲' : '▼'} {Math.abs(yoyChange)}% vs last year
            </div>
          )}
        </div>
        <div className="card p-4 text-center">
          <div className="text-2xl font-semibold text-teal">{fmt(Math.round(avgJobValue))}</div>
          <div className="text-xs text-brand-mid mt-0.5">Avg Job Value</div>
          <div className="text-xs text-brand-mid mt-1">{safePaid.length} jobs total</div>
        </div>
        <div className="card p-4 text-center">
          <div className="text-2xl font-semibold text-green-600">{conversionRate}%</div>
          <div className="text-xs text-brand-mid mt-0.5">Lead Conversion</div>
          <div className="text-xs text-brand-mid mt-1">{paidLeads} of {totalLeads} leads</div>
        </div>
        <div className="card p-4 text-center">
          <div className={`text-2xl font-semibold ${outstandingTotal > 0 ? 'text-orange-500' : 'text-green-600'}`}>
            {fmt(outstandingTotal)}
          </div>
          <div className="text-xs text-brand-mid mt-0.5">Outstanding</div>
          <div className="text-xs text-brand-mid mt-1">{safeOutstanding.length} invoice{safeOutstanding.length !== 1 ? 's' : ''}</div>
        </div>
      </div>

      {/* ── Revenue Trend ─────────────────────────────────────────────── */}
      <div className="card mb-5">
        <div className="card-header">Revenue — Last 12 Months</div>
        <div className="px-2 pt-4 pb-2">
          <RevenueChart data={monthlyTrend} />
        </div>
      </div>

      {/* ── Year-on-Year ──────────────────────────────────────────────── */}
      <div className="card mb-5">
        <div className="card-header">Year-on-Year Comparison</div>
        <div className="px-3 pt-1 pb-1 flex items-center gap-4 text-xs text-brand-mid">
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-teal inline-block" />{taxYearLabel}</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-brand-border inline-block" />{prevTaxYearLabel}</span>
          <span className="ml-auto font-medium text-brand-dark">
            {yoyChange !== null && (
              <span className={yoyChange >= 0 ? 'text-green-600' : 'text-red-500'}>
                {yoyChange >= 0 ? '▲' : '▼'} {Math.abs(yoyChange)}% YoY
              </span>
            )}
          </span>
        </div>
        <div className="px-2 pb-2">
          <YoYChart data={yoyData} thisYearLabel={taxYearLabel} lastYearLabel={prevTaxYearLabel} />
        </div>
      </div>

      {/* ── Conversion Funnel ─────────────────────────────────────────── */}
      <div className="card mb-5">
        <div className="card-header">Lead Pipeline Funnel</div>
        <div className="p-4 space-y-2">
          {funnelData.length === 0 ? (
            <div className="text-sm text-brand-mid text-center py-4">No pipeline data yet</div>
          ) : (
            <>
              {funnelData.map(({ stage, count }) => (
                <div key={stage}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-brand-mid">{stage}</span>
                    <span className="font-medium text-brand-dark">
                      {count}{totalLeads > 0 && <span className="text-brand-mid font-normal"> ({Math.round((count / totalLeads) * 100)}%)</span>}
                    </span>
                  </div>
                  <div className="h-5 bg-brand-border/40 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${FUNNEL_COLORS[stage] ?? 'bg-gray-400'}`}
                      style={{ width: `${Math.max((count / funnelMax) * 100, 4)}%` }}
                    />
                  </div>
                </div>
              ))}
              <div className="pt-2 border-t border-brand-border mt-3">
                <div className="flex justify-between text-xs">
                  <span className="text-brand-mid font-medium">Overall conversion</span>
                  <span className="font-semibold text-green-600">{conversionRate}%</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Lead Sources ──────────────────────────────────────────────── */}
      {sourceData.length > 0 && (
        <div className="card mb-5">
          <div className="card-header">Lead Sources</div>
          <div className="divide-y divide-brand-border">
            <div className="grid grid-cols-4 px-4 py-2 text-[11px] font-medium text-brand-mid">
              <span>Source</span>
              <span className="text-right">Leads</span>
              <span className="text-right">Paid</span>
              <span className="text-right">Conv.</span>
            </div>
            {sourceData.map(({ name, leads, paid, rate }) => (
              <div key={name} className="grid grid-cols-4 px-4 py-2.5 text-sm">
                <span className="font-medium text-brand-dark truncate pr-2">{name}</span>
                <span className="text-right text-brand-mid">{leads}</span>
                <span className="text-right text-green-600 font-medium">{paid}</span>
                <span className={`text-right font-semibold ${rate >= 50 ? 'text-green-600' : rate >= 25 ? 'text-orange-500' : 'text-brand-mid'}`}>
                  {rate}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Job Types ─────────────────────────────────────────────────── */}
      {jobTypeRevenue.length > 0 && (
        <div className="card mb-5">
          <div className="card-header">Job Types by Revenue</div>
          <div className="px-2 pt-4 pb-2">
            <BarChartWidget
              data={jobTypeRevenue}
              color="#2196C4"
              formatter={fmt}
              height={Math.max(jobTypeRevenue.length * 34, 120)}
            />
          </div>
        </div>
      )}

      {jobTypeCount.length > 0 && (
        <div className="card mb-5">
          <div className="card-header">Job Types by Volume</div>
          <div className="px-2 pt-4 pb-2">
            <BarChartWidget
              data={jobTypeCount}
              color="#7c3aed"
              formatter={v => `${v} job${v !== 1 ? 's' : ''}`}
              height={Math.max(jobTypeCount.length * 34, 120)}
            />
          </div>
        </div>
      )}

      {/* ── Geography ─────────────────────────────────────────────────── */}
      {townRevenue.length > 0 && (
        <div className="card mb-5">
          <div className="card-header">Revenue by Town</div>
          <div className="divide-y divide-brand-border">
            {townRevenue.map(({ name, value, count }, i) => (
              <div key={name} className="flex items-center px-4 py-2.5 gap-3">
                <span className="text-xs text-brand-mid w-5 text-center">{i + 1}</span>
                <span className="flex-1 font-medium text-sm text-brand-dark">{name}</span>
                <span className="text-xs text-brand-mid">{count} job{count !== 1 ? 's' : ''}</span>
                <span className="font-semibold text-sm text-teal">{fmt(value)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Payment Methods ───────────────────────────────────────────── */}
      {paymentData.length > 0 && (
        <div className="card mb-5">
          <div className="card-header">Payment Methods</div>
          <div className="p-4 space-y-3">
            {paymentData.map(({ name, value }) => (
              <div key={name}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-brand-mid">{name}</span>
                  <span className="font-semibold">{fmt(value)} <span className="text-xs text-brand-mid font-normal">({paymentTotal ? Math.round((value / paymentTotal) * 100) : 0}%)</span></span>
                </div>
                <div className="h-2 bg-brand-border/40 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-teal rounded-full"
                    style={{ width: `${paymentTotal ? (value / paymentTotal) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── All-time summary ──────────────────────────────────────────── */}
      <div className="card mb-5 p-4">
        <div className="text-xs font-medium text-brand-mid mb-3">All-Time Summary</div>
        <div className="grid grid-cols-2 gap-y-3 text-sm">
          <span className="text-brand-mid">Total Revenue</span>
          <span className="text-right font-semibold">{fmt(totalRevAllTime)}</span>
          <span className="text-brand-mid">Jobs Completed</span>
          <span className="text-right font-semibold">{safePaid.length}</span>
          <span className="text-brand-mid">Total Leads</span>
          <span className="text-right font-semibold">{totalLeads}</span>
          <span className="text-brand-mid">Conversion Rate</span>
          <span className="text-right font-semibold text-green-600">{conversionRate}%</span>
        </div>
      </div>
    </>
  )
}
