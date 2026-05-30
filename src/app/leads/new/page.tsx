import LeadForm from '@/components/LeadForm'

export default function NewLeadPage() {
  return (
    <>
      <div className="flex items-center gap-3 mb-4">
        <a href="/leads" className="btn btn-outline btn-sm">← Back</a>
        <h1 className="text-lg font-semibold">New Lead</h1>
      </div>
      <LeadForm />
    </>
  )
}
