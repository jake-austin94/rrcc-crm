# R&R CRM — Setup Guide

## Overview
Static Next.js app hosted free on **GitHub Pages** (`https://jake-austin94.github.io/rrcc-crm/`).
Supabase provides the database, login, and two Edge Functions for the Wix form and the Quote App.

---

## Step 1 — Supabase database setup

1. Open your Supabase project → **SQL Editor → New query**
2. Paste the contents of `supabase/schema.sql` and click **Run**
3. **Authentication → URL Configuration**:
   - **Site URL**: `https://jake-austin94.github.io/rrcc-crm/`
   - **Redirect URLs**: `https://jake-austin94.github.io/rrcc-crm/**`
4. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up"

---

## Step 2 — Deploy to GitHub Pages

1. Repo → **Settings → Pages** → Source: **GitHub Actions**
2. The Supabase URL and the public anon key are set in `.github/workflows/deploy.yml`
   (they are public by design — row-level security protects the data).
3. Push to `main` — `.github/workflows/deploy.yml` builds and publishes automatically.

---

## Step 3 — Edge Functions (replace the old /api routes)

Deployed from `supabase/functions/`:

| Function | URL | Secret it needs |
|---|---|---|
| `wix-webhook` | `https://<ref>.supabase.co/functions/v1/wix-webhook` | `WIX_WEBHOOK_SECRET` |
| `quote-app-save` | `https://<ref>.supabase.co/functions/v1/quote-app-save` | `QUOTE_APP_API_KEY` |

Set the secrets in **Supabase → Edge Functions → Secrets**.
- **Wix**: Automations → webhook URL = the `wix-webhook` URL, header `x-rrc-secret` = your secret.
- **Quote App**: ⚙ CRM button → URL = the `quote-app-save` URL, key = `QUOTE_APP_API_KEY`.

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

1. Visit `https://jake-austin94.github.io/rrcc-crm/`
2. Enter your email (`roofandrendercleaningco@gmail.com`)
3. Click the magic link in your inbox
4. You're in!

---

## Daily workflow

- **New lead comes in** → appears in Leads → New Enquiry
- **After site visit** → move to Quoted, tap "Open Quote Generator" to build the PDF
- **Quote accepted** → move to Booked, create Invoice
- **Job done, paid** → tap "Mark Paid" on invoice — lead auto-moves to Paid
- **No reply in 7 days** → appears in Follow-ups with quick Call / WhatsApp / Email buttons
