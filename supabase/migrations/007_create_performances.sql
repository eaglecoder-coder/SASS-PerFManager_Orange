-- PERFManager · Orange CI — Saisies quotidiennes de performance par PdV et par KPI
create table if not exists public.performances (
  id               uuid primary key default gen_random_uuid(),
  outlet_id        uuid not null references public.outlets   (id) on delete cascade,
  indicator_id     uuid not null references public.indicators (id) on delete cascade,
  performance_date date not null,
  value            decimal(15,2) not null,
  entered_by       uuid references public.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint chk_performances_value check (value >= 0),
  -- Anti-doublon : une seule valeur par PdV × KPI × jour (upsert côté applicatif)
  constraint uq_performances_daily unique (outlet_id, indicator_id, performance_date)
);

create index if not exists idx_performances_outlet   on public.performances (outlet_id);
create index if not exists idx_performances_date     on public.performances (performance_date desc);
create index if not exists idx_performances_lookup   on public.performances (outlet_id, performance_date desc);
create index if not exists idx_performances_indicator on public.performances (indicator_id);

comment on table  public.performances is 'Réalisé quotidien saisi par les managers de PdV.';
