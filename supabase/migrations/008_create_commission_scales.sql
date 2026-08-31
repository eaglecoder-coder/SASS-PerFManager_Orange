-- PERFManager · Orange CI — Barèmes de commission par indicateur (paliers en FCFA / unité)
create table if not exists public.commission_scales (
  id            uuid primary key default gen_random_uuid(),
  indicator_id  uuid not null references public.indicators (id) on delete cascade,
  min_threshold decimal(15,2) not null default 0,
  max_threshold decimal(15,2),
  commission_rate decimal(15,2) not null,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  constraint chk_scales_bounds check (max_threshold is null or max_threshold > min_threshold),
  constraint chk_scales_rate   check (commission_rate >= 0)
);

create index if not exists idx_scales_indicator on public.commission_scales (indicator_id) where is_active;

comment on table  public.commission_scales is 'Paliers de commission : rate = FCFA par unité dans [min, max[. max NULL = palier final.';
