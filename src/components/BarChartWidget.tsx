'use client'

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts'

export type BarDataPoint = {
  name: string
  value: number
  secondary?: number // optional second bar value
}

function CustomTooltip({ active, payload, label, formatter }: any) {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-brand-border rounded-xl px-3 py-2 shadow-sm text-sm">
        <div className="font-medium text-brand-dark mb-1">{label}</div>
        {payload.map((p: any) => (
          <div key={p.dataKey} style={{ color: p.fill || p.color }}>
            {formatter ? formatter(p.value) : p.value}
          </div>
        ))}
      </div>
    )
  }
  return null
}

export default function BarChartWidget({
  data,
  color = '#2196C4',
  formatter,
  height = 220,
  layout = 'vertical',
}: {
  data: BarDataPoint[]
  color?: string
  formatter?: (v: number) => string
  height?: number
  layout?: 'vertical' | 'horizontal'
}) {
  if (!data.length) {
    return <div className="h-40 flex items-center justify-center text-brand-mid text-sm">No data</div>
  }

  const fmt = formatter ?? ((v: number) => String(v))

  if (layout === 'vertical') {
    // Horizontal bars (category on Y axis)
    return (
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#dde3ed" horizontal={false} />
          <XAxis
            type="number"
            tick={{ fontSize: 11, fill: '#4a4a5a' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={fmt}
          />
          <YAxis
            type="category"
            dataKey="name"
            tick={{ fontSize: 11, fill: '#4a4a5a' }}
            axisLine={false}
            tickLine={false}
            width={90}
          />
          <Tooltip content={<CustomTooltip formatter={fmt} />} cursor={{ fill: '#f0f4f8' }} />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={24}>
            {data.map((_, i) => (
              <Cell key={i} fill={color} fillOpacity={1 - i * 0.05} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    )
  }

  // Vertical bars (category on X axis)
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#dde3ed" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 11, fill: '#4a4a5a' }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: '#4a4a5a' }}
          axisLine={false}
          tickLine={false}
          width={48}
          tickFormatter={fmt}
        />
        <Tooltip content={<CustomTooltip formatter={fmt} />} cursor={{ fill: '#f0f4f8' }} />
        <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={40} />
      </BarChart>
    </ResponsiveContainer>
  )
}
