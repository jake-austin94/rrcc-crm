import { createServerSupabaseClient } from '@/lib/supabase-server'
import Link from 'next/link'
import FollowUpForm from '@/components/FollowUpForm'

export default async function NewFollowUpPage({ searchParams }: { searchParams: { lead_id?: string } }) {
  const supabase = await createServerSupabaseClient()

  let lead: { id: string; name: string } | null = null
  if (searchParams.lead_id) {
    const { data } = await supabase.from('leads').select('id, name').eq('id', searchParams.lead_id).single()
    lead = data
  }

  return (
    <>
      <div className="flex items-center gap-3 mb-4">
        <Link href={lead ? `/leads/${lead.id}` : '/follow-ups'} className="btn btn-outline btn-sm">← Back</Link>
        <h1 className="text-lg font-semibold">Log Follow-up{lead ? ` — ${lead.name}` : ''}</h1>
      </div>
      <FollowUpForm leadId={searchParams.lead_id ?? ''} />
    </>
  )
}
