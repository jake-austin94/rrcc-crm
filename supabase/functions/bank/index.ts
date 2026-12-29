// Supabase Edge Function: bank. Deploy with JWT checking off: handler.js checks every caller itself,
// because scheduled jobs use a shared key instead of a login. See BANK.md.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { handle } from './handler.js'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
Deno.serve((req: Request) => handle(req, { db, fetch }))
