-- Checked-in Supabase migration for Marketplace (Test 3)
-- Applied to project jnhsxomoyymsgxzjckmc via Supabase MCP

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 2 and 120),
  description text not null default '' check (char_length(btrim(description)) <= 2000),
  price numeric(10, 2) not null check (price >= 0 and price <= 9999999.99),
  category text not null check (
    category in (
      'Vehicles',
      'Property Rentals',
      'Apparel',
      'Classifieds',
      'Electronics',
      'Entertainment',
      'Family',
      'Free Stuff',
      'Garden & Outdoor',
      'Hobbies',
      'Home Goods',
      'Home Improvement',
      'Home Sales',
      'Musical Instruments',
      'Office Supplies',
      'Pet Supplies',
      'Sporting Goods',
      'Toys & Games'
    )
  ),
  seller_email text not null check (
    seller_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and char_length(seller_email) <= 255
  ),
  image_url text check (image_url is null or image_url ~* '^https://'),
  location text not null default 'Palo Alto, CA' check (char_length(btrim(location)) between 2 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists listings_set_updated_at on public.listings;
create trigger listings_set_updated_at
  before update on public.listings
  for each row
  execute function public.set_updated_at();

create index if not exists listings_created_at_idx
  on public.listings (created_at desc, id desc);

create index if not exists listings_category_created_at_idx
  on public.listings (category, created_at desc, id desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  buyer_email text not null check (
    buyer_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and char_length(buyer_email) <= 255
  ),
  seller_email text not null check (
    seller_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and char_length(seller_email) <= 255
  ),
  message text not null check (char_length(btrim(message)) between 2 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists messages_listing_id_created_at_idx
  on public.messages (listing_id, created_at desc);

grant select, insert on public.listings to anon, authenticated;
grant select, insert on public.messages to anon, authenticated;

alter table public.listings enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Public can view marketplace listings" on public.listings;
create policy "Public can view marketplace listings"
  on public.listings
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can create valid marketplace listings" on public.listings;
create policy "Public can create valid marketplace listings"
  on public.listings
  for insert
  to anon, authenticated
  with check (
    char_length(btrim(title)) between 2 and 120
    and char_length(btrim(description)) <= 2000
    and price >= 0
    and price <= 9999999.99
    and char_length(btrim(location)) between 2 and 120
    and seller_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    and (image_url is null or image_url ~* '^https://')
  );

drop policy if exists "Public can view listing messages" on public.messages;
create policy "Public can view listing messages"
  on public.messages
  for select
  to anon, authenticated
  using (true);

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
      where l.id = listing_id
        and l.seller_email = seller_email
    )
  );

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'listings'
  ) then
    alter publication supabase_realtime add table public.listings;
  end if;
end
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'listing-images',
  'listing-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read listing images" on storage.objects;
create policy "Public can read listing images"
  on storage.objects
  for select
  to public
  using (bucket_id = 'listing-images');

drop policy if exists "Public can upload valid listing images" on storage.objects;
create policy "Public can upload valid listing images"
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'listing-images'
    and name ~* '^(uploads|seed)/[a-z0-9_-]+\.(jpg|jpeg|png|webp|gif)$'
  );
