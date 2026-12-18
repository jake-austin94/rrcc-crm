'use client'
import { createClient } from '@/lib/supabase'
import { useAsync, Loading } from '@/lib/data'
import Link from 'next/link'
import { leadHref } from '@/lib/routes'

export default function FollowUpsPage() {
  const { data } = useAsync(async () => {
    const supabase = createClient()

    // Quotes sent 7+ days ago with no reply
    const { data: awaiting } = await supabase
      .from('quotes_awaiting_reply')
      .select('*')

    // Leads in Chased state
    const { data: chased } = await supabase
      .from('leads')
      .select('id, name, town, phone, email, updated_at')
      .eq('progress', 'Chased')
      .order('updated_at', { ascending: true })

    return { awaiting, chased }
  }, [])

  if (!data) return <Loading />
  const { awaiting, chased } = data

  function daysAgo(dateStr: string) {
    const diff = Date.now() - new Date(dateStr).getTime()
    return Math.floor(diff / (1000 * 60 * 60 * 24))
  }

  return (
    <>
      <div className="flex items-center gap-3 mb-4">
        <h1 className="text-lg font-semibold flex-1">Follow-ups</h1>
      </div>

      {/* Quotes awaiting reply */}
      <div className="card mb-5">
        <div className="card-header">
          <span>📬 Quotes awaiting reply</span>
          <span className="text-brand-mid font-normal text-xs">sent 7+ days ago, no response</span>
        </div>
        {awaiting && awaiting.length > 0 ? (
          awaiting.map((q: { lead_id: string; id: string; lead_name: string; lead_town: string; lead_phone: string; lead_email: string; quote_number: string; updated_at: string }) => (
            <div key={q.id} className="px-4 py-3.5 border-b border-brand-border last:border-b-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <Link href={leadHref(q.lead_id)} className="font-medium text-sm text-teal">{q.lead_name}</Link>
                  {q.lead_town && <span className="text-xs text-brand-mid ml-2">{q.lead_town}</span>}
                  <div className="text-xs text-brand-mid mt-0.5">{q.quote_number} · sent {daysAgo(q.updated_at)} days ago</div>
                </div>
                <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                  {q.lead_phone && (
                    <a href={`tel:${q.lead_phone}`} className="btn btn-sm btn-outline text-xs">📞 Call</a>
                  )}
                  {q.lead_email && (
                    <a
                      href={`mailto:${q.lead_email}?subject=Your%20Quote%20from%20Roof%20%26%20Render&body=Hi%20${encodeURIComponent(q.lead_name.split(' ')[0])}%2C%0A%0AI%20just%20wanted%20to%20follow%20up%20on%20the%20quote%20I%20sent%20you%20(${q.quote_number}).%0A%0APlease%20let%20me%20know%20if%20you%20have%20any%20questions%20or%20if%20you%27d%20like%20to%20go%20ahead.%0A%0AThanks%2C%0AJake%0ARoof%20%26%20Render%20Cleaning%20Co.`}
                      className="btn btn-sm bg-brand-dark text-white text-xs"
                    >
                      ✉ Email
                    </a>
                  )}
                </div>
              </div>
              <Link href={`/follow-ups/new?lead_id=${q.lead_id}`} className="text-xs text-teal mt-2 block">
                + Log follow-up
              </Link>
            </div>
          ))
        ) : (
          <div className="p-6 text-center text-sm text-brand-mid">
            🎉 No overdue quotes — you&apos;re all caught up!
          </div>
        )}
      </div>

      {/* Chased leads */}
      <div className="card">
        <div className="card-header">
          <span>🔄 Leads marked as Chased</span>
        </div>
        {chased && chased.length > 0 ? (
          chased.map(lead => (
            <div key={lead.id} className="px-4 py-3.5 border-b border-brand-border last:border-b-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <Link href={leadHref(lead.id)} className="font-medium text-sm text-teal">{lead.name}</Link>
                  {lead.town && <span className="text-xs text-brand-mid ml-2">{lead.town}</span>}
                  <div className="text-xs text-brand-mid mt-0.5">
                    Last updated {daysAgo(lead.updated_at)} days ago
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                  {lead.phone && (
                    <a href={`tel:${lead.phone}`} className="btn btn-sm btn-outline text-xs">📞 Call</a>
                  )}
                  {lead.phone && (
                    <a
                      href={`https://wa.me/${lead.phone.replace(/\s+/g, '').replace(/^0/, '44')}?text=Hi%20${encodeURIComponent((lead.name ?? '').split(' ')[0])}%2C%20just%20following%20up%20on%20your%20enquiry%20with%20Roof%20%26%20Render%20Cleaning%20Co.%20Please%20let%20me%20know%20if%20you%20have%20any%20questions!`}
                      target="_blank"
                      className="btn btn-sm bg-green-500 text-white text-xs"
                    >
                      💬 WhatsApp
                    </a>
                  )}
                </div>
              </div>
              <Link href={`/follow-ups/new?lead_id=${lead.id}`} className="text-xs text-teal mt-2 block">
                + Log follow-up
              </Link>
            </div>
          ))
        ) : (
          <div className="p-6 text-center text-sm text-brand-mid">No leads currently marked as Chased.</div>
        )}
      </div>
    </>
  )
}
