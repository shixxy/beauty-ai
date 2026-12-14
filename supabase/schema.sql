-- BEAUTY AI database schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  brand text not null,
  name text not null,
  country text not null,
  category text not null,
  price_twd numeric(10,2) not null check (price_twd >= 0),
  original_price text,
  volume_ml numeric(10,2) not null check (volume_ml > 0),
  ingredients text[] not null default '{}',
  tags text[] not null default '{}',
  description text not null default '',
  image_url text,
  source_url text,
  source_name text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists products_brand_idx on public.products (brand);
create index if not exists products_category_idx on public.products (category);
create index if not exists products_name_search_idx on public.products using gin (to_tsvector('simple', brand || ' ' || name || ' ' || description));

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz default now()
);
create table if not exists public.favorites (
  user_id uuid references auth.users(id) on delete cascade,
  product_id uuid references public.products(id) on delete cascade,
  created_at timestamptz default now(),
  primary key(user_id, product_id)
);
create table if not exists public.comparison_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  product_ids uuid[] not null default '{}',
  created_at timestamptz default now()
);
create table if not exists public.ai_analyses (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  analysis jsonb not null,
  model text,
  created_at timestamptz default now()
);

alter table public.products enable row level security;
alter table public.profiles enable row level security;
alter table public.favorites enable row level security;
alter table public.comparison_sessions enable row level security;
alter table public.ai_analyses enable row level security;

-- Product catalogue is readable by all visitors. Restrict writes to trusted server/admin processes.
create policy "products are publicly readable" on public.products for select using (true);
create policy "users read own profile" on public.profiles for select using (auth.uid() = id);
create policy "users manage own favorites" on public.favorites for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "users manage own comparison sessions" on public.comparison_sessions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "users read own analyses" on public.ai_analyses for select using (auth.uid() = user_id);
-- Do not add public insert/update policies for products or AI analyses.
