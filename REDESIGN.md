# Roof & Render CRM redesign preview

This feature branch is isolated from main and does not deploy automatically. It retains the existing Supabase schema, authentication, Wix and quote-generator integrations, and legacy revenue overview.

## Included
- Responsive teal workspace shell, grouped sidebar and mobile menu.
- Today dashboard with new enquiries, quotes awaiting reply, booked jobs, cash actually received (date_paid), separate invoiced and unpaid totals.
- Week view based on the existing lead booking date. Opens the existing lead record; does not automatically move jobs.
- Automation studio: editable **local draft** settings, test-only switches, example messages and simulation history. No sending, booking, payment, supplier or live weather services are called.
- `/demo/` is intentionally accessible without authentication and uses synthetic data only, independent of the database. Demo weather rescheduling changes sample state only. Existing real routes retain AuthGate and Supabase RLS.
- The original period-based dashboard is now at `/overview/`; reports and every existing CRM route remain available.

## Run locally
```sh
npm ci
NEXT_PUBLIC_SUPABASE_URL=https://example.invalid NEXT_PUBLIC_SUPABASE_ANON_KEY=preview-only npm run dev
```
Open http://localhost:3000/rrcc-crm/demo/ for sample data. For authenticated CRM testing, use your own existing environment configuration with an isolated test database, never put credentials in source.

## Before activating live workflows
- Add a durable job/crew calendar with start/end, service/weather sensitivity, conflict checks, timezone and approval/audit records.
- Connect a forecast provider; define thresholds for each service and retain human approval for moves.
- Integrate Foner/telephony and approved messaging provider using server-side webhooks, idempotent queue, contact preferences, opt-outs, reply handling, retry limits and escalation.
- Record actual quote sent/reply events and invoice due dates, completion dates and review-request history. Stop on accepted/declined/replied/paid/opt-out or dispute.
- Use a scheduler (e.g. Supabase scheduled Edge Functions) and durable per-rule settings/action logs; secure all access and provider credentials. No fake success or performance numbers.
- Add stock records and consumption estimates before creating supply suggestions; no automatic purchase.
- Test with synthetic recipients, then verify authenticated routes and financial totals against a staging database. Get owner approval before deploying or enabling any outbound messaging or auto-rescheduling.

The preview uses no production customer records. The branch contains no database migrations or live automation jobs.
