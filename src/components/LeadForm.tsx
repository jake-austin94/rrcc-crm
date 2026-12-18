'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useRefresh } from '@/lib/data'
import { createClient } from '@/lib/supabase'
import { PROGRESS_STAGES, JOB_TYPES, CONTACT_METHODS, type Lead } from '@/types'
import { leadHref } from '@/lib/routes'

export default function LeadForm({ lead }: { lead?: Lead }) {
  const router = useRouter()
  const refresh = useRefresh()
  const supabase = createClient()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Multi-select job types
  const initialJobTypes = lead?.job_type ? lead.job_type.split(', ') : []
  const [selectedJobs, setSelectedJobs] = useState<string[]>(initialJobTypes)

  function toggleJob(job: string) {
    setSelectedJobs(prev =>
      prev.includes(job) ? prev.filter(j => j !== job) : [...prev, job]
    )
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const fd = new FormData(e.currentTarget)

    const payload = {
      name:           fd.get('name') as string,
      address:        fd.get('address') as string || null,
      town:           fd.get('town') as string || null,
      postcode:       fd.get('postcode') as string || null,
      email:          fd.get('email') as string || null,
      phone:          fd.get('phone') as string || null,
      progress:       fd.get('progress') as string,
      job_type:       selectedJobs.join(', ') || null,
      contact_method: fd.get('contact_method') as string || null,
      notes:          fd.get('notes') as string || null,
      job_booked_at:  fd.get('job_booked_at') as string || null,
    }

    const { error: err } = lead
      ? await supabase.from('leads').update(payload).eq('id', lead.id)
      : await supabase.from('leads').insert({ ...payload, source: 'manual' })

    if (err) {
      setError(err.message)
      setSaving(false)
    } else {
      router.push(lead ? leadHref(lead.id) : '/leads')
      refresh()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="bg-red-50 text-red-700 text-sm px-4 py-3 rounded-xl border border-red-200">{error}</div>
      )}

      <div className="card p-4 space-y-3">
        <div className="text-xs font-semibold uppercase tracking-widest text-teal mb-1">Contact Details</div>
        <div className="field mb-0">
          <label>Name *</label>
          <input name="name" required defaultValue={lead?.name} placeholder="Customer name" />
        </div>
        <div className="field mb-0">
          <label>Address</label>
          <input name="address" defaultValue={lead?.address ?? ''} placeholder="Street address" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="field mb-0">
            <label>Town</label>
            <input name="town" defaultValue={lead?.town ?? ''} placeholder="Town" />
          </div>
          <div className="field mb-0">
            <label>Postcode</label>
            <input name="postcode" defaultValue={lead?.postcode ?? ''} placeholder="CB8 7XX" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="field mb-0">
            <label>Phone</label>
            <input name="phone" type="tel" defaultValue={lead?.phone ?? ''} placeholder="07700 000000" />
          </div>
          <div className="field mb-0">
            <label>Email</label>
            <input name="email" type="email" defaultValue={lead?.email ?? ''} placeholder="email@example.com" />
          </div>
        </div>
      </div>

      <div className="card p-4 space-y-3">
        <div className="text-xs font-semibold uppercase tracking-widest text-teal mb-1">Job Details</div>

        {/* Job types — multi-select chips */}
        <div>
          <div className="text-xs font-medium text-brand-mid mb-2">Services needed</div>
          <div className="flex flex-wrap gap-1.5">
            {JOB_TYPES.map(job => (
              <button
                key={job}
                type="button"
                onClick={() => toggleJob(job)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                  selectedJobs.includes(job)
                    ? 'bg-teal text-white border-teal'
                    : 'bg-white text-brand-mid border-brand-border hover:border-teal'
                }`}
              >
                {job}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="field mb-0">
            <label>Pipeline Stage</label>
            <select name="progress" defaultValue={lead?.progress ?? 'New Enquiry'}>
              {PROGRESS_STAGES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="field mb-0">
            <label>Contact Method</label>
            <select name="contact_method" defaultValue={lead?.contact_method ?? ''}>
              <option value="">Unknown</option>
              {CONTACT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>

        <div className="field mb-0">
          <label>Job Booked Date/Time</label>
          <input
            name="job_booked_at"
            type="datetime-local"
            defaultValue={lead?.job_booked_at ? lead.job_booked_at.slice(0, 16) : ''}
          />
        </div>

        <div className="field mb-0">
          <label>Notes</label>
          <textarea name="notes" defaultValue={lead?.notes ?? ''} placeholder="Any relevant details…" rows={3} />
        </div>
      </div>

      <div className="flex gap-3">
        <button type="submit" disabled={saving} className="btn btn-primary btn-lg flex-1 justify-center">
          {saving ? 'Saving…' : lead ? 'Save Changes' : 'Create Lead'}
        </button>
        <Link href={lead ? leadHref(lead.id) : '/leads'} className="btn btn-outline btn-lg">
          Cancel
        </Link>
      </div>
    </form>
  )
}
