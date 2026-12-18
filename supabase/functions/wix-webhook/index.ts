// Supabase Edge Function: wix-webhook
// Wix Automation → Webhook. Creates a lead from the website enquiry form.
// Replaces the old Next.js route /api/webhook/wix.
//
// URL to put in Wix:
//   https://<project-ref>.supabase.co/functions/v1/wix-webhook
// Auth: header  x-rrc-secret: <WIX_WEBHOOK_SECRET>   (or ?secret=… or a "secret" body field)
//
// Secrets (Supabase → Edge Functions → Secrets): WIX_WEBHOOK_SECRET
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically.
import { createClient } from 'npm:@supabase/supabase-js@2'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Invalid JSON' }, 400)
  }

  const expected = Deno.env.get('WIX_WEBHOOK_SECRET')
  if (!expected) return json({ error: 'WIX_WEBHOOK_SECRET secret not set' }, 500)

  // Verify secret — accepted as header, query param, or body field
  const secret = request.headers.get('x-rrc-secret')
    ?? new URL(request.url).searchParams.get('secret')
    ?? (body.secret as string | undefined)
  if (secret !== expected) return json({ error: 'Unauthorized' }, 401)

  // Wix form field mapping — handles split first/last name and Wix field labels
  const firstName = (body['first-name'] ?? body['First name'] ?? body.firstName ?? '') as string
  const lastName  = (body['last-name']  ?? body['Last name']  ?? body.lastName  ?? '') as string
  const fullName  = (body.name ?? body.fullName ?? body.contactName ?? '') as string
  const name      = fullName.trim() || [firstName, lastName].filter(Boolean).join(' ').trim()

  const email    = (body.email   ?? body['Email']         ?? body.emailAddress ?? '') as string
  const phone    = (body.phone   ?? body['Phone']         ?? body.phoneNumber  ?? '') as string
  const address  = (body['House Name/No.'] ?? body.address ?? body.streetAddress ?? '') as string
  const postcode = (body['Postcode'] ?? body.postcode ?? '') as string
  const message  = (body['Write a message'] ?? body.message ?? body.subject ?? body.info ?? '') as string
  const jobType  = (body['Choose an option'] ?? body.jobType ?? body.services ?? body.service ?? '') as string

  if (!name && !email && !phone) return json({ error: 'No contact information provided' }, 400)

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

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
    return json({ error: error.message }, 500)
  }

  console.log(`New lead created from Wix form: ${name} (${data.id})`)
  return json({ success: true, lead_id: data.id }, 201)
})
