import Link from 'next/link'
import LeadForm from '@/components/LeadForm'

export default function NewLeadPage() {
  return (
    <>
      <div className="flex items-center gap-3 mb-4">
        <Link href="/leads" className="btn btn-outline btn-sm">← Back</Link>
        <h1 className="text-lg font-semibold">New Lead</h1>
      </div>
      <LeadForm />
    </>
  )
}
