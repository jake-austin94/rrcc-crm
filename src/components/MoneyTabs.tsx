'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { addMonths, monthName, thisMonth } from '@/lib/money'

const TABS = [['/money', 'Needs you'], ['/money/in', 'Payments in'], ['/money/out', 'Expenses']]

export function MoneyTabs() {
  const path = (usePathname() ?? '').replace(/\/$/, '')
  return (
    <div className="flex gap-1.5 mb-4">
      {TABS.map(([href, label]) => (
        <Link key={href} href={href}
          className={`badge no-underline py-1.5 px-3.5 ${path === href ? 'bg-teal text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
          {label}
        </Link>
      ))}
    </div>
  )
}

export function MonthPicker({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <button className="btn btn-outline btn-sm" onClick={() => onChange(addMonths(month, -1))} aria-label="Month before">←</button>
      <span className="text-sm font-semibold">{monthName(month)}</span>
      <button className="btn btn-outline btn-sm disabled:opacity-40" disabled={month >= thisMonth()}
        onClick={() => onChange(addMonths(month, 1))} aria-label="Month after">→</button>
    </div>
  )
}

export function Failed({ message }: { message: string }) {
  if (!message) return null
  return <div role="alert" className="bg-red-50 text-red-700 text-sm px-4 py-3 rounded-xl border border-red-200 mb-4">{message}</div>
}
