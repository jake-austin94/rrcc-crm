-- ============================================================
-- R&R CRM  —  Supabase Schema
-- Run this in the Supabase SQL Editor (Dashboard → SQL Editor → New query)
-- ============================================================

-- Enable UUID extension (already on by default in Supabase)
create extension if not exists "uuid-ossp";

-- ── LEADS ────────────────────────────────────────────────────
-- A lead is anyone who has contacted you, from first enquiry through to paid job.
create table if not exists leads (
  id            uuid primary key default uuid_generate_v4(),
  name          text not null,
  address       text,
  town          text,
  postcode      text,
  email         text,
  phone         text,

  -- Pipeline stage
  progress      text not null default 'New Enquiry'
                check (progress in (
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
                  'Not Available'
                )),

  job_type      text,           -- comma-separated services e.g. "Roof Clean, Render Clean"
  contact_method text,          -- how they got in touch
  notes         text,
  source        text,           -- 'wix_form' | 'manual' | 'import'

  job_booked_at timestamptz,    -- date/time the job is scheduled
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Auto-update updated_at
create or replace function update_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger leads_updated_at
  before update on leads
  for each row execute function update_updated_at();

-- ── QUOTES ───────────────────────────────────────────────────
create table if not exists quotes (
  id            uuid primary key default uuid_generate_v4(),
  lead_id       uuid not null references leads(id) on delete cascade,
  quote_number  text unique not null,   -- e.g. RRC-2025-042
  status        text not null default 'draft'
                check (status in ('draft','sent','accepted','declined')),
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create trigger quotes_updated_at
  before update on quotes
  for each row execute function update_updated_at();

-- ── QUOTE ITEMS ───────────────────────────────────────────────
create table if not exists quote_items (
  id            uuid primary key default uuid_generate_v4(),
  quote_id      uuid not null references quotes(id) on delete cascade,
  service_type  text not null default 'custom',
  description   text not null,
  subdesc       text not null default '',
  pricing_type  text not null default 'flat' check (pricing_type in ('flat','m2','tbc')),
  quantity      numeric not null default 1,
  unit_price    numeric not null default 0,
  m2            numeric,
  price_per_m2  numeric,
  is_or         boolean not null default false,   -- "OR" alternative option
  is_optional   boolean not null default false,
  sort_order    integer not null default 0
);

-- ── INVOICES ─────────────────────────────────────────────────
create table if not exists invoices (
  id              uuid primary key default uuid_generate_v4(),
  lead_id         uuid not null references leads(id) on delete cascade,
  quote_id        uuid references quotes(id) on delete set null,
  invoice_number  text unique not null,   -- e.g. 25001 (your existing format)
  status          text not null default 'unpaid'
                  check (status in ('unpaid','paid','overdue')),
  price           numeric not null default 0,
  tip             numeric not null default 0,
  total_paid      numeric,
  payment_method  text check (payment_method in ('Bank Transfer','Cash','Cheque')),
  date_paid       date,
  invoice_date    date not null default current_date,  -- date the invoice was issued (dashboard chart)
  notes           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger invoices_updated_at
  before update on invoices
  for each row execute function update_updated_at();

-- ── FOLLOW-UPS ───────────────────────────────────────────────
-- Log of outreach attempts for leads who haven't responded
create table if not exists follow_ups (
  id          uuid primary key default uuid_generate_v4(),
  lead_id     uuid not null references leads(id) on delete cascade,
  method      text,    -- 'whatsapp' | 'email' | 'phone' | 'sms'
  notes       text,
  created_at  timestamptz not null default now()
);

-- ── ROW LEVEL SECURITY ────────────────────────────────────────
-- Lock every table down: only authenticated users can read/write.
-- Since you're the only user, this means only you (after magic-link login).

alter table leads       enable row level security;
alter table quotes      enable row level security;
alter table quote_items enable row level security;
alter table invoices    enable row level security;
alter table follow_ups  enable row level security;

-- Policy: authenticated users get full access
create policy "Auth users: full access" on leads
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "Auth users: full access" on quotes
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "Auth users: full access" on quote_items
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "Auth users: full access" on invoices
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "Auth users: full access" on follow_ups
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- ── USEFUL VIEWS ─────────────────────────────────────────────
-- Dashboard pipeline count
create or replace view pipeline_summary as
  select progress, count(*) as total
  from leads
  group by progress
  order by total desc;

-- Quotes awaiting reply (sent but not responded in 7+ days)
create or replace view quotes_awaiting_reply as
  select
    q.id,
    q.quote_number,
    q.created_at,
    q.updated_at,
    l.id    as lead_id,
    l.name  as lead_name,
    l.phone as lead_phone,
    l.email as lead_email,
    l.town  as lead_town,
    now() - q.updated_at as age
  from quotes q
  join leads l on q.lead_id = l.id
  where q.status = 'sent'
    and q.updated_at < now() - interval '7 days'
  order by q.updated_at asc;


-- ── Added later ──────────────────────────────────────────────────────────────
-- Invoice date (used by the dashboard "Invoiced" chart)
alter table invoices add column if not exists invoice_date date not null default current_date;

-- Views must respect row-level security (otherwise the public anon key can read them)
alter view pipeline_summary set (security_invoker = true);
alter view quotes_awaiting_reply set (security_invoker = true);
revoke select on pipeline_summary from anon;
revoke select on quotes_awaiting_reply from anon;
