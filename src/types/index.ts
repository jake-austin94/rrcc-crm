export type Progress =
  | 'New Enquiry'
  | 'Requested Photos'
  | 'Site Visit Booked'
  | 'Assessment Booked'
  | 'Quoted'
  | 'Chased'
  | 'Booked'
  | 'Invoiced'
  | 'Paid'
  | 'Maybe Future'
  | 'Declined'
  | 'Not Available'

export const PROGRESS_STAGES: Progress[] = [
  'New Enquiry',
  'Requested Photos',
  'Site Visit Booked',
  'Assessment Booked',
  'Quoted',
  'Chased',
  'Booked',
  'Invoiced',
  'Paid',
  'Maybe Future',
  'Declined',
  'Not Available',
]

export const PROGRESS_COLORS: Record<Progress, string> = {
  'New Enquiry':       'bg-blue-100 text-blue-800',
  'Requested Photos':  'bg-purple-100 text-purple-800',
  'Site Visit Booked': 'bg-indigo-100 text-indigo-800',
  'Assessment Booked': 'bg-violet-100 text-violet-800',
  'Quoted':            'bg-yellow-100 text-yellow-800',
  'Chased':            'bg-orange-100 text-orange-800',
  'Booked':            'bg-teal-100 text-teal-800',
  'Invoiced':          'bg-cyan-100 text-cyan-800',
  'Paid':              'bg-green-100 text-green-800',
  'Maybe Future':      'bg-gray-100 text-gray-600',
  'Declined':          'bg-red-100 text-red-800',
  'Not Available':     'bg-gray-100 text-gray-500',
}

export const JOB_TYPES = [
  'Roof Clean',
  'Roof Treatment',
  'Roof Paint',
  'Roof Scrape',
  'Roof Steam',
  'Render Clean',
  'Render Seal',
  'Render Single Treatment',
  'Phase 1 Render',
  'Phase 2 Render',
  'Gutter Clearance',
  'Gutter Repair',
  'Gutter Clean',
  'Fascias & Gutters Clean',
  'Patio',
  'Driveway',
  'Solar Panels',
  'Window Clean',
  'Other',
]

export const CONTACT_METHODS = [
  'Wix Form',
  'Phone',
  'WhatsApp',
  'Email',
  'Facebook',
  'Referral',
  'Other',
]

export type Lead = {
  id: string
  name: string
  address: string | null
  town: string | null
  postcode: string | null
  email: string | null
  phone: string | null
  progress: Progress
  job_type: string | null
  contact_method: string | null
  notes: string | null
  source: string | null
  job_booked_at: string | null
  created_at: string
  updated_at: string
}

export type Quote = {
  id: string
  lead_id: string
  quote_number: string
  status: 'draft' | 'sent' | 'accepted' | 'declined'
  notes: string | null
  created_at: string
  updated_at: string
}

export type QuoteItem = {
  id: string
  quote_id: string
  service_type: string
  description: string
  subdesc: string
  pricing_type: 'flat' | 'm2' | 'tbc'
  quantity: number
  unit_price: number
  m2: number | null
  price_per_m2: number | null
  is_or: boolean
  is_optional: boolean
  sort_order: number
}

export type Invoice = {
  id: string
  lead_id: string
  quote_id: string | null
  invoice_number: string
  status: 'unpaid' | 'paid' | 'overdue'
  price: number
  tip: number
  total_paid: number | null
  payment_method: 'Bank Transfer' | 'Cash' | 'Cheque' | null
  date_paid: string | null
  invoice_date: string
  notes: string | null
  created_at: string
  updated_at: string
}

export type FollowUp = {
  id: string
  lead_id: string
  method: string | null
  notes: string | null
  created_at: string
}
