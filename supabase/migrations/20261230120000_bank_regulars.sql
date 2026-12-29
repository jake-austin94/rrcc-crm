-- People who pay regularly with no invoice of their own: each payment gets one made for it, already paid.
create table public.bank_regulars (
  counterparty text primary key check (counterparty = lower(trim(counterparty))),
  lead_id      uuid not null references public.leads(id) on delete cascade,
  prefix       text not null,          -- invoice number is this and the date, such as INVSMITH181226
  description  text not null,
  max_pence    integer not null,       -- anything bigger is asked about as usual
  start_from   date not null,
  created_at   timestamptz not null default now()
);
alter table public.bank_regulars enable row level security;
create policy "Owner reads" on public.bank_regulars for select to authenticated using (public.is_crm_owner());
revoke all on public.bank_regulars from anon, authenticated;
grant select on public.bank_regulars to authenticated;

create function public.bank_invoice_regular() returns trigger
language plpgsql security definer set search_path = '' as $$
declare g public.bank_regulars; paid_on date := (new.occurred_at at time zone 'Europe/London')::date; num text; n int := 1; inv uuid;
begin
  if new.direction <> 'IN' or new.state <> 'review' or new.bank_status <> 'SETTLED' or new.hands_off then return null; end if;
  select * into g from public.bank_regulars
    where counterparty = lower(trim(new.counterparty)) and new.amount_pence <= max_pence and paid_on >= start_from;
  if not found then return null; end if;
  num := g.prefix || to_char(paid_on, 'DDMMYY');
  while exists (select 1 from public.invoices where invoice_number = num) loop
    n := n + 1; num := g.prefix || to_char(paid_on, 'DDMMYY') || '-' || n;
  end loop;
  insert into public.invoices (lead_id, invoice_number, price, invoice_date, notes, created_at)
    values (g.lead_id, num, new.amount_pence / 100.0, paid_on, g.description, new.occurred_at) returning id into inv;
  perform public.bank_match(new.id, inv, false, true);
  return null;
exception when others then
  -- One awkward payment must not stop the rest being read. It waits under "Needs you".
  raise warning 'bank_invoice_regular: %', sqlerrm;
  return null;
end $$;
revoke all on function public.bank_invoice_regular() from public, anon, authenticated;
create trigger bank_invoice_regular after insert or update of bank_status on public.bank_transactions
  for each row execute function public.bank_invoice_regular();
