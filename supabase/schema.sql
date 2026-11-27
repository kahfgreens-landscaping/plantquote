-- Kahf Greens (Al Kahf Al Akhdar Landscaping and Gardening Works LLC)
-- Supabase Free-Tier Schema + RLS + Storage Policies

-- 1. Unified Plant Catalog
create table if not exists public.plants (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  common_name text not null,
  scientific_name text,
  arabic_name text,
  category text not null check (category in (
    'Trees', 'Palms', 'Shrubs', 'Climbers', 'Groundcovers', 'Succulents', 'Indoor/Balcony'
  )),
  space_fit text not null check (space_fit in ('balcony', 'backyard', 'both')),
  sunlight text not null check (sunlight in ('Full Dubai Sun', 'Partial Shade', 'Shaded Balcony')),
  water_needs text not null check (water_needs in ('Low', 'Moderate')),
  pet_friendly boolean not null default false,
  base_price_aed numeric(10,2) not null check (base_price_aed >= 0),
  size_variants jsonb not null default '[]'::jsonb,
  description text,
  image_urls text[] not null default '{}',
  source_app text check (source_app in ('balcony', 'villa', 'uae_addition')),
  price_benchmark_source text,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Optional Quote Add-ons (Pots, Lite-Soil, Drip Irrigation)
create table if not exists public.addons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  unit_label text not null,
  price_aed numeric(10,2) not null check (price_aed >= 0),
  is_active boolean not null default true,
  sort_order int not null default 0
);

-- 3. Global Pricing & Business Settings (Single-row config)
create table if not exists public.site_settings (
  id int primary key default 1 check (id = 1),
  default_service_fee_aed numeric(10,2) not null default 300.00,
  vat_rate_percent numeric(5,2) not null default 5.00,
  whatsapp_number text not null default '971500000000',
  contact_email text not null default 'info@kahfgreens.ae',
  show_prices boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.site_settings
  add column if not exists show_prices boolean not null default true;

insert into public.site_settings (id) values (1) on conflict (id) do nothing;

-- 4. Saved Customer Quote Inquiries
create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  reference_id text unique not null,
  customer_name text,
  customer_phone text,
  customer_email text,
  space_type text not null check (space_type in ('balcony', 'backyard')),
  items jsonb not null,
  addons jsonb not null default '[]'::jsonb,
  service_fee_aed numeric(10,2) not null,
  include_vat boolean not null default false,
  vat_amount_aed numeric(10,2) not null default 0,
  total_aed numeric(10,2) not null,
  status text not null default 'new' check (status in ('new', 'contacted', 'confirmed', 'archived')),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_plants_filters
  on public.plants (is_available, space_fit, category, sunlight, water_needs);

-- Row-Level Security (RLS)
alter table public.plants enable row level security;
alter table public.addons enable row level security;
alter table public.site_settings enable row level security;
alter table public.quotes enable row level security;

create policy "Public read available plants" on public.plants
  for select using (is_available = true or auth.role() = 'authenticated');

create policy "Public read addons" on public.addons
  for select using (is_active = true or auth.role() = 'authenticated');

create policy "Public read settings" on public.site_settings
  for select using (true);

create policy "Public insert quotes" on public.quotes
  for insert with check (true);

create policy "Admin manage plants" on public.plants
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "Admin manage addons" on public.addons
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "Admin manage settings" on public.site_settings
  for update using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "Admin manage quotes" on public.quotes
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- Storage Bucket for compressed WebP plant images (< 200 KB each)
insert into storage.buckets (id, name, public)
values ('plant-images', 'plant-images', true)
on conflict (id) do nothing;

create policy "Public read plant images" on storage.objects
  for select using (bucket_id = 'plant-images');

create policy "Admin upload plant images" on storage.objects
  for insert with check (bucket_id = 'plant-images' and auth.role() = 'authenticated');

create policy "Admin delete plant images" on storage.objects
  for delete using (bucket_id = 'plant-images' and auth.role() = 'authenticated');

-- Explicit role grants (required on newer Supabase projects)
grant usage on schema public to anon, authenticated;
grant select on public.plants, public.addons, public.site_settings to anon, authenticated;
grant insert on public.quotes to anon, authenticated;
grant all on public.plants, public.addons, public.site_settings, public.quotes to authenticated;
