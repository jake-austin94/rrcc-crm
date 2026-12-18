'use client'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useAsync, Loading } from '@/lib/data'
import Link from 'next/link'
import FollowUpForm from '@/components/FollowUpForm'
import { leadHref } from '@/lib/routes'

export default function NewFollowUpPage() {
  return <Suspense fallback={<Loading />}><NewFollowUp /></Suspense>
}

function NewFollowUp() {
  const leadId = useSearchParams().get('lead_id') ?? ''
  const { data: lead, loading } = useAsync(async () => {
    if (!leadId) return null
    const { data } = await createClient().from('leads').select('id, name').eq('id', leadId).maybeSingle()
    return data as { id: string; name: string } | null
  }, [leadId])
  if (loading) return <Loading />

  return (
    <>
      <div className="flex items-center gap-3 mb-4">
        <Link href={lead ? leadHref(lead.id) : '/follow-ups'} className="btn btn-outline btn-sm">← Back</Link>
        <h1 className="text-lg font-semibold">Log Follow-up{lead ? ` — ${lead.name}` : ''}</h1>
      </div>
      <FollowUpForm leadId={leadId} />
    </>
  )
}
