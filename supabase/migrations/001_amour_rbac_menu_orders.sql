-- Amour Cafe: RBAC, Dynamic Menu, Website Orders, Reservations, Storage & Realtime
-- Idempotent migration safe for repeated execution.

create extension if not exists pgcrypto;

-- 1. Private helper schema (unexposed to PostgREST Data API)
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- 2. Tables
create table if not exists public.staff_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text unique not null,
  role text not null check (role in ('admin', 'manager')),
  is_active boolean not null default true,
  created_by uuid references public.staff_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  category text not null check (
    category in (
      'Signature Coffee',
      'Artisanal Teas',
      'All-Day Savoury',
      'Patisserie & Desserts',
      'Student Combos'
    )
  ),
  description text not null,
  price_inr integer not null check (price_inr >= 0),
  dietary_tag text not null default 'Vegetarian' check (
    dietary_tag in ('Vegetarian', 'Vegan', 'Eggetarian', 'Non-Vegetarian')
  ),
  prep_time_mins integer not null default 6 check (prep_time_mins > 0),
  image_path text not null,
  is_featured boolean not null default false,
  is_available boolean not null default true,
  is_archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  tracking_code text unique not null,
  tracking_token text unique,
  customer_name text not null,
  customer_phone text not null,
  order_type text not null default 'pickup' check (order_type in ('pickup', 'dine_in')),
  table_label text,
  notes text,
  source text not null default 'website',
  items jsonb not null,
  subtotal_inr integer not null check (subtotal_inr >= 0),
  tax_inr integer not null check (tax_inr >= 0),
  total_inr integer not null check (total_inr >= 0),
  status text not null default 'placed' check (
    status in ('placed', 'accepted', 'preparing', 'ready', 'completed', 'cancelled')
  ),
  cancel_reason text,
  is_seeded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  booking_code text unique not null,
  tracking_token text unique,
  customer_name text not null,
  customer_phone text not null,
  reservation_date date not null,
  time_slot text not null,
  guests integer not null check (guests > 0),
  special_request text,
  status text not null default 'confirmed' check (
    status in ('pending', 'confirmed', 'checked_in', 'completed', 'cancelled', 'no_show')
  ),
  is_seeded boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3. Indexes
create index if not exists idx_staff_profiles_role_active
  on public.staff_profiles (role, is_active);

create index if not exists idx_staff_profiles_created_by
  on public.staff_profiles (created_by);

create index if not exists idx_menu_items_active_category
  on public.menu_items (is_archived, category, is_featured, created_at);

create index if not exists idx_orders_source_created_at
  on public.orders (source, created_at desc);

create index if not exists idx_orders_status_created_at
  on public.orders (status, created_at desc);

create index if not exists idx_reservations_date_slot_status
  on public.reservations (reservation_date, time_slot, status);

-- 4. Functions & Triggers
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

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row
  execute function public.set_updated_at();

create or replace function private.current_staff_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role
  from public.staff_profiles
  where id = (select auth.uid())
    and is_active = true
  limit 1;
$$;

revoke all on function private.current_staff_role() from public, anon;
grant execute on function private.current_staff_role() to authenticated;

create or replace function private.request_header(header_name text)
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (nullif(current_setting('request.headers', true), '')::jsonb ->> lower(header_name)),
    ''
  );
$$;

grant execute on function private.request_header(text) to anon, authenticated;

create or replace function private.normalize_phone_digits(raw text)
returns text
language sql
immutable
set search_path = ''
as $$
  select right(regexp_replace(coalesce(raw, ''), '\D', '', 'g'), 10);
$$;

grant execute on function private.normalize_phone_digits(text) to anon, authenticated;

-- 5. Grants & Row Level Security
grant usage on schema public to anon, authenticated, service_role;

grant all on public.staff_profiles, public.menu_items, public.orders, public.reservations to service_role;

grant select on public.menu_items to anon, authenticated;
grant insert, update on public.menu_items to authenticated;

grant select, insert, update on public.orders to anon, authenticated;
grant select, insert, update on public.reservations to anon, authenticated;
grant select, insert, update on public.staff_profiles to authenticated;

alter table public.staff_profiles enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.reservations enable row level security;

-- staff_profiles policies
drop policy if exists staff_profiles_self_select on public.staff_profiles;
drop policy if exists staff_profiles_admin_select on public.staff_profiles;
drop policy if exists staff_profiles_select on public.staff_profiles;
create policy staff_profiles_select
  on public.staff_profiles
  for select
  to authenticated
  using (
    (select auth.uid()) = id
    or (select private.current_staff_role()) = 'admin'
  );

drop policy if exists staff_profiles_admin_insert on public.staff_profiles;
create policy staff_profiles_admin_insert
  on public.staff_profiles
  for insert
  to authenticated
  with check (
    (select private.current_staff_role()) = 'admin'
    and role = 'manager'
  );

drop policy if exists staff_profiles_admin_update on public.staff_profiles;
create policy staff_profiles_admin_update
  on public.staff_profiles
  for update
  to authenticated
  using ((select private.current_staff_role()) = 'admin')
  with check (
    (select private.current_staff_role()) = 'admin'
    and role in ('admin', 'manager')
  );

-- menu_items policies
drop policy if exists menu_items_public_select on public.menu_items;
create policy menu_items_public_select
  on public.menu_items
  for select
  to anon
  using (is_archived = false);

