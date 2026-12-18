'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useRefresh } from '@/lib/data'
import { createClient } from '@/lib/supabase'
import { leadHref } from '@/lib/routes'

export default function FollowUpForm({ leadId }: { leadId: string }) {
  const router = useRouter()
  const refresh = useRefresh()
  const supabase = createClient()
  const [saving, setSaving] = useState(false)
  const [method, setMethod] = useState('Phone')

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    const fd = new FormData(e.currentTarget)
    await supabase.from('follow_ups').insert({
      lead_id: leadId,
      method,
      notes: fd.get('notes') as string || null,
    })
    // Update lead progress to Chased
    await supabase.from('leads').update({ progress: 'Chased' }).eq('id', leadId)
    router.push(leadHref(leadId))
    refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="card p-4 space-y-4">
      <div>
        <div className="text-xs font-medium text-brand-mid mb-2">Contact method used</div>
        <div className="flex flex-wrap gap-2">
          {['Phone', 'WhatsApp', 'Email', 'SMS', 'Facebook'].map(m => (
            <button
              key={m}
              type="button"
              onClick={() => setMethod(m)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                method === m
                  ? 'bg-teal text-white border-teal'
                  : 'bg-white text-brand-mid border-brand-border hover:border-teal'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
      <div className="field mb-0">
        <label>Notes</label>
        <textarea
          name="notes"
          placeholder="What did you say / what happened…"
          rows={4}
        />
      </div>
      <p className="text-xs text-brand-mid">This will also move the lead to &quot;Chased&quot; stage.</p>
      <button type="submit" disabled={saving} className="btn btn-primary w-full justify-center">
        {saving ? 'Saving…' : 'Log Follow-up'}
      </button>
    </form>
  )
}
