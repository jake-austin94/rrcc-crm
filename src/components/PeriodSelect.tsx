'use client'

import { useRouter } from 'next/navigation'

export const PERIOD_LABELS: Record<string, string> = {
  'tax-year':   'This Tax Year',
  'this-month': 'This Month',
  '3-months':   'Last 3 Months',
  '6-months':   'Last 6 Months',
  'ytd':        'Year to Date',
  'all-time':   'All Time',
}

export default function PeriodSelect({ current }: { current: string }) {
  const router = useRouter()
  return (
    <select
      value={current}
      onChange={e => router.push(`/overview?period=${e.target.value}`)}
      className="text-xs border border-brand-border rounded-lg px-2.5 py-1.5 bg-white text-brand-dark
                 appearance-none focus:outline-none focus:border-teal focus:ring-2 focus:ring-teal/10
                 cursor-pointer transition-colors"
    >
      {Object.entries(PERIOD_LABELS).map(([value, label]) => (
        <option key={value} value={value}>{label}</option>
      ))}
    </select>
  )
}
