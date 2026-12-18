'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useRefresh } from '@/lib/data'
import { createClient } from '@/lib/supabase'

export default function DeleteLeadButton({ leadId }: { leadId: string }) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const router = useRouter()
  const refresh = useRefresh()
  const supabase = createClient()

  async function handleDelete() {
    setDeleting(true)
    await supabase.from('leads').delete().eq('id', leadId)
    router.push('/leads')
    refresh()
  }

  if (confirming) {
    return (
      <div className="flex gap-2">
        <button onClick={handleDelete} disabled={deleting}
          className="btn btn-sm bg-red-600 text-white hover:bg-red-700 border-red-600">
          {deleting ? 'Deleting…' : 'Confirm delete'}
        </button>
        <button onClick={() => setConfirming(false)} className="btn btn-outline btn-sm">
          Cancel
        </button>
      </div>
    )
  }

  return (
    <button onClick={() => setConfirming(true)} className="btn btn-outline btn-sm text-red-600 border-red-300 hover:bg-red-50">
      Delete
    </button>
  )
}
