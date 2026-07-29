'use client'

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'

export type YoYDataPoint = {
  label: string
  thisYear: number
  lastYear: number
}

function CustomTooltip({ active, payload, label }: any) {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-brand-border rounded-xl px-3 py-2 shadow-sm text-sm">
        <div className="font-medium text-brand-dark mb-1">{label}</div>
        {payload.map((p: any) => (
          <div key={p.dataKey} className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.fill }} />
            <span className="text-brand-mid text-xs">{p.name}:</span>
            <span className="font-semibold">£{Number(p.value).toLocaleString('en-GB', { minimumFractionDigits: 0 })}</span>
          </div>
        ))}
      </div>
    )
  }
  return null
}

export default function YoYChart({ data, thisYearLabel, lastYearLabel }: {
  data: YoYDataPoint[]
  thisYearLabel: string
  lastYearLabel: string
}) {
  if (!data.length) {
    return <div className="h-40 flex items-center justify-center text-brand-mid text-sm">No data</div>
  }

  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barGap={2}>
        <CartesianGrid strokeDasharray="3 3" stroke="#dde3ed" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: '#4a4a5a' }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: '#4a4a5a' }}
          axisLine={false}
          tickLine={false}
          width={48}
          tickFormatter={v => `£${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f0f4f8' }} />
        <Legend
          wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
          formatter={(value) => value === 'thisYear' ? thisYearLabel : lastYearLabel}
        />
        <Bar dataKey="lastYear" name="lastYear" fill="#dde3ed" radius={[3, 3, 0, 0]} maxBarSize={20} />
        <Bar dataKey="thisYear" name="thisYear" fill="#2196C4" radius={[3, 3, 0, 0]} maxBarSize={20} />
      </BarChart>
    </ResponsiveContainer>
  )
}
