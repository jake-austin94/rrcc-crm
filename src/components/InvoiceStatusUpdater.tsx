'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useRefresh } from '@/lib/data'
import { createClient } from '@/lib/supabase'

const STATUSES = ['unpaid', 'paid', 'overdue'] as const
type Status = typeof STATUSES[number]

export default function InvoiceStatusUpdater({ invoiceId, current }: { invoiceId: string; current: string }) {
  const [selected, setSelected] = useState(current)
  const [saving, setSaving] = useState(false)
  const [showPayment, setShowPayment] = useState(false)
  const [method, setMethod] = useState('Bank Transfer')
  const router = useRouter()
  const refresh = useRefresh()
  const supabase = createClient()

  async function update(status: Status) {
    if (status === 'paid') { setShowPayment(true); return }
    setSaving(true)
    setSelected(status)
    await supabase.from('invoices').update({ status }).eq('id', invoiceId)
    setSaving(false)
    refresh()
  }

  async function confirmPaid() {
    setSaving(true)
    setSelected('paid')
    setShowPayment(false)
    const today = new Date().toISOString().split('T')[0]
    await supabase.from('invoices').update({
      status: 'paid',
      payment_method: method,
      date_paid: today,
    }).eq('id', invoiceId)
    setSaving(false)
    refresh()
  }

  return (
    <div>
      <div className="text-xs text-brand-mid font-medium mb-2">Update status:</div>
      <div className="flex flex-wrap gap-1.5 mb-3">
        {STATUSES.map(s => (
          <button
            key={s}
            disabled={saving || s === selected}
            onClick={() => update(s)}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors disabled:opacity-40 ${
              s === selected
                ? s === 'paid'    ? 'bg-green-100 text-green-800 border-transparent'
                : s === 'overdue' ? 'bg-red-100 text-red-800 border-transparent'
                : 'bg-yellow-100 text-yellow-800 border-transparent'
                : 'bg-white text-brand-mid border-brand-border hover:border-teal hover:text-teal'
            }`}
          >
            {s === 'paid' ? '✓ Mark Paid' : s}
          </button>
        ))}
      </div>

      {showPayment && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 mt-2">
          <div className="text-sm font-medium text-green-800 mb-3">Confirm payment method</div>
          <div className="flex gap-2 flex-wrap mb-3">
            {['Bank Transfer', 'Cash', 'Cheque'].map(m => (
              <button
                key={m}
                type="button"
                onClick={() => setMethod(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  method === m
                    ? 'bg-green-600 text-white border-green-600'
                    : 'bg-white text-brand-mid border-brand-border hover:border-green-400'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button onClick={confirmPaid} className="btn btn-sm bg-green-600 text-white flex-1 justify-center">
              Confirm Paid
            </button>
            <button onClick={() => setShowPayment(false)} className="btn btn-outline btn-sm">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
