-- Starling payments, expenses and receipts. See BANK.md.
-- The browser can only READ these tables. Every change goes through the functions below,
-- which check it's the owner (or the bank edge function) asking.

create extension if not exists supabase_vault;

-- Who owns this CRM. Seeded with the only login that exists; a second sign-up sees none of this.
create table public.crm_owners (user_id uuid primary key references auth.users(id) on delete cascade);
insert into public.crm_owners (user_id) select id from auth.users order by created_at limit 1;
alter table public.crm_owners enable row level security;

create function public.is_crm_owner() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.crm_owners where user_id = auth.uid()) $$;

create function public.bank_guard() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_crm_owner() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
end $$;

create table public.bank_connection (
  id            boolean primary key default true check (id),
  account_uid   text not null,
  category_uid  text not null,
  account_name  text,
  start_from    date not null,
  connected_at  timestamptz not null default now(),
  synced_to     timestamptz,           -- everything changed before this has been read
  last_sync_at  timestamptz,
  last_error    text
);

create table public.bank_transactions (
  id            uuid primary key default gen_random_uuid(),
  feed_uid      text not null unique,
  direction     text not null check (direction in ('IN','OUT')),
  amount_pence  integer not null check (amount_pence >= 0),
  counterparty  text not null default '',
  reference     text not null default '',
  source        text not null default '',
  occurred_at   timestamptz not null,
  bank_status   text not null,
  -- IN:  review | matched | not_customer      OUT: needs_receipt | has_receipt | no_receipt | not_expense
  state         text not null check (
    (direction = 'IN'  and state in ('review','matched','not_customer')) or
    (direction = 'OUT' and state in ('needs_receipt','has_receipt','no_receipt','not_expense'))),
  suggestions   uuid[] not null default '{}',   -- invoices worth offering when it isn't sure
  expense_type  text,
  business      text not null default 'roof_render' check (business in ('roof_render','foner')),
  hands_off     boolean not null default false,  -- you undid or changed this one, so it's never matched automatically again
  asked_at      timestamptz,                    -- when the receipt was last asked for by email
  created_at    timestamptz not null default now()
);
create index on public.bank_transactions (occurred_at desc);

create table public.invoice_payments (
  tx_id           uuid primary key references public.bank_transactions(id) on delete cascade,
  invoice_id      uuid not null references public.invoices(id) on delete cascade,
  amount_pence    integer not null,
  already_counted boolean not null,   -- the invoice had this money on it before the bank was read
  automatic       boolean not null,
  created_at      timestamptz not null default now()
);
create index on public.invoice_payments (invoice_id);

create table public.receipts (
  id            uuid primary key default gen_random_uuid(),
  tx_id         uuid references public.bank_transactions(id) on delete set null,
  source        text not null check (source in ('photo','email')),
  storage_path  text,
  filename      text,
  supplier      text,
  subject       text,
  amount_pence  integer,
  receipt_date  date,
  email_key     text unique,          -- Gmail message id, so one email is never added twice
  dismissed     boolean not null default false,
  hands_off     boolean not null default false,
  created_at    timestamptz not null default now()
);
create index on public.receipts (tx_id);

