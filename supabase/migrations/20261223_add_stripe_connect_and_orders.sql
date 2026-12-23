-- Checked-in Supabase migration for Stripe Connect & Orders (Test 4)
-- Applied to project jnhsxomoyymsgxzjckmc via Supabase MCP

create table if not exists public.seller_accounts (
  email text primary key check (
    email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and char_length(email) <= 255
  ),
  stripe_account_id text not null unique check (
    stripe_account_id ~* '^acct_[A-Za-z0-9]+$'
  ),
  onboarding_complete boolean not null default false,
  charges_enabled boolean not null default false,
  payouts_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists seller_accounts_set_updated_at on public.seller_accounts;
create trigger seller_accounts_set_updated_at
  before update on public.seller_accounts
  for each row
  execute function public.set_updated_at();

alter table public.listings
  add column if not exists status text not null default 'available'
    check (status in ('available', 'sold')),
  add column if not exists sold_at timestamptz;

create index if not exists listings_status_created_at_idx
  on public.listings (status, created_at desc);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  stripe_checkout_session_id text not null unique check (
    stripe_checkout_session_id ~* '^cs_[A-Za-z0-9_]+$'
  ),
  stripe_payment_intent_id text,
  stripe_account_id text not null check (
    stripe_account_id ~* '^acct_[A-Za-z0-9]+$'
  ),
  seller_email text not null check (
    seller_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and char_length(seller_email) <= 255
  ),
  buyer_email text not null check (
    buyer_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and char_length(buyer_email) <= 255
  ),
  amount_cents integer not null check (amount_cents >= 0),
  platform_fee_cents integer not null check (platform_fee_cents >= 0),
  currency text not null default 'usd' check (char_length(currency) = 3),
  status text not null default 'paid' check (status in ('paid', 'pending', 'refunded')),
  created_at timestamptz not null default now()
);

create index if not exists orders_listing_id_idx
  on public.orders (listing_id);

create index if not exists orders_created_at_idx
  on public.orders (created_at desc);

grant select, insert, update on public.seller_accounts to anon, authenticated;
grant select, insert on public.orders to anon, authenticated;
grant update (status, sold_at, updated_at) on public.listings to anon, authenticated;

alter table public.seller_accounts enable row level security;
alter table public.orders enable row level security;

drop policy if exists "Public can view seller onboarding status" on public.seller_accounts;
create policy "Public can view seller onboarding status"
  on public.seller_accounts
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can register valid seller accounts" on public.seller_accounts;
create policy "Public can register valid seller accounts"
  on public.seller_accounts
  for insert
  to anon, authenticated
  with check (
    email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and stripe_account_id ~* '^acct_[A-Za-z0-9]+$'
  );

drop policy if exists "Public can refresh seller onboarding status" on public.seller_accounts;
create policy "Public can refresh seller onboarding status"
  on public.seller_accounts
  for update
  to anon, authenticated
  using (stripe_account_id ~* '^acct_[A-Za-z0-9]+$')
  with check (
    email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and stripe_account_id ~* '^acct_[A-Za-z0-9]+$'
  );

drop policy if exists "Public can view completed orders" on public.orders;
create policy "Public can view completed orders"
  on public.orders
  for select
  to anon, authenticated
  using (true);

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
      where l.id = listing_id
        and l.seller_email = seller_email
    )
  );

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
      where o.listing_id = id
        and o.status = 'paid'
    )
  );
