-- PERFManager · Orange CI — Partenaires distributeurs
create table if not exists public.partners (
  id                  uuid primary key default gen_random_uuid(),
  code                varchar(20)  unique not null,
  name                varchar(200) not null,
  legal_name          varchar(200),
  region_id           uuid not null references public.regions (id) on delete restrict,
  contact_name        varchar(200),
  contact_email       varchar(255),
  contact_phone       varchar(50),
  contract_start_date date,
  contract_end_date   date,
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint chk_partners_contract_dates
    check (contract_end_date is null or contract_start_date is null
           or contract_end_date >= contract_start_date)
);

create index if not exists idx_partners_region on public.partners (region_id);
create index if not exists idx_partners_code on public.partners (code);

comment on table  public.partners is 'Partenaires distributeurs agréés, rattachés à une région.';
comment on column public.partners.code is 'Code partenaire unique, ex : YESH001.';
