-- PERFManager · Orange CI — Table des régions commerciales
create table if not exists public.regions (
  id          uuid primary key default gen_random_uuid(),
  code        varchar(10)  unique not null,
  name        varchar(100) not null,
  is_active   boolean      not null default true,
  created_at  timestamptz  not null default now(),
  updated_at  timestamptz  not null default now()
);

create index if not exists idx_regions_code on public.regions (code);
create index if not exists idx_regions_active on public.regions (is_active) where is_active;

comment on table  public.regions is 'Régions commerciales Orange CI (périmètre des responsables régionaux).';
comment on column public.regions.code is 'Code court unique, ex : ABJ, BKE, YAM.';
