import { createServerSupabaseClient } from '@/lib/supabase-server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import LeadForm from '@/components/LeadForm'

export default async function EditLeadPage({ params }: { params: { id: string } }) {
  const supabase = await createServerSupabaseClient()
  const { data: lead } = await supabase.from('leads').select('*').eq('id', params.id).single()
  if (!lead) notFound()

  return (
    <>
      <div className="flex items-center gap-3 mb-4">
        <Link href={`/leads/${lead.id}`} className="btn btn-outline btn-sm">← Back</Link>
        <h1 className="text-lg font-semibold">Edit Lead</h1>
      </div>
      <LeadForm lead={lead} />
    </>
  )
}
