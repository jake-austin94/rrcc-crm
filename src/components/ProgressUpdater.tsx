'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useRefresh } from '@/lib/data'
import { createClient } from '@/lib/supabase'
import { PROGRESS_STAGES } from '@/types'

export default function ProgressUpdater({ leadId, current }: { leadId: string; current: string }) {
  const [selected, setSelected] = useState(current)
  const [saving, setSaving] = useState(false)
  const router = useRouter()
  const refresh = useRefresh()
  const supabase = createClient()

  async function update(stage: string) {
    setSaving(true)
    setSelected(stage)
    await supabase.from('leads').update({ progress: stage }).eq('id', leadId)
    setSaving(false)
    refresh()
  }

  return (
    <div>
      <div className="text-xs text-brand-mid font-medium mb-2">Move to stage:</div>
      <div className="flex flex-wrap gap-1.5">
        {PROGRESS_STAGES.map(stage => (
          <button
            key={stage}
            disabled={saving || stage === selected}
            onClick={() => update(stage)}
            className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors disabled:opacity-40 ${
              stage === selected
                ? 'bg-teal text-white border-teal'
                : 'bg-white text-brand-mid border-brand-border hover:border-teal hover:text-teal'
            }`}
          >
            {stage}
          </button>
        ))}
      </div>
    </div>
  )
}
