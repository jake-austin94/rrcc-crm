/**
 * Wix Webhook Endpoint
 * ────────────────────
 * Set this URL in Wix: Automations → Create Automation → Webhook
 * URL: https://rrcc-crm.netlify.app/api/webhook/wix
 *
 * Wix sends a POST with JSON body when your contact form is submitted.
 * We create a new lead in Supabase.
 *
 * Security: We verify a shared secret header. In Wix Automation, add a
 * custom header:  x-rrc-secret: <your WIX_WEBHOOK_SECRET value>
 */

import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

// Use the service-role key here so we can write without an auth session.
// Add SUPABASE_SERVICE_ROLE_KEY to your Netlify env vars.
function getServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  // Verify secret — accepted as header, query param, or body field
  const secret = request.headers.get('x-rrc-secret')
    ?? request.nextUrl.searchParams.get('secret')
    ?? (body.secret as string | undefined)
  if (secret !== process.env.WIX_WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Wix form field mapping — handles split first/last name and Wix field labels
  const firstName = (body['first-name'] ?? body['First name'] ?? body.firstName ?? '') as string
  const lastName  = (body['last-name']  ?? body['Last name']  ?? body.lastName  ?? '') as string
  const fullName  = (body.name ?? body.fullName ?? body.contactName ?? '') as string
  const name      = fullName.trim() || [firstName, lastName].filter(Boolean).join(' ').trim()

  const email   = (body.email   ?? body['Email']         ?? body.emailAddress ?? '') as string
  const phone   = (body.phone   ?? body['Phone']         ?? body.phoneNumber  ?? '') as string
  const address = (body['House Name/No.'] ?? body.address ?? body.streetAddress ?? '') as string
  const postcode = (body['Postcode'] ?? body.postcode ?? '') as string
  const message = (body['Write a message'] ?? body.message ?? body.subject ?? body.info ?? '') as string
  const jobType = (body['Choose an option'] ?? body.jobType ?? body.services ?? body.service ?? '') as string

  if (!name && !email && !phone) {
    return NextResponse.json({ error: 'No contact information provided' }, { status: 400 })
  }

  const supabase = getServiceClient()

  const { data, error } = await supabase.from('leads').insert({
    name:           name.trim(),
    email:          email.trim() || null,
    phone:          phone.trim() || null,
    address:        address.trim() || null,
    postcode:       postcode.trim() || null,
    job_type:       jobType.trim() || null,
    notes:          message.trim() || null,
    progress:       'New Enquiry',
    contact_method: 'Wix Form',
    source:         'wix_form',
  }).select('id').single()

  if (error) {
    console.error('Supabase error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  console.log(`New lead created from Wix form: ${name} (${data.id})`)
  return NextResponse.json({ success: true, lead_id: data.id }, { status: 201 })
}
