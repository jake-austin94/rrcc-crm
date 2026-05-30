# R&R CRM — Setup Guide

## Overview
Next.js app hosted on Netlify, Supabase for database + auth, magic-link login.

---

## Step 1 — Supabase database setup

1. Log in to [supabase.com](https://supabase.com) and open your project
2. Go to **SQL Editor → New query**
3. Paste the entire contents of `supabase/schema.sql` and click **Run**
4. Go to **Authentication → URL Configuration** and set:
   - **Site URL**: `https://your-site.netlify.app`
   - **Redirect URLs**: `https://your-site.netlify.app/auth/callback`

---

## Step 2 — Environment variables

Copy `.env.local.example` to `.env.local` and fill in:

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API → anon/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API → service_role key |
| `WIX_WEBHOOK_SECRET` | Make up a long random string |

---

## Step 3 — Deploy to Netlify

1. Push this folder to a GitHub repo
2. In Netlify: **Add new site → Import from Git**
3. Build settings:
   - Build command: `npm run build`
   - Publish directory: `.next`
4. Install the **Essential Next.js** plugin (Netlify will prompt you)
5. Add all 4 environment variables in **Site settings → Environment variables**
6. Deploy — done!

---

## Step 4 — Import historical data

```bash
cd crm-v2
pip install supabase python-dotenv
python scripts/import_csv.py
```

The script reads the CSV and creates all 275 leads + their invoices in Supabase.

---

## Step 5 — First login

1. Visit your Netlify URL
2. Enter your email (`roofandrendercleaningco@gmail.com`)
3. Click the magic link in your inbox
4. You're in!

---

## Step 6 — Wix webhook (auto-create leads from contact form)

1. In Wix: **Automations → + New Automation**
2. Trigger: **Form submitted** (select your contact form)
3. Action: **Send a webhook**
4. URL: `https://your-site.netlify.app/api/webhook/wix`
5. Method: **POST**
6. Add header: `x-rrc-secret` = the value of your `WIX_WEBHOOK_SECRET`
7. Save and test — new form submissions will create leads automatically

---

## Daily workflow

- **New lead comes in** → appears in Leads → New Enquiry
- **After site visit** → move to Quoted, tap "Open Quote Generator" to build the PDF
- **Quote accepted** → move to Booked, create Invoice
- **Job done, paid** → tap "Mark Paid" on invoice — lead auto-moves to Paid
- **No reply in 7 days** → appears in Follow-ups with quick Call / WhatsApp / Email buttons
