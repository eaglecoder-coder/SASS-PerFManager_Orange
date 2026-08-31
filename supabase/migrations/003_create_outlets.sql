-- PERFManager · Orange CI — Points de vente (PdV / agences)
create table if not exists public.outlets (
  id          uuid primary key default gen_random_uuid(),
  code        varchar(20)  unique not null,
  name        varchar(200) not null,
  partner_id  uuid not null references public.partners (id) on delete restrict,
  address     text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_outlets_partner on public.outlets (partner_id);
create index if not exists idx_outlets_code on public.outlets (code);

comment on table  public.outlets is 'Points de vente physiques opérés par un partenaire distributeur.';
comment on column public.outlets.code is 'Code PdV unique, ex : AGBEO001.';
