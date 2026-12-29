import { createClient } from '@/lib/supabase'

export type BankTx = {
  id: string
  direction: 'IN' | 'OUT'
  amount_pence: number
  counterparty: string
  reference: string
  occurred_at: string
  bank_status: string
  state: 'review' | 'matched' | 'not_customer' | 'needs_receipt' | 'has_receipt' | 'no_receipt' | 'not_expense'
  suggestions: string[]
  expense_type: string | null
  business: 'roof_render' | 'foner'
}
export type Receipt = {
  id: string
  tx_id: string | null
  source: 'photo' | 'email'
  storage_path: string | null
  email_key: string | null
  filename: string | null
  supplier: string | null
  subject: string | null
  amount_pence: number | null
  receipt_date: string | null
}
export type Connection = {
  account_name: string | null
  start_from: string
  last_sync_at: string | null
  last_error: string | null
}

// Keep in step with EXPENSE_TYPES in supabase/functions/bank/logic.js
export const EXPENSE_TYPES = ['Materials', 'Fuel and vehicle', 'Labour', 'Tools and equipment', 'Software', 'Marketing',
  'Insurance', 'Phone and internet', 'Professional fees', 'Bank charges', 'Travel and food', 'Other']

export const pounds = (pence: number) =>
  '£' + (pence / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' })
export const expenseHref = (id: string) => `/money/expense?id=${id}`

/** Months are the calendar months you see on the statement: "2027-01". */
export const monthOf = (iso: string) =>
  new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }).slice(0, 7)
export const thisMonth = () => monthOf(new Date().toISOString())
export const monthName = (m: string) =>
  new Date(m + '-15').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
export function addMonths(m: string, n: number) {
  const d = new Date(m + '-15T12:00:00Z')
  d.setUTCMonth(d.getUTCMonth() + n)
  return d.toISOString().slice(0, 7)
}
/** One month's transactions. Reads a day either side, then trims to UK dates. */
export async function loadMonth(direction: 'IN' | 'OUT' | null, m: string) {
  let q = createClient().from('bank_transactions').select('*')
    .gte('occurred_at', new Date(new Date(m + '-01').getTime() - 86400000).toISOString())
    .lt('occurred_at', new Date(new Date(addMonths(m, 1) + '-01').getTime() + 86400000).toISOString())
    .order('occurred_at', { ascending: false })
  if (direction) q = q.eq('direction', direction)
  const { data, error } = await q
  if (error) throw error
  return (data as BankTx[]).filter(t => monthOf(t.occurred_at) === m)
}

/** Calls the bank edge function and turns its reply into data or a readable error. */
export async function bank(action: string, extra: Record<string, unknown> = {}) {
  const { data, error } = await createClient().functions.invoke('bank', { body: { action, ...extra } })
  if (!error) return data
  const said = await (error as { context?: Response }).context?.json?.().catch(() => null)
  throw new Error(said?.error ?? "Couldn't reach the bank link. Please try again.")
}

/** Runs one of the database functions that change bank records. */
export async function change(fn: string, args: Record<string, unknown>) {
  const { error } = await createClient().rpc(fn, args)
  if (error) throw new Error(error.message)
}
