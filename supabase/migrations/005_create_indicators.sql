-- PERFManager · Orange CI — Référentiel des indicateurs de performance (KPI)
create table if not exists public.indicators (
  id            uuid primary key default gen_random_uuid(),
  code          varchar(50)  unique not null,
  name          varchar(100) not null,
  category      varchar(50)  not null,
  unit          varchar(20)  not null default 'unité',
  description   text,
  is_active     boolean not null default true,
  display_order integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint chk_indicators_category
    check (category in ('orange_money','connectivite','vente','digital'))
);

create index if not exists idx_indicators_category on public.indicators (category);

comment on table  public.indicators is 'KPI suivis quotidiennement dans les points de vente.';
comment on column public.indicators.category is 'orange_money | connectivite | vente | digital.';