drop policy if exists menu_items_staff_select_all on public.menu_items;
drop policy if exists menu_items_auth_select on public.menu_items;
create policy menu_items_auth_select
  on public.menu_items
  for select
  to authenticated
  using (
    is_archived = false
    or (select private.current_staff_role()) in ('admin', 'manager')
  );

drop policy if exists menu_items_staff_insert on public.menu_items;
create policy menu_items_staff_insert
  on public.menu_items
  for insert
  to authenticated
  with check ((select private.current_staff_role()) in ('admin', 'manager'));

drop policy if exists menu_items_staff_update on public.menu_items;
create policy menu_items_staff_update
  on public.menu_items
  for update
  to authenticated
  using ((select private.current_staff_role()) in ('admin', 'manager'))
  with check ((select private.current_staff_role()) in ('admin', 'manager'));

-- orders policies
drop policy if exists orders_public_insert on public.orders;
create policy orders_public_insert
  on public.orders
  for insert
  to anon, authenticated
  with check (
    source = 'website'
    and status = 'placed'
    and is_seeded = false
    and total_inr >= 0
    and length(trim(customer_phone)) >= 7
  );

drop policy if exists orders_anon_lookup_own on public.orders;
create policy orders_anon_lookup_own
  on public.orders
  for select
  to anon
  using (
    upper(tracking_code) = upper((select private.request_header('x-tracking-code')))
    and private.normalize_phone_digits(customer_phone) =
      private.normalize_phone_digits((select private.request_header('x-customer-phone')))
    and length(private.normalize_phone_digits((select private.request_header('x-customer-phone')))) >= 8
  );

drop policy if exists orders_anon_cancel_own on public.orders;
create policy orders_anon_cancel_own
  on public.orders
  for update
  to anon
  using (
    upper(tracking_code) = upper((select private.request_header('x-tracking-code')))
    and private.normalize_phone_digits(customer_phone) =
      private.normalize_phone_digits((select private.request_header('x-customer-phone')))
    and length(private.normalize_phone_digits((select private.request_header('x-customer-phone')))) >= 8
    and status in ('placed', 'accepted')
  )
  with check (status = 'cancelled');

drop policy if exists orders_staff_select on public.orders;
create policy orders_staff_select
  on public.orders
  for select
  to authenticated
  using ((select private.current_staff_role()) in ('admin', 'manager'));

drop policy if exists orders_staff_update on public.orders;
create policy orders_staff_update
  on public.orders
  for update
  to authenticated
  using ((select private.current_staff_role()) in ('admin', 'manager'))
  with check ((select private.current_staff_role()) in ('admin', 'manager'));

-- reservations policies
drop policy if exists reservations_public_insert on public.reservations;
create policy reservations_public_insert
  on public.reservations
  for insert
  to anon, authenticated
  with check (
    status = 'confirmed'
    and is_seeded = false
    and guests > 0
    and length(trim(customer_phone)) >= 7
  );

drop policy if exists reservations_anon_lookup_own on public.reservations;
create policy reservations_anon_lookup_own
  on public.reservations
  for select
  to anon
  using (
    upper(booking_code) = upper((select private.request_header('x-booking-code')))
    and private.normalize_phone_digits(customer_phone) =
      private.normalize_phone_digits((select private.request_header('x-customer-phone')))
    and length(private.normalize_phone_digits((select private.request_header('x-customer-phone')))) >= 8
  );

drop policy if exists reservations_anon_cancel_own on public.reservations;
create policy reservations_anon_cancel_own
  on public.reservations
  for update
  to anon
  using (
    upper(booking_code) = upper((select private.request_header('x-booking-code')))
    and private.normalize_phone_digits(customer_phone) =
      private.normalize_phone_digits((select private.request_header('x-customer-phone')))
    and length(private.normalize_phone_digits((select private.request_header('x-customer-phone')))) >= 8
    and status in ('pending', 'confirmed')
  )
  with check (status = 'cancelled');

drop policy if exists reservations_staff_select on public.reservations;
create policy reservations_staff_select
  on public.reservations
  for select
  to authenticated
  using ((select private.current_staff_role()) in ('admin', 'manager'));

drop policy if exists reservations_staff_update on public.reservations;
create policy reservations_staff_update
  on public.reservations
  for update
  to authenticated
  using ((select private.current_staff_role()) in ('admin', 'manager'))
  with check ((select private.current_staff_role()) in ('admin', 'manager'));

-- 6. Storage bucket for menu item photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'menu-images',
  'menu-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists menu_images_public_read on storage.objects;
create policy menu_images_public_read
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'menu-images');

drop policy if exists menu_images_staff_insert on storage.objects;
create policy menu_images_staff_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'menu-images'
    and (select private.current_staff_role()) in ('admin', 'manager')
  );

drop policy if exists menu_images_staff_update on storage.objects;
create policy menu_images_staff_update
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'menu-images'
    and (select private.current_staff_role()) in ('admin', 'manager')
  )
  with check (
    bucket_id = 'menu-images'
    and (select private.current_staff_role()) in ('admin', 'manager')
  );

-- 7. Realtime publication for live manager operations console
do $$
declare
  tbl text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach tbl in array array['orders', 'reservations', 'menu_items'] loop
      if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = tbl
      ) then
        execute format('alter publication supabase_realtime add table public.%I', tbl);
      end if;
    end loop;
  end if;
end $$;
