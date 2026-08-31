-- PERFManager · Orange CI — Objectifs par indicateur, multi-niveaux et multi-périodes
create table if not exists public.objectives (
  id                  uuid primary key default gen_random_uuid(),
  target_level        varchar(20) not null,
  outlet_id           uuid references public.outlets  (id) on delete cascade,
  partner_id          uuid references public.partners (id) on delete cascade,
  region_id           uuid references public.regions  (id) on delete cascade,
  indicator_id        uuid not null references public.indicators (id) on delete cascade,
  period_type         varchar(20) not null,
  period_year         integer not null,
  period_value        integer,
  target_value        decimal(15,2) not null,
  parent_objective_id uuid references public.objectives (id) on delete set null,
  status              varchar(20) not null default 'active',
  created_by          uuid references public.users (id) on delete set null,
  updated_by          uuid references public.users (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint chk_objectives_target_level check (target_level in ('outlet','partner','region')),
  constraint chk_objectives_period_type  check (period_type in ('annual','quarterly','monthly')),
  constraint chk_objectives_period_value check (
    (period_type = 'annual'   and period_value is null)
    or (period_type = 'quarterly' and period_value between 1 and 4)
    or (period_type = 'monthly'   and period_value between 1 and 12)
  ),
  constraint chk_objectives_target_fk check (
    case target_level
      when 'outlet'  then outlet_id  is not null and partner_id is null and region_id is null
      when 'partner' then partner_id is not null and outlet_id  is null and region_id is null
      when 'region'  then region_id  is not null and outlet_id  is null and partner_id is null
    end
  ),
  constraint uq_objectives_target_period unique (outlet_id, partner_id, region_id, indicator_id, period_type, period_year, period_value)
);

create index if not exists idx_objectives_outlet    on public.objectives (outlet_id);
create index if not exists idx_objectives_partner   on public.objectives (partner_id);
create index if not exists idx_objectives_region    on public.objectives (region_id);
create index if not exists idx_objectives_indicator on public.objectives (indicator_id);
create index if not exists idx_objectives_period    on public.objectives (period_type, period_year, period_value);

comment on table  public.objectives is 'Objectifs déclinables région → partenaire → PdV (parent_objective_id).';
comment on column public.objectives.period_value is 'Mois 1-12 (monthly), trimestre 1-4 (quarterly), NULL (annual).';
