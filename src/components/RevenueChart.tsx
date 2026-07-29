'use client'

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

export type ChartDataPoint = {
  label: string   // "Jan '25", "Feb '25", or "1", "2", ... for daily
  revenue: number
}

function CustomTooltip({ active, payload, label }: any) {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-brand-border rounded-xl px-3 py-2 shadow-sm text-sm">
        <div className="font-medium text-brand-dark">{label}</div>
        <div className="text-teal font-semibold">
          £{Number(payload[0].value).toLocaleString('en-GB', { minimumFractionDigits: 0 })}
        </div>
      </div>
    )
  }
  return null
}

export default function RevenueChart({ data }: { data: ChartDataPoint[] }) {
  const hasData = data.some(d => d.revenue > 0)

  if (!hasData) {
    return (
      <div className="h-40 flex items-center justify-center text-brand-mid text-sm">
        No paid invoices in this period.
      </div>
    )
  }

  // For large datasets, only show every nth X-axis label to avoid crowding
  const tickInterval = data.length > 18 ? Math.ceil(data.length / 12) - 1 : 0

  return (
    <ResponsiveContainer width="100%" height={160}>
      <AreaChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#2196C4" stopOpacity={0.18} />
            <stop offset="95%" stopColor="#2196C4" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#dde3ed" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: '#4a4a5a' }}
          axisLine={false}
          tickLine={false}
          interval={tickInterval}
        />
        <YAxis
          tick={{ fontSize: 11, fill: '#4a4a5a' }}
          axisLine={false}
          tickLine={false}
          width={48}
          tickFormatter={(v) => `£${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
        />
        <Tooltip
          content={<CustomTooltip />}
          cursor={{ stroke: '#2196C4', strokeWidth: 1, strokeDasharray: '4 2' }}
        />
        <Area
          type="monotone"
          dataKey="revenue"
          stroke="#2196C4"
          strokeWidth={2}
          fill="url(#revenueGrad)"
          dot={false}
          activeDot={{ r: 4, fill: '#2196C4', strokeWidth: 0 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
