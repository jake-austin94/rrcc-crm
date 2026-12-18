'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useRefresh } from '@/lib/data'
import { createClient } from '@/lib/supabase'

const STATUSES = ['draft', 'sent', 'accepted', 'declined'] as const
type Status = typeof STATUSES[number]

const COLORS: Record<Status, string> = {
  draft:    'bg-gray-100 text-gray-600',
  sent:     'bg-blue-100 text-blue-800',
  accepted: 'bg-green-100 text-green-800',
  declined: 'bg-red-100 text-red-800',
}

export default function QuoteStatusUpdater({ quoteId, current }: { quoteId: string; current: string }) {
  const [selected, setSelected] = useState(current)
  const [saving, setSaving] = useState(false)
  const router = useRouter()
  const refresh = useRefresh()
  const supabase = createClient()

  async function update(status: Status) {
    setSaving(true)
    setSelected(status)
    await supabase.from('quotes').update({ status }).eq('id', quoteId)
    setSaving(false)
    refresh()
  }

  return (
    <div>
      <div className="text-xs text-brand-mid font-medium mb-2">Update status:</div>
      <div className="flex flex-wrap gap-1.5">
        {STATUSES.map(s => (
          <button
            key={s}
            disabled={saving || s === selected}
            onClick={() => update(s)}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors disabled:opacity-40 ${
              s === selected
                ? `${COLORS[s]} border-transparent`
                : 'bg-white text-brand-mid border-brand-border hover:border-teal hover:text-teal'
            }`}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  )
}
