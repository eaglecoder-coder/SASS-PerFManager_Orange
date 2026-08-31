-- PERFManager · Orange CI — Profils utilisateurs (1:1 avec auth.users)
create table if not exists public.users (
  id                  uuid primary key references auth.users (id) on delete cascade,
  email               varchar(255) unique not null,
  full_name           varchar(200) not null,
  role                varchar(30)  not null,
  region_id           uuid references public.regions  (id) on delete set null,
  partner_id          uuid references public.partners (id) on delete set null,
  outlet_id           uuid references public.outlets  (id) on delete set null,
  regional_manager_id uuid references public.users    (id) on delete set null,
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint chk_users_role check (role in ('ORANGE_ADMIN','ORANGE_REGIONAL','PARTNER_ADMIN','AGENCY_MANAGER')),
  -- Cohérence rôle ↔ rattachement : chaque rôle porte exactement la FK de son périmètre
  constraint chk_users_role_scope check (
    case role
      when 'ORANGE_ADMIN'    then region_id is null and partner_id is null and outlet_id is null
      when 'ORANGE_REGIONAL' then region_id is not null and partner_id is null and outlet_id is null
      when 'PARTNER_ADMIN'   then partner_id is not null and region_id is null and outlet_id is null
      when 'AGENCY_MANAGER'  then outlet_id is not null and partner_id is null and region_id is null
    end
  )
);

create index if not exists idx_users_role on public.users (role);
create index if not exists idx_users_region on public.users (region_id);
create index if not exists idx_users_partner on public.users (partner_id);
create index if not exists idx_users_outlet on public.users (outlet_id);

comment on table  public.users is 'Profils applicatifs liés à auth.users ; le rôle détermine le périmètre RLS.';
comment on column public.users.regional_manager_id is 'Responsable régional de rattachement (AGENCY_MANAGER), pour affichage.';
