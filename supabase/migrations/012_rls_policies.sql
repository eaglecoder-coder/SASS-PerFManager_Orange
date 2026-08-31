-- PERFManager · Orange CI — Row Level Security
-- La sécurité est appliquée ici, au niveau base de données. Le frontend n'est qu'une couche de confort.
-- Matrice : ORANGE_ADMIN = tout · ORANGE_REGIONAL = sa région · PARTNER_ADMIN = son partenaire · AGENCY_MANAGER = son PdV uniquement.

-- ============ Fonctions utilitaires (SECURITY DEFINER, stables) ============
create or replace function public.get_current_role()
returns text language sql security definer stable set search_path = public as
$$ select role from public.users where id = auth.uid() $$;

create or replace function public.get_current_region_id()
returns uuid language sql security definer stable set search_path = public as
$$ select region_id from public.users where id = auth.uid() $$;

create or replace function public.get_current_partner_id()
returns uuid language sql security definer stable set search_path = public as
$$ select partner_id from public.users where id = auth.uid() $$;

create or replace function public.get_current_outlet_id()
returns uuid language sql security definer stable set search_path = public as
$$ select outlet_id from public.users where id = auth.uid() $$;

create or replace function public.is_orange_admin()
returns boolean language sql security definer stable set search_path = public as
$$ select coalesce(public.get_current_role(), '') = 'ORANGE_ADMIN' $$;

-- Un partenaire appartient-il à MA région ?
create or replace function public.is_partner_in_my_region(p_id uuid)
returns boolean language sql security definer stable set search_path = public as
$$ select exists (
     select 1 from public.partners p
     where p.id = p_id and p.region_id = public.get_current_region_id()
   ) $$;

-- Un PdV appartient-il à MA région ?
create or replace function public.is_outlet_in_my_region(o_id uuid)
returns boolean language sql security definer stable set search_path = public as
$$ select exists (
     select 1 from public.outlets o
     join public.partners p on p.id = o.partner_id
     where o.id = o_id and p.region_id = public.get_current_region_id()
   ) $$;

-- Un PdV appartient-il à MON partenaire ?
create or replace function public.is_outlet_in_my_partner(o_id uuid)
returns boolean language sql security definer stable set search_path = public as
$$ select exists (
     select 1 from public.outlets o
     where o.id = o_id and o.partner_id = public.get_current_partner_id()
   ) $$;

-- ============ Activation RLS ============
alter table public.regions           enable row level security;
alter table public.partners          enable row level security;
alter table public.outlets           enable row level security;
alter table public.users             enable row level security;
alter table public.indicators        enable row level security;
alter table public.objectives        enable row level security;
alter table public.performances      enable row level security;
alter table public.commission_scales enable row level security;
alter table public.action_plans      enable row level security;
alter table public.audit_logs        enable row level security;
alter table public.notifications     enable row level security;

-- ============ regions ============
drop policy if exists regions_admin_all on public.regions;
create policy regions_admin_all on public.regions for all
  using (public.is_orange_admin()) with check (public.is_orange_admin());

drop policy if exists regions_regional_read on public.regions;
create policy regions_regional_read on public.regions for select
  using (id = public.get_current_region_id());

-- ============ partners ============
drop policy if exists partners_admin_all on public.partners;
create policy partners_admin_all on public.partners for all
  using (public.is_orange_admin()) with check (public.is_orange_admin());

drop policy if exists partners_regional_read on public.partners;
create policy partners_regional_read on public.partners for select
  using (public.get_current_role() = 'ORANGE_REGIONAL' and region_id = public.get_current_region_id());

drop policy if exists partners_regional_write on public.partners;
create policy partners_regional_write on public.partners for insert
  with check (public.get_current_role() = 'ORANGE_REGIONAL' and region_id = public.get_current_region_id());

drop policy if exists partners_regional_update on public.partners;
create policy partners_regional_update on public.partners for update
  using (public.get_current_role() = 'ORANGE_REGIONAL' and region_id = public.get_current_region_id())
  with check (public.get_current_role() = 'ORANGE_REGIONAL' and region_id = public.get_current_region_id());

drop policy if exists partners_self_read on public.partners;
create policy partners_self_read on public.partners for select
  using (id = public.get_current_partner_id());

-- ============ outlets ============
drop policy if exists outlets_admin_all on public.outlets;
create policy outlets_admin_all on public.outlets for all
  using (public.is_orange_admin()) with check (public.is_orange_admin());

drop policy if exists outlets_regional_read on public.outlets;
create policy outlets_regional_read on public.outlets for select
  using (public.get_current_role() = 'ORANGE_REGIONAL' and public.is_outlet_in_my_region(id));

drop policy if exists outlets_regional_write on public.outlets;
create policy outlets_regional_write on public.outlets for insert
  with check (public.get_current_role() = 'ORANGE_REGIONAL' and public.is_partner_in_my_region(partner_id));

