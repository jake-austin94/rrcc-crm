'use client'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useAsync, Loading, NotFound } from '@/lib/data'
import Link from 'next/link'
import LeadForm from '@/components/LeadForm'
import { leadHref } from '@/lib/routes'

export default function EditLeadPage() {
  return <Suspense fallback={<Loading />}><EditLead /></Suspense>
}

function EditLead() {
  const id = useSearchParams().get('id') ?? ''
  const { data: lead, loading } = useAsync(async () => {
    const { data } = await createClient().from('leads').select('*').eq('id', id).maybeSingle()
    return data
  }, [id])
  if (loading) return <Loading />
  if (!lead) return <NotFound what="Lead" />

  return (
    <>
      <div className="flex items-center gap-3 mb-4">
        <Link href={leadHref(lead.id)} className="btn btn-outline btn-sm">← Back</Link>
        <h1 className="text-lg font-semibold">Edit Lead</h1>
      </div>
      <LeadForm lead={lead} />
    </>
  )
}
