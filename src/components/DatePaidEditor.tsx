'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useRefresh } from '@/lib/data'
import { createClient } from '@/lib/supabase'

export default function DatePaidEditor({ invoiceId, datePaid }: { invoiceId: string; datePaid: string | null }) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(datePaid ?? '')
  const [saving, setSaving] = useState(false)
  const router = useRouter()
  const refresh = useRefresh()
  const supabase = createClient()

  const displayDate = datePaid
    ? new Date(datePaid).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '—'

  async function save() {
    if (!value) return
    setSaving(true)
    await supabase.from('invoices').update({ date_paid: value }).eq('id', invoiceId)
    setSaving(false)
    setEditing(false)
    refresh()
  }

  if (!editing) {
    return (
      <div className="flex items-center gap-2">
        <span>{displayDate}</span>
        <button
          onClick={() => setEditing(true)}
          className="text-[11px] text-teal hover:underline"
        >
          Edit
        </button>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <input
        type="date"
        value={value}
        onChange={e => setValue(e.target.value)}
        className="input-field py-1 text-sm w-auto"
      />
      <button
        onClick={save}
        disabled={saving || !value}
        className="btn btn-primary btn-sm"
      >
        {saving ? 'Saving…' : 'Save'}
      </button>
      <button
        onClick={() => { setValue(datePaid ?? ''); setEditing(false) }}
        className="btn btn-outline btn-sm"
      >
        Cancel
      </button>
    </div>
  )
}