drop policy if exists outlets_regional_update on public.outlets;
create policy outlets_regional_update on public.outlets for update
  using (public.get_current_role() = 'ORANGE_REGIONAL' and public.is_outlet_in_my_region(id))
  with check (public.get_current_role() = 'ORANGE_REGIONAL' and public.is_partner_in_my_region(partner_id));

drop policy if exists outlets_partner_read on public.outlets;
create policy outlets_partner_read on public.outlets for select
  using (public.get_current_role() = 'PARTNER_ADMIN' and partner_id = public.get_current_partner_id());

drop policy if exists outlets_partner_write on public.outlets;
create policy outlets_partner_write on public.outlets for insert
  with check (public.get_current_role() = 'PARTNER_ADMIN' and partner_id = public.get_current_partner_id());

drop policy if exists outlets_partner_update on public.outlets;
create policy outlets_partner_update on public.outlets for update
  using (public.get_current_role() = 'PARTNER_ADMIN' and partner_id = public.get_current_partner_id())
  with check (public.get_current_role() = 'PARTNER_ADMIN' and partner_id = public.get_current_partner_id());

-- Règle d'isolation critique : un manager ne voit QUE son PdV, jamais ceux du même partenaire.
drop policy if exists outlets_manager_self on public.outlets;
create policy outlets_manager_self on public.outlets for select
  using (public.get_current_role() = 'AGENCY_MANAGER' and id = public.get_current_outlet_id());

-- ============ users ============
drop policy if exists users_admin_all on public.users;
create policy users_admin_all on public.users for all
  using (public.is_orange_admin()) with check (public.is_orange_admin());

drop policy if exists users_self_read on public.users;
create policy users_self_read on public.users for select
  using (id = auth.uid());

-- ============ indicators (référentiel visible par tous les rôles connectés) ============
drop policy if exists indicators_admin_all on public.indicators;
create policy indicators_admin_all on public.indicators for all
  using (public.is_orange_admin()) with check (public.is_orange_admin());

drop policy if exists indicators_read on public.indicators;
create policy indicators_read on public.indicators for select
  using (auth.uid() is not null);

-- ============ objectives ============
drop policy if exists objectives_admin_all on public.objectives;
create policy objectives_admin_all on public.objectives for all
  using (public.is_orange_admin()) with check (public.is_orange_admin());

drop policy if exists objectives_regional_read on public.objectives;
create policy objectives_regional_read on public.objectives for select
  using (public.get_current_role() = 'ORANGE_REGIONAL' and (
    region_id = public.get_current_region_id()
    or public.is_partner_in_my_region(partner_id)
    or public.is_outlet_in_my_region(outlet_id)
  ));

drop policy if exists objectives_regional_write on public.objectives;
create policy objectives_regional_write on public.objectives for insert
  with check (public.get_current_role() = 'ORANGE_REGIONAL' and (
    region_id = public.get_current_region_id()
    or public.is_partner_in_my_region(partner_id)
    or public.is_outlet_in_my_region(outlet_id)
  ));

drop policy if exists objectives_regional_update on public.objectives;
create policy objectives_regional_update on public.objectives for update
  using (public.get_current_role() = 'ORANGE_REGIONAL' and (
    region_id = public.get_current_region_id()
    or public.is_partner_in_my_region(partner_id)
    or public.is_outlet_in_my_region(outlet_id)
  )) with check (public.get_current_role() = 'ORANGE_REGIONAL');

drop policy if exists objectives_partner_read on public.objectives;
create policy objectives_partner_read on public.objectives for select
  using (public.get_current_role() = 'PARTNER_ADMIN' and (
    partner_id = public.get_current_partner_id()
    or public.is_outlet_in_my_partner(outlet_id)
  ));

drop policy if exists objectives_partner_write on public.objectives;
create policy objectives_partner_write on public.objectives for insert
  with check (public.get_current_role() = 'PARTNER_ADMIN' and (
    partner_id = public.get_current_partner_id()
    or public.is_outlet_in_my_partner(outlet_id)
  ));

drop policy if exists objectives_partner_update on public.objectives;
create policy objectives_partner_update on public.objectives for update
  using (public.get_current_role() = 'PARTNER_ADMIN' and (
    partner_id = public.get_current_partner_id()
    or public.is_outlet_in_my_partner(outlet_id)
  )) with check (public.get_current_role() = 'PARTNER_ADMIN');

-- Manager : lecture seule, uniquement les objectifs de SON PdV.
drop policy if exists objectives_manager_read on public.objectives;
create policy objectives_manager_read on public.objectives for select
  using (public.get_current_role() = 'AGENCY_MANAGER' and outlet_id = public.get_current_outlet_id());

-- ============ performances ============
drop policy if exists performances_admin_all on public.performances;
create policy performances_admin_all on public.performances for all
  using (public.is_orange_admin()) with check (public.is_orange_admin());

drop policy if exists performances_regional_read on public.performances;
create policy performances_regional_read on public.performances for select
  using (public.get_current_role() = 'ORANGE_REGIONAL' and public.is_outlet_in_my_region(outlet_id));

