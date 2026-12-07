-- CampusLoop schema

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type public.user_role as enum ('user', 'admin');

create type public.item_condition as enum (
  'new',
  'like_new',
  'good',
  'fair'
);

create type public.listing_status as enum ('available', 'sold');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- One row per auth user. id matches auth.users.id.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  email text not null,
  contact_info text not null default '',
  role public.user_role not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_length check (char_length(display_name) between 1 and 80),
  constraint profiles_email_length check (char_length(email) between 3 and 320)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now(),
  constraint categories_name_length check (char_length(name) between 1 and 40)
);

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete restrict,
  title text not null,
  description text not null,
  price numeric(10, 2) not null,
  condition public.item_condition not null,
  status public.listing_status not null default 'available',
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listings_title_length check (char_length(title) between 1 and 120),
  constraint listings_description_length check (char_length(description) between 1 and 2000),
  constraint listings_price_nonnegative check (price >= 0)
);

-- ---------------------------------------------------------------------------
-- Indexes for search, category filter, and "my listings"
-- ---------------------------------------------------------------------------

create index listings_status_idx on public.listings (status);
create index listings_category_id_idx on public.listings (category_id);
create index listings_seller_id_idx on public.listings (seller_id);
create index listings_created_at_idx on public.listings (created_at desc);
create index listings_price_idx on public.listings (price);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger listings_set_updated_at
before update on public.listings
for each row execute function public.set_updated_at();

-- True when the signed-in user is an administrator.
-- security definer avoids a recursive read against profiles RLS.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- Create a profile when Supabase Auth inserts a user.
-- display_name and contact_info can be passed in signUp options.data.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, email, contact_info)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      split_part(new.email, '@', 1)
    ),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'contact_info', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- A user may edit their own name and contact info, not their role.
-- The SQL Editor and the service role have a null auth.uid(), so an
-- instructor or teammate can still promote the first admin from SQL.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null
     and not public.is_admin() then
    raise exception 'Only an administrator can change roles';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_role
before update on public.profiles
for each row execute function public.protect_profile_role();

create or replace function public.protect_listing_seller()
returns trigger
language plpgsql
as $$
begin
  if new.seller_id is distinct from old.seller_id then
    raise exception 'The seller of a listing cannot be changed';
  end if;
  return new;
end;
$$;

create trigger listings_protect_seller
before update on public.listings
for each row execute function public.protect_listing_seller();

-- ---------------------------------------------------------------------------
-- Row level security
-- Visitor: read categories and available listings.
-- User: read their own profile and manage their own listings.
-- Admin: manage categories, users' roles, and any listing.
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.listings enable row level security;

grant usage on schema public to anon, authenticated;

grant select, update on public.profiles to authenticated;

grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;

grant select on public.listings to anon, authenticated;
grant insert, update, delete on public.listings to authenticated;

create policy "profiles_select_signed_in"
on public.profiles
for select
to authenticated
using (id = auth.uid() or public.is_admin());

create policy "profiles_update_own_or_admin"
on public.profiles
for update
to authenticated
using (id = auth.uid() or public.is_admin())
with check (id = auth.uid() or public.is_admin());

create policy "categories_select_public"
on public.categories
for select
to anon, authenticated
using (true);

create policy "categories_insert_admin"
on public.categories
for insert
to authenticated
with check (public.is_admin());

create policy "categories_update_admin"
on public.categories
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "categories_delete_admin"
on public.categories
for delete
to authenticated
using (public.is_admin());

create policy "listings_select_public_or_owner_or_admin"
on public.listings
for select
to anon, authenticated
using (
  status = 'available'
  or seller_id = auth.uid()
  or public.is_admin()
);

create policy "listings_insert_own"
on public.listings
for insert
to authenticated
with check (seller_id = auth.uid());

create policy "listings_update_own_or_admin"
on public.listings
for update
to authenticated
using (seller_id = auth.uid() or public.is_admin())
with check (seller_id = auth.uid() or public.is_admin());

create policy "listings_delete_own_or_admin"
on public.listings
for delete
to authenticated
using (seller_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------------
-- Starter categories from the Phase 1 outline
-- ---------------------------------------------------------------------------

insert into public.categories (name)
values
  ('Books'),
  ('Electronics'),
  ('Furniture'),
  ('Clothing'),
  ('Other');

-- Public item images with uploads limited to the signed-in owner's folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'listing-images',
  'listing-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "listing_images_insert_own"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'listing-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "listing_images_delete_own"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'listing-images'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or public.is_admin()
  )
);
