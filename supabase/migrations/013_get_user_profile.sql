-- PERFManager · Orange CI — Profil applicatif complet, appelé au login.
-- Retourne l'utilisateur + toute la chaîne hiérarchique dénormalisée :
-- PdV → Partenaire → Région → Responsable régional.
create or replace function public.get_user_profile()
returns table (
  id                    uuid,
  email                 varchar,
  full_name             varchar,
  role                  varchar,
  region_id             uuid,
  partner_id            uuid,
  outlet_id             uuid,
  regional_manager_id   uuid,
  is_active             boolean,
  created_at            timestamptz,
  outlet_name           varchar,
  outlet_code           varchar,
  partner_name          varchar,
  partner_code          varchar,
  region_name           varchar,
  region_code           varchar,
  regional_manager_name varchar
)
language sql security definer stable set search_path = public as
$$
  select
    u.id,
    u.email,
    u.full_name,
    u.role,
    u.region_id,
    u.partner_id,
    u.outlet_id,
    u.regional_manager_id,
    u.is_active,
    u.created_at,
    o.name       as outlet_name,
    o.code       as outlet_code,
    p.name       as partner_name,
    p.code       as partner_code,
    r.name       as region_name,
    r.code       as region_code,
    rm.full_name as regional_manager_name
  from public.users u
  left join public.outlets o   on o.id = u.outlet_id
  left join public.partners p  on p.id = coalesce(u.partner_id, o.partner_id)
  left join public.regions r   on r.id = coalesce(u.region_id, p.region_id)
  left join public.users rm    on rm.id = u.regional_manager_id
  where u.id = auth.uid();
$$;

comment on function public.get_user_profile is
  'Profil complet au login : chaîne PdV / Partenaire / Région / Responsable régional en une seule requête.';
