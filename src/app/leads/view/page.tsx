'use client'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useAsync, Loading, NotFound } from '@/lib/data'
import Link from 'next/link'
import { PROGRESS_COLORS, type Progress } from '@/types'
import ProgressUpdater from '@/components/ProgressUpdater'
import DeleteLeadButton from '@/components/DeleteLeadButton'
import QuickQuoteForm from '@/components/QuickQuoteForm'
import { invoiceHref, leadEditHref, quoteHref } from '@/lib/routes'

export default function LeadDetailPage() {
  return <Suspense fallback={<Loading />}><LeadDetail /></Suspense>
}

function LeadDetail() {
  const id = useSearchParams().get('id') ?? ''

  const { data, loading } = useAsync(async () => {
    const supabase = createClient()
    const [{ data: lead }, { data: quotes }, { data: invoices }, { data: followUps }] = await Promise.all([
      supabase.from('leads').select('*').eq('id', id).maybeSingle(),
      supabase.from('quotes').select('*, quote_items(unit_price, quantity)').eq('lead_id', id).order('created_at', { ascending: false }),
      supabase.from('invoices').select('*').eq('lead_id', id).order('created_at', { ascending: false }),
      supabase.from('follow_ups').select('*').eq('lead_id', id).order('created_at', { ascending: false }),
    ])
    return { lead, quotes, invoices, followUps }
  }, [id])

  if (loading) return <Loading />
  if (!data?.lead) return <NotFound what="Lead" />
  const { lead, quotes, invoices, followUps } = data

  const totalRevenue = (invoices || []).filter(i => i.status === 'paid')
    .reduce((sum, i) => sum + Number(i.total_paid ?? i.price), 0)

  return (
    <>
      {/* Header */}
      <div className="flex items-start gap-3 mb-4 flex-wrap">
        <Link href="/leads" className="btn btn-outline btn-sm mt-0.5">← Back</Link>
        <div className="flex-1">
          <h1 className="text-xl font-semibold">{lead.name}</h1>
          {lead.town && <p className="text-sm text-brand-mid">{[lead.address, lead.town, lead.postcode].filter(Boolean).join(', ')}</p>}
        </div>
        <Link href={leadEditHref(lead.id)} className="btn btn-outline btn-sm">Edit</Link>
        <DeleteLeadButton leadId={lead.id} />
      </div>

      {/* Progress badge + quick updater */}
      <div className="card mb-4 p-4">
        <div className="flex items-center justify-between mb-3">
          <span className={`badge text-sm px-3 py-1 ${PROGRESS_COLORS[lead.progress as Progress] ?? 'bg-gray-100 text-gray-600'}`}>
            {lead.progress}
          </span>
          <span className="text-xs text-brand-mid">
            Added {new Date(lead.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
        </div>
        <ProgressUpdater leadId={lead.id} current={lead.progress} />
      </div>

      {/* Contact info */}
      <div className="card mb-4">
        <div className="card-header">Contact</div>
        <div className="p-4 space-y-2 text-sm">
          {lead.phone && (
            <div className="flex items-center gap-2">
              <span className="text-brand-mid">📞</span>
              <a href={`tel:${lead.phone}`} className="text-teal">{lead.phone}</a>
            </div>
          )}
          {lead.email && (
            <div className="flex items-center gap-2">
              <span className="text-brand-mid">✉️</span>
              <a href={`mailto:${lead.email}`} className="text-teal break-all">{lead.email}</a>
            </div>
          )}
          {lead.job_type && (
            <div className="flex items-start gap-2">
              <span className="text-brand-mid">🔧</span>
              <span>{lead.job_type}</span>
            </div>
          )}
          {lead.contact_method && (
            <div className="flex items-center gap-2">
              <span className="text-brand-mid">📱</span>
              <span className="text-brand-mid">Via {lead.contact_method}</span>
            </div>
          )}
          {lead.job_booked_at && (
            <div className="flex items-center gap-2">
              <span className="text-brand-mid">📅</span>
              <span>Job: {new Date(lead.job_booked_at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
            </div>
          )}
        </div>
        {lead.notes && (
          <div className="px-4 pb-4 border-t border-brand-border pt-3">
            <div className="text-xs text-brand-mid font-medium mb-1">Notes</div>
            <p className="text-sm whitespace-pre-line">{lead.notes}</p>
          </div>
        )}
      </div>

      {/* Revenue summary */}
      {totalRevenue > 0 && (
        <div className="card mb-4 p-4 bg-green-50 border-green-200">
          <div className="text-xs text-green-700 font-medium mb-0.5">Total Revenue</div>
          <div className="text-2xl font-semibold text-green-700">
            £{totalRevenue.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
      )}

      {/* Quotes */}
      <div className="card mb-4">
        <div className="card-header">
          <span>Quotes</span>
          <div className="flex gap-2 items-center">
            <Link href={`/quotes/new?lead_id=${lead.id}`} className="btn btn-outline btn-sm text-xs">Full generator</Link>
            <QuickQuoteForm leadId={lead.id} />
          </div>
        </div>
        {quotes && quotes.length > 0 ? (
          quotes.map(q => {
            const total = (q.quote_items as { unit_price: number; quantity: number }[] ?? [])
              .reduce((sum: number, item: { unit_price: number; quantity: number }) => sum + item.unit_price * item.quantity, 0)
            return (
              <Link key={q.id} href={quoteHref(q.id)} className="list-row">
                <div className="flex-1">
                  <span className="font-medium text-sm">{q.quote_number}</span>
                  <span className="text-xs text-brand-mid ml-2">
                    {new Date(q.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </span>
                  {total > 0 && (
                    <span className="text-xs text-brand-mid ml-2">
                      £{total.toLocaleString('en-GB', { minimumFractionDigits: 2 })}
                    </span>
                  )}
                </div>
                <span className={`badge ${
                  q.status === 'accepted' ? 'bg-green-100 text-green-800' :
                  q.status === 'sent'     ? 'bg-blue-100 text-blue-800' :
                  q.status === 'declined' ? 'bg-red-100 text-red-800' :
                  'bg-gray-100 text-gray-600'
                }`}>{q.status}</span>
              </Link>
            )
          })
        ) : (
          <div className="p-5 text-center text-sm text-brand-mid">No quotes yet.</div>
        )}
      </div>

      {/* Invoices */}
      <div className="card mb-4">
        <div className="card-header">
          <span>Invoices</span>
          <Link href={`/invoices/new?lead_id=${lead.id}`} className="btn btn-primary btn-sm">+ Invoice</Link>
        </div>
        {invoices && invoices.length > 0 ? (
          invoices.map(inv => (
            <Link key={inv.id} href={invoiceHref(inv.id)} className="list-row">
              <div className="flex-1">
                <span className="font-medium text-sm">#{inv.invoice_number}</span>
                <span className="text-xs text-brand-mid ml-2">
                  £{Number(inv.price).toLocaleString('en-GB', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <span className={`badge ${
                inv.status === 'paid'    ? 'bg-green-100 text-green-800' :
                inv.status === 'overdue' ? 'bg-red-100 text-red-800' :
                'bg-yellow-100 text-yellow-800'
              }`}>{inv.status}</span>
            </Link>
          ))
        ) : (
          <div className="p-5 text-center text-sm text-brand-mid">
            No invoices yet. <Link href={`/invoices/new?lead_id=${lead.id}`} className="text-teal">Create one.</Link>
          </div>
        )}
      </div>

      {/* Follow-ups */}
      <div className="card mb-4">
        <div className="card-header">
          <span>Follow-ups</span>
          <Link href={`/follow-ups/new?lead_id=${lead.id}`} className="btn btn-outline btn-sm">+ Log</Link>
        </div>
        {followUps && followUps.length > 0 ? (
          followUps.map(f => (
            <div key={f.id} className="px-4 py-3 border-b border-brand-border last:border-b-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-xs font-medium text-teal">{f.method ?? 'Contact'}</span>
                <span className="text-xs text-brand-mid">
                  {new Date(f.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                </span>
              </div>
              {f.notes && <p className="text-sm text-brand-dark whitespace-pre-line">{f.notes}</p>}
            </div>
          ))
        ) : (
          <div className="p-5 text-center text-sm text-brand-mid">No follow-ups logged.</div>
        )}
      </div>
    </>
  )
}
