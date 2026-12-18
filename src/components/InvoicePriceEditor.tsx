'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useRefresh } from '@/lib/data'
import { createClient } from '@/lib/supabase'

export default function InvoicePriceEditor({
  invoiceId,
  price,
  tip,
}: {
  invoiceId: string
  price: number
  tip: number
}) {
  const [editing, setEditing] = useState(false)
  const [priceVal, setPriceVal] = useState(price.toFixed(2))
  const [tipVal, setTipVal] = useState(tip.toFixed(2))
  const [saving, setSaving] = useState(false)
  const router = useRouter()
  const refresh = useRefresh()
  const supabase = createClient()

  const newTotal = (parseFloat(priceVal) || 0) + (parseFloat(tipVal) || 0)

  async function save() {
    setSaving(true)
    const newPrice = parseFloat(priceVal) || 0
    const newTip = parseFloat(tipVal) || 0
    await supabase.from('invoices').update({
      price: newPrice,
      tip: newTip,
      total_paid: newPrice + newTip,
    }).eq('id', invoiceId)
    setSaving(false)
    setEditing(false)
    refresh()
  }

  if (!editing) {
    return (
      <div className="flex items-center gap-2">
        <span>£{price.toLocaleString('en-GB', { minimumFractionDigits: 2 })}</span>
        <button onClick={() => setEditing(true)} className="text-[11px] text-teal hover:underline">
          Edit
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-2 w-full">
      <div className="flex items-center gap-2">
        <span className="text-brand-mid text-sm w-10">Price</span>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-mid text-sm">£</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={priceVal}
            onChange={e => setPriceVal(e.target.value)}
            className="input-field pl-7 py-1.5 text-sm w-32"
          />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-brand-mid text-sm w-10">Tip</span>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-mid text-sm">£</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={tipVal}
            onChange={e => setTipVal(e.target.value)}
            className="input-field pl-7 py-1.5 text-sm w-32"
          />
        </div>
      </div>
      <div className="text-xs text-brand-mid pt-1">
        New total: <span className="font-semibold text-brand-dark">£{newTotal.toLocaleString('en-GB', { minimumFractionDigits: 2 })}</span>
      </div>
      <div className="flex gap-2 pt-1">
        <button onClick={save} disabled={saving} className="btn btn-primary btn-sm">
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button onClick={() => { setPriceVal(price.toFixed(2)); setTipVal(tip.toFixed(2)); setEditing(false) }} className="btn btn-outline btn-sm">
          Cancel
        </button>
      </div>
    </div>
  )
}
