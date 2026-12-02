-- ============================================================================
-- PulseMap BIST 100 & NASDAQ 100 Heatmap - Supabase PostgreSQL Şeması
-- ============================================================================

-- 1. USERS / PROFILES TABLOSU
-- Supabase Auth (auth.users) ile 1-1 ilişkili kullanıcı profil tablosu.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text,
  avatar_url text,
  provider text not null default 'email', -- 'email' | 'google'
  preferred_index text not null default 'BIST100' check (preferred_index in ('BIST100', 'NASDAQ100')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. FAVORITES TABLOSU
-- Kullanıcıların favori hisse senetlerini endeks bazlı saklar.
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  market text not null check (market in ('BIST100', 'NASDAQ100')),
  ticker text not null,
  created_at timestamptz not null default now(),
  constraint favorites_user_market_ticker_unique unique (user_id, market, ticker)
);

-- Performans indeksleri
create index if not exists idx_favorites_user_id on public.favorites (user_id);
create index if not exists idx_favorites_user_market on public.favorites (user_id, market);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLİTİKALARI
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.favorites enable row level security;

-- Kullanıcı yalnızca kendi profilini okuyup güncelleyebilir
create policy "Profiles: kendi kaydını görüntüle"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Profiles: kendi kaydını güncelle"
  on public.profiles for update
  using (auth.uid() = id);

-- Kullanıcı yalnızca kendi favorilerini yönetebilir
create policy "Favorites: kendi favorilerini listele"
  on public.favorites for select
  using (auth.uid() = user_id);

create policy "Favorites: favori ekle"
  on public.favorites for insert
  with check (auth.uid() = user_id);

create policy "Favorites: favori sil"
  on public.favorites for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- OTOMATİK PROFİL OLUŞTURMA TRIGGER'I
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, provider)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url',
    coalesce(new.raw_app_meta_data ->> 'provider', 'email')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