do $$ declare t text; begin
  foreach t in array array['bank_connection','bank_transactions','invoice_payments','receipts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Owner reads" on public.%I for select to authenticated using (public.is_crm_owner())', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
revoke all on public.crm_owners from anon, authenticated;

-- ── Payments in ──────────────────────────────────────────────────────────────
create function public.bank_match(p_tx uuid, p_invoice uuid, p_already_counted boolean, p_automatic boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.bank_transactions; i public.invoices; paid numeric; counted boolean;
begin
  perform public.bank_guard();
  select * into t from public.bank_transactions where id = p_tx for update;
  if not found or t.direction <> 'IN' or t.bank_status <> 'SETTLED' then raise exception 'That payment can''t be matched'; end if;
  if t.state = 'matched' then raise exception 'That payment is already matched'; end if;
  select * into i from public.invoices where id = p_invoice for update;
  if not found then raise exception 'Invoice not found'; end if;

  -- An invoice already marked paid never has money added to it a second time.
  counted := p_already_counted or i.status = 'paid';
  insert into public.invoice_payments (tx_id, invoice_id, amount_pence, already_counted, automatic)
    values (t.id, i.id, t.amount_pence, counted, p_automatic);
  update public.bank_transactions set state = 'matched', suggestions = '{}' where id = t.id;

  if not counted then
    paid := coalesce(i.total_paid, 0) + t.amount_pence / 100.0;
    if paid >= i.price + i.tip then
      update public.invoices set total_paid = paid, status = 'paid', payment_method = 'Bank Transfer',
        date_paid = (t.occurred_at at time zone 'Europe/London')::date where id = i.id;
      update public.leads set progress = 'Paid' where id = i.lead_id and progress = 'Invoiced';
    else
      update public.invoices set total_paid = paid where id = i.id;
    end if;
  end if;
end $$;

create function public.bank_unmatch(p_tx uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.invoice_payments; i public.invoices; paid numeric;
begin
  perform public.bank_guard();
  delete from public.invoice_payments where tx_id = p_tx returning * into a;
  if not found then raise exception 'That payment isn''t matched'; end if;
  update public.bank_transactions set state = 'review', hands_off = true where id = p_tx;
  if not a.already_counted then
    select * into i from public.invoices where id = a.invoice_id for update;
    paid := greatest(coalesce(i.total_paid, 0) - a.amount_pence / 100.0, 0);
    if paid < i.price + i.tip and i.status = 'paid' then
      update public.invoices set total_paid = nullif(paid, 0), status = 'unpaid', date_paid = null, payment_method = null where id = i.id;
      update public.leads set progress = 'Invoiced' where id = i.lead_id and progress = 'Paid';
    else
      update public.invoices set total_paid = nullif(paid, 0) where id = i.id;
    end if;
  end if;
end $$;

create function public.bank_set_not_customer(p_tx uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.bank_guard();
  update public.bank_transactions set state = case when p_on then 'not_customer' else 'review' end, hands_off = true
    where id = p_tx and direction = 'IN' and state <> 'matched';
  if not found then raise exception 'Undo the match first'; end if;
end $$;

-- ── Expenses ─────────────────────────────────────────────────────────────────
create function public.bank_set_expense(p_tx uuid, p_type text, p_business text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.bank_guard();
  update public.bank_transactions set expense_type = coalesce(p_type, expense_type), business = coalesce(p_business, business)
    where id = p_tx and direction = 'OUT';
end $$;

-- p_state: no_receipt (there isn't one), not_expense (own money, transfer), needs_receipt (put it back)
create function public.bank_set_receipt_state(p_tx uuid, p_state text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.bank_guard();
  if p_state not in ('no_receipt','not_expense','needs_receipt') then raise exception 'Unknown state'; end if;
  update public.bank_transactions set state = p_state
    where id = p_tx and direction = 'OUT' and state <> 'has_receipt';
  if not found then raise exception 'Remove the receipt first'; end if;
end $$;

create function public.bank_add_photo(p_tx uuid, p_path text, p_filename text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.bank_guard();
  update public.bank_transactions set state = 'has_receipt' where id = p_tx and direction = 'OUT';
  if not found then raise exception 'Expense not found'; end if;
  insert into public.receipts (tx_id, source, storage_path, filename) values (p_tx, 'photo', p_path, p_filename);
end $$;

create function public.bank_link_receipt(p_receipt uuid, p_tx uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.bank_guard();
  update public.bank_transactions set state = 'has_receipt' where id = p_tx and direction = 'OUT';
  if not found then raise exception 'Expense not found'; end if;
  update public.receipts set tx_id = p_tx, dismissed = false where id = p_receipt;
  if not found then raise exception 'Receipt not found'; end if;
end $$;

-- Takes a receipt off an expense. The receipt itself is kept, waiting for the right one.
create function public.bank_unlink_receipt(p_receipt uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t uuid;
begin
  perform public.bank_guard();
  select tx_id into t from public.receipts where id = p_receipt for update;
  update public.receipts set tx_id = null, hands_off = true where id = p_receipt;
  update public.bank_transactions set state = 'needs_receipt'
    where id = t and not exists (select 1 from public.receipts where tx_id = t);
end $$;

create function public.bank_dismiss_receipt(p_receipt uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.bank_guard();
  update public.receipts set dismissed = true where id = p_receipt and tx_id is null;
end $$;

-- ── The Starling key and the shared key for scheduled jobs live in Vault ─────
create function public.bank_secret(p_name text) returns text
language sql stable security definer set search_path = '' as
$$ select decrypted_secret from vault.decrypted_secrets where name = p_name and p_name in ('starling_token','bank_job_key') $$;

create function public.bank_save_token(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
declare s uuid;
begin
  select id into s from vault.secrets where name = 'starling_token';
  if p_token is null then delete from vault.secrets where id = s;
  elsif s is null then perform vault.create_secret(p_token, 'starling_token');
  else perform vault.update_secret(s, p_token);
  end if;
end $$;
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'bank_job_key')
  where not exists (select 1 from vault.secrets where name = 'bank_job_key');

-- Postgres lets everyone run a new function unless told otherwise.
do $$ declare f text; begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'bank\_%' or p.proname = 'is_crm_owner') loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated';
    execute 'grant execute on function ' || f || ' to service_role';
    if f not like 'bank_secret(%' and f not like 'bank_save_token(%' and f not like 'bank_guard(%' then
      execute 'grant execute on function ' || f || ' to authenticated';
    end if;
  end loop;
end $$;

-- ── Receipt pictures: a private bucket only the owner can open ───────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('receipts', 'receipts', false, 15728640, array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf'])
  on conflict (id) do nothing;
create policy "Owner reads receipts" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and public.is_crm_owner());
create policy "Owner adds receipts" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and public.is_crm_owner());
