# Payments, expenses and receipts

The Money pages read the Roof & Render Starling account, match payments to invoices, and keep a receipt for each expense.

**Nothing on this page is live until the go-live steps have been done.**

## How it works

| Part | Where |
|---|---|
| Tables, access rules, key storage | `supabase/migrations/20261230100000_bank_and_expenses.sql` |
| Reads Starling, does the matching | `supabase/functions/bank/` (`logic.js` has the rules, `handler.js` the rest) |
| Screens | `src/app/money/` |
| Emailed receipts, and the evening email asking for photos | n8n workflow "Roof & Render - Find emailed receipts" (`HY5uG3ZshsINLkE7`) |

- **Read only.** The function only ever sends GET requests to Starling. It also refuses a key that has any permission beyond reading.
- **The Starling key** is typed into Money > Bank connection and stored in Supabase Vault. No page or login can read it back.
- **Who can see it.** Only user ids in `crm_owners`. Other CRM logins get nothing.
- **Invoices are marked paid automatically** only when the amount matches, the surname or invoice number matches, and one invoice fits. Everything else waits under "Needs you". Undoing a match stops it being matched again by itself.
- **Emailed receipts** are attached when the amount matches and the supplier's name does too, or it is the only payment of that amount within three days. A receipt with no pound total (dollars) needs the supplier's name, within three days, and only one payment that fits.

## Tests

    node --experimental-default-type=module --test supabase/functions/bank/logic.test.mjs

## Go live

1. **Back up.** Export the CRM database first. The free Supabase plan keeps no backups.
2. **Database.** Run the migration. It makes the existing CRM login the owner; check `crm_owners` holds exactly one row, the right one.
3. **Function.** Deploy `supabase/functions/bank` with JWT checking **off** (`verify_jwt: false`). It checks every caller itself.
4. **Website.** `npm ci`, then build with `NEXT_PUBLIC_APP_BASE=""` and the two public Supabase values from `.github/workflows/deploy.yml`, and publish `out/` to Cloudflare using `wrangler.jsonc`. Add the new address to Supabase > Authentication > URL Configuration.
   - GitHub Pages needs a paid GitHub plan while this repository is private, and its one deploy failed because there was no `package-lock.json`.
   - The old Netlify site still works and is the one in daily use. Leave it up until nothing calls its `/api` addresses.
5. **Starling key.** At developer.starlingbank.com, Personal Access, make a token with only `account:read`, `account-list:read`, `balance:read` and `transaction:read`. Paste it into Money > Bank connection.
6. **Hourly check.** Run the SQL below.
7. **Email.** In n8n, connect the Roof & Render Gmail, and choose it on all three Gmail steps: n8n fills in the foner inbox by itself. Switch those steps on. Add a Header Auth credential named `x-job-key` holding `bank_job_key` from Vault, and choose it on the three CRM steps. Run once by hand, then publish.

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('bank-sync', '7 * * * *', $$
  select net.http_post(
    url := 'https://hsusrpcutidavgmagkch.supabase.co/functions/v1/bank',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-job-key', (select decrypted_secret from vault.decrypted_secrets where name = 'bank_job_key')),
    body := '{"action":"sync"}'::jsonb,
    timeout_milliseconds := 60000)
$$);
```

## Turning it off

`select cron.unschedule('bank-sync');`, unpublish the n8n workflow, press Disconnect on the Bank connection page, and delete the token at Starling.
