-- The pages only show payments since the start date on the bank connection. Earlier ones already read are kept, just
-- not shown, so moving the date back brings them straight in again.
drop policy "Owner reads" on public.bank_transactions;
create policy "Owner reads" on public.bank_transactions for select to authenticated
  using (public.is_crm_owner() and occurred_at >= (select c.start_from::timestamp at time zone 'Europe/London' from public.bank_connection c));
