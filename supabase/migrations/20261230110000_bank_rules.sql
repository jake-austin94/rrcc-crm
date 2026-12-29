-- Standing rules for someone the business always pays, or is always paid by, for the same reason.
-- Looked up when a payment first arrives, so a change made by hand afterwards is kept.
create table public.bank_rules (
  counterparty text not null check (counterparty = lower(trim(counterparty))),
  direction    text not null check (direction in ('IN','OUT')),
  state        text not null check (
    (direction = 'IN' and state = 'not_customer') or (direction = 'OUT' and state in ('no_receipt','not_expense'))),
  note         text,
  created_at   timestamptz not null default now(),
  primary key (counterparty, direction)
);
alter table public.bank_rules enable row level security;
create policy "Owner reads" on public.bank_rules for select to authenticated using (public.is_crm_owner());
revoke all on public.bank_rules from anon, authenticated;
grant select on public.bank_rules to authenticated;

create function public.bank_apply_rule() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select r.state into new.state from public.bank_rules r
    where r.counterparty = lower(trim(new.counterparty)) and r.direction = new.direction
  union all select new.state limit 1;
  return new;
end $$;
revoke all on function public.bank_apply_rule() from public, anon, authenticated;
create trigger bank_apply_rule before insert on public.bank_transactions
  for each row execute function public.bank_apply_rule();