drop policy if exists performances_partner_read on public.performances;
create policy performances_partner_read on public.performances for select
  using (public.get_current_role() = 'PARTNER_ADMIN' and public.is_outlet_in_my_partner(outlet_id));

-- Manager : lecture + saisie + correction sur SON PdV uniquement. Jamais de suppression.
drop policy if exists performances_manager_read on public.performances;
create policy performances_manager_read on public.performances for select
  using (public.get_current_role() = 'AGENCY_MANAGER' and outlet_id = public.get_current_outlet_id());

drop policy if exists performances_manager_insert on public.performances;
create policy performances_manager_insert on public.performances for insert
  with check (public.get_current_role() = 'AGENCY_MANAGER'
    and outlet_id = public.get_current_outlet_id()
    and entered_by = auth.uid());

drop policy if exists performances_manager_update on public.performances;
create policy performances_manager_update on public.performances for update
  using (public.get_current_role() = 'AGENCY_MANAGER' and outlet_id = public.get_current_outlet_id())
  with check (public.get_current_role() = 'AGENCY_MANAGER' and outlet_id = public.get_current_outlet_id());

-- ============ commission_scales ============
drop policy if exists scales_admin_all on public.commission_scales;
create policy scales_admin_all on public.commission_scales for all
  using (public.is_orange_admin()) with check (public.is_orange_admin());

drop policy if exists scales_read on public.commission_scales;
create policy scales_read on public.commission_scales for select
  using (public.get_current_role() in ('ORANGE_REGIONAL','PARTNER_ADMIN'));

-- ============ action_plans ============
drop policy if exists plans_admin_all on public.action_plans;
create policy plans_admin_all on public.action_plans for all
  using (public.is_orange_admin()) with check (public.is_orange_admin());

drop policy if exists plans_regional_read on public.action_plans;
create policy plans_regional_read on public.action_plans for select
  using (public.get_current_role() = 'ORANGE_REGIONAL' and public.is_outlet_in_my_region(outlet_id));

drop policy if exists plans_regional_write on public.action_plans;
create policy plans_regional_write on public.action_plans for insert
  with check (public.get_current_role() = 'ORANGE_REGIONAL' and public.is_outlet_in_my_region(outlet_id));

drop policy if exists plans_regional_update on public.action_plans;
create policy plans_regional_update on public.action_plans for update
  using (public.get_current_role() = 'ORANGE_REGIONAL' and public.is_outlet_in_my_region(outlet_id))
  with check (public.get_current_role() = 'ORANGE_REGIONAL');

drop policy if exists plans_partner_read on public.action_plans;
create policy plans_partner_read on public.action_plans for select
  using (public.get_current_role() = 'PARTNER_ADMIN' and public.is_outlet_in_my_partner(outlet_id));

drop policy if exists plans_partner_write on public.action_plans;
create policy plans_partner_write on public.action_plans for insert
  with check (public.get_current_role() = 'PARTNER_ADMIN' and public.is_outlet_in_my_partner(outlet_id));

drop policy if exists plans_partner_update on public.action_plans;
create policy plans_partner_update on public.action_plans for update
  using (public.get_current_role() = 'PARTNER_ADMIN' and public.is_outlet_in_my_partner(outlet_id))
  with check (public.get_current_role() = 'PARTNER_ADMIN');

-- Manager : lecture de ses plans + avancement (statut/commentaires), pas de création ni suppression.
drop policy if exists plans_manager_read on public.action_plans;
create policy plans_manager_read on public.action_plans for select
  using (public.get_current_role() = 'AGENCY_MANAGER' and outlet_id = public.get_current_outlet_id());

drop policy if exists plans_manager_update on public.action_plans;
create policy plans_manager_update on public.action_plans for update
  using (public.get_current_role() = 'AGENCY_MANAGER' and outlet_id = public.get_current_outlet_id())
  with check (public.get_current_role() = 'AGENCY_MANAGER' and outlet_id = public.get_current_outlet_id());

-- ============ audit_logs : ORANGE_ADMIN exclusivement ============
drop policy if exists audit_admin_all on public.audit_logs;
create policy audit_admin_all on public.audit_logs for all
  using (public.is_orange_admin()) with check (public.is_orange_admin());

-- ============ notifications : chaque utilisateur ne voit que les siennes ============
drop policy if exists notif_own_read on public.notifications;
create policy notif_own_read on public.notifications for select
  using (user_id = auth.uid());

drop policy if exists notif_own_update on public.notifications;
create policy notif_own_update on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists notif_own_delete on public.notifications;
create policy notif_own_delete on public.notifications for delete
  using (user_id = auth.uid());

-- L'insertion de notifications se fait via service role (moteur d'alertes) ou par l'admin.
drop policy if exists notif_admin_insert on public.notifications;
create policy notif_admin_insert on public.notifications for insert
  with check (public.is_orange_admin());
