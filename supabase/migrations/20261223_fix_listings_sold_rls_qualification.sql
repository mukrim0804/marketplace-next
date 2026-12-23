-- Fix table-qualified column references inside RLS EXISTS subqueries
-- Applied to project jnhsxomoyymsgxzjckmc via Supabase MCP

drop policy if exists "Mark listing sold once paid order exists" on public.listings;
create policy "Mark listing sold once paid order exists"
  on public.listings
  for update
  to anon, authenticated
  using (status = 'available')
  with check (
    status = 'sold'
    and sold_at is not null
    and exists (
      select 1
      from public.orders o
      where o.listing_id = listings.id
        and o.status = 'paid'
    )
  );

drop policy if exists "Public can record valid paid orders" on public.orders;
create policy "Public can record valid paid orders"
  on public.orders
  for insert
  to anon, authenticated
  with check (
    stripe_checkout_session_id ~* '^cs_[A-Za-z0-9_]+$'
    and stripe_account_id ~* '^acct_[A-Za-z0-9]+$'
    and amount_cents >= 0
    and platform_fee_cents >= 0
    and buyer_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and exists (
      select 1
      from public.listings l
      where l.id = orders.listing_id
        and l.seller_email = orders.seller_email
    )
  );

drop policy if exists "Public can send valid seller messages" on public.messages;
create policy "Public can send valid seller messages"
  on public.messages
  for insert
  to anon, authenticated
  with check (
    char_length(btrim(message)) between 2 and 1000
    and buyer_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and seller_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and exists (
      select 1
      from public.listings l
      where l.id = messages.listing_id
        and l.seller_email = messages.seller_email
    )
  );
