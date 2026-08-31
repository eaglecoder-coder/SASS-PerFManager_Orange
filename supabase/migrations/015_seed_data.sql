-- PERFManager · Orange CI — Données de démonstration
-- 1 région · 2 partenaires · 4 PdV · 4 users · 10 KPI + objectifs, barèmes et 30 jours de performances.

-- ============ Région ============
insert into public.regions (id, code, name) values
  ('a0000000-0000-0000-0000-000000000001', 'ABJ', 'Abidjan Grand District')
on conflict (code) do nothing;

-- ============ Partenaires ============
insert into public.partners (id, code, name, legal_name, region_id, contact_name, contact_email, contact_phone, contract_start_date, contract_end_date) values
  ('b0000000-0000-0000-0000-000000000001', 'AGBEO001', 'Africa Global Distribution', 'AGD Côte d''Ivoire SARL',
   'a0000000-0000-0000-0000-000000000001', 'Aristide Bamba', 'a.bamba@agd.ci', '+225 07 08 11 22 33', '2024-01-01', '2026-12-31'),
  ('b0000000-0000-0000-0000-000000000002', 'YESH001', 'Yeshi Distribution', 'Yeshi & Fils SA',
   'a0000000-0000-0000-0000-000000000001', 'Mariam Cissé', 'm.cisse@yeshi.ci', '+225 05 44 55 66 77', '2023-06-01', '2026-05-31')
on conflict (code) do nothing;

-- ============ Points de vente ============
insert into public.outlets (id, code, name, partner_id, address) values
  ('c0000000-0000-0000-0000-000000000001', 'AGBEO001', 'Agence Marcory Zone 4', 'b0000000-0000-0000-0000-000000000001', 'Bd VGE, Marcory Zone 4, Abidjan'),
  ('c0000000-0000-0000-0000-000000000002', 'AGBEO002', 'Agence Cocody Angré', 'b0000000-0000-0000-0000-000000000001', 'Carrefour Angré 8e tranche, Cocody'),
  ('c0000000-0000-0000-0000-000000000003', 'YESH001', 'Boutique Yopougon Niangon', 'b0000000-0000-0000-0000-000000000002', 'Avenue des Saules, Yopougon'),
  ('c0000000-0000-0000-0000-000000000004', 'YESH002', 'Boutique Adjamé Liberté', 'b0000000-0000-0000-0000-000000000002', 'Marché Liberté, Adjamé')
on conflict (code) do nothing;

-- ============ Utilisateurs (auth + profils) ============
-- Mot de passe commun de démonstration : Demo1234!
insert into auth.users (id, email, encrypted_password, email_confirmed_at, created_at, raw_app_meta_data, raw_user_meta_data)
select v.id, v.email, crypt('Demo1234!', gen_salt('bf')), now(), now(),
       '{"provider":"email","providers":["email"]}', '{"full_name":"' || v.name || '"}'
from (values
  ('d0000000-0000-0000-0000-000000000001', 'admin@orange.ci',            'Awa Koné'),
  ('d0000000-0000-0000-0000-000000000002', 'regional.abj@orange.ci',     'Jean-Marc Kouassi'),
  ('d0000000-0000-0000-0000-000000000003', 'admin@agd.ci',               'Aristide Bamba'),
  ('d0000000-0000-0000-0000-000000000004', 'manager.marcory@agd.ci',     'Serge N''Guessan')
) as v(id, email, name)
on conflict (id) do nothing;

insert into public.users (id, email, full_name, role, region_id, partner_id, outlet_id, regional_manager_id) values
  ('d0000000-0000-0000-0000-000000000001', 'admin@orange.ci',        'Awa Koné',        'ORANGE_ADMIN',    null, null, null, null),
  ('d0000000-0000-0000-0000-000000000002', 'regional.abj@orange.ci', 'Jean-Marc Kouassi','ORANGE_REGIONAL','a0000000-0000-0000-0000-000000000001', null, null, null),
  ('d0000000-0000-0000-0000-000000000003', 'admin@agd.ci',           'Aristide Bamba',  'PARTNER_ADMIN',   null, 'b0000000-0000-0000-0000-000000000001', null, null),
  ('d0000000-0000-0000-0000-000000000004', 'manager.marcory@agd.ci', 'Serge N''Guessan','AGENCY_MANAGER',  null, null, 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002')
on conflict (id) do nothing;

-- ============ Indicateurs (10 KPI) ============
insert into public.indicators (id, code, name, category, unit, description, display_order) values
  ('e0000000-0000-0000-0000-000000000001', 'OM_CASHIN',       'Cash-in Orange Money',      'orange_money', 'M FCFA', 'Volume de dépôts OM du jour', 1),
  ('e0000000-0000-0000-0000-000000000002', 'OM_CASHOUT',      'Cash-out Orange Money',     'orange_money', 'M FCFA', 'Volume de retraits OM du jour', 2),
  ('e0000000-0000-0000-0000-000000000003', 'OM_NEW_WALLETS',  'Nouveaux portefeuilles OM', 'orange_money', 'unités', 'Comptes OM activés', 3),
  ('e0000000-0000-0000-0000-000000000004', 'OM_MERCHANTS',    'Commerçants enrôlés',       'orange_money', 'unités', 'Marchands OM signés', 4),
  ('e0000000-0000-0000-0000-000000000005', 'SIM_ACTIV',       'SIM activées',              'connectivite', 'unités', 'Puces activées sur le réseau', 5),
  ('e0000000-0000-0000-0000-000000000006', 'RECHARGE',        'Recharges électroniques',   'connectivite', 'M FCFA', 'Valeur des recharges vendues', 6),
  ('e0000000-0000-0000-0000-000000000007', 'PORT_IN',         'Portabilités entrantes',    'connectivite', 'unités', 'Numéros portés vers Orange', 7),
  ('e0000000-0000-0000-0000-000000000008', 'TERMINALS',       'Terminaux vendus',          'vente',        'unités', 'Téléphones et devices vendus', 8),
  ('e0000000-0000-0000-0000-000000000009', 'ARPU_NEW',        'ARPU nouveaux clients',     'vente',        'FCFA',   'Revenu moyen mensuel des nouveaux activés', 9),
  ('e0000000-0000-0000-0000-000000000010', 'OM_APP_INSTALLS', 'Installs appli Max it!',    'digital',      'unités', 'Installations de l''application', 10)
on conflict (code) do nothing;

-- ============ Barèmes de commission (FCFA par unité, par palier) ============
insert into public.commission_scales (indicator_id, min_threshold, max_threshold, commission_rate) values
  ('e0000000-0000-0000-0000-000000000005', 0, 20, 400),
  ('e0000000-0000-0000-0000-000000000005', 20, 40, 600),
  ('e0000000-0000-0000-0000-000000000005', 40, null, 900),
  ('e0000000-0000-0000-0000-000000000003', 0, 10, 300),
  ('e0000000-0000-0000-0000-000000000003', 10, 25, 500),
  ('e0000000-0000-0000-0000-000000000003', 25, null, 800),
  ('e0000000-0000-0000-0000-000000000008', 0, 5, 1500),
  ('e0000000-0000-0000-0000-000000000008', 5, 15, 2500),
  ('e0000000-0000-0000-0000-000000000008', 15, null, 4000),
  ('e0000000-0000-0000-0000-000000000007', 0, null, 1000),
  ('e0000000-0000-0000-0000-000000000006', 0, 2, 200),
  ('e0000000-0000-0000-0000-000000000006', 2, 4, 350),
  ('e0000000-0000-0000-0000-000000000006', 4, null, 500);

-- ============ Objectifs mensuels (mois courant + précédent, par PdV × KPI) ============
do $$
declare
  v_outlet record;
  v_kpi record;
  v_base numeric;
  v_factor numeric;
  v_month_start date;
  v_prev_start date;
  v_days int;
begin
  v_month_start := date_trunc('month', current_date)::date;
  v_prev_start  := (date_trunc('month', current_date) - interval '1 month')::date;
  v_days        := greatest(extract(day from current_date)::int, 1);

  for v_outlet in select id, code from public.outlets loop
    v_factor := case v_outlet.code
      when 'AGBEO001' then 1.12 when 'AGBEO002' then 0.97
      when 'YESH001' then 0.81 else 0.63 end;

    for v_kpi in select id, code from public.indicators loop
      v_base := case v_kpi.code
        when 'OM_CASHIN' then 8.5  when 'OM_CASHOUT' then 6.2
        when 'OM_NEW_WALLETS' then 14 when 'OM_MERCHANTS' then 3
        when 'SIM_ACTIV' then 22   when 'RECHARGE' then 2.4
        when 'PORT_IN' then 4      when 'TERMINALS' then 6
        when 'ARPU_NEW' then 3200  when 'OM_APP_INSTALLS' then 9
        else 10 end;

      -- Mois courant : objectif calibré à 105 % de la capacité moyenne du PdV
      insert into public.objectives
        (target_level, outlet_id, indicator_id, period_type, period_year, period_value, target_value, created_by)
      values
        ('outlet', v_outlet.id, v_kpi.id, 'monthly',
         extract(year from v_month_start)::int, extract(month from v_month_start)::int,
         round((v_base * 30 * 1.05 * v_factor)::numeric, 2),
         'd0000000-0000-0000-0000-000000000001')
      on conflict do nothing;

      -- Mois précédent complet
      insert into public.objectives
        (target_level, outlet_id, indicator_id, period_type, period_year, period_value, target_value, created_by)
      values
        ('outlet', v_outlet.id, v_kpi.id, 'monthly',
         extract(year from v_prev_start)::int, extract(month from v_prev_start)::int,
         round((v_base * 30 * 1.05 * v_factor)::numeric, 2),
         'd0000000-0000-0000-0000-000000000001')
      on conflict do nothing;
    end loop;
  end loop;

  -- Objectif annuel partenaire (consolidé)
  insert into public.objectives (target_level, partner_id, indicator_id, period_type, period_year, target_value, created_by)
  select 'partner', o.partner_id, i.id, 'annual', extract(year from current_date)::int,
         round(sum(case i.code
           when 'OM_CASHIN' then 8.5 when 'OM_CASHOUT' then 6.2
           when 'OM_NEW_WALLETS' then 14 when 'OM_MERCHANTS' then 3
           when 'SIM_ACTIV' then 22 when 'RECHARGE' then 2.4
           when 'PORT_IN' then 4 when 'TERMINALS' then 6
           when 'ARPU_NEW' then 3200 when 'OM_APP_INSTALLS' then 9 end
           * 365 * 1.05)::numeric, 2),
         'd0000000-0000-0000-0000-000000000001'
  from public.outlets o cross join public.indicators i
  group by o.partner_id, i.id
  on conflict do nothing;
end;
$$;

-- ============ Performances : 30 jours générés (déterministes) ============
do $$
declare
  v_outlet record;
  v_kpi record;
  v_day date;
  v_base numeric;
  v_factor numeric;
  v_weekend numeric;
  v_value numeric;
begin
  perform setseed(0.42);

  for v_outlet in select id, code from public.outlets loop
    v_factor := case v_outlet.code
      when 'AGBEO001' then 1.12 when 'AGBEO002' then 0.97
      when 'YESH001' then 0.81 else 0.63 end;

    for v_kpi in select id, code from public.indicators loop
      v_base := case v_kpi.code
        when 'OM_CASHIN' then 8.5  when 'OM_CASHOUT' then 6.2
        when 'OM_NEW_WALLETS' then 14 when 'OM_MERCHANTS' then 3
        when 'SIM_ACTIV' then 22   when 'RECHARGE' then 2.4
        when 'PORT_IN' then 4      when 'TERMINALS' then 6
        when 'ARPU_NEW' then 3200  when 'OM_APP_INSTALLS' then 9
        else 10 end;

      for v_day in select d::date from generate_series(current_date - 29, current_date, interval '1 day') d loop
        -- Quelques jours non saisis pour simuler les oublis (alertes de saisie manquante)
        if (extract(dow from v_day)::int + abs(hashtext(v_outlet.code))) % 9 = 0 then
          continue;
        end if;

        v_weekend := case when extract(dow from v_day)::int in (0, 6) then 1.25 else 1.0 end;
        v_value   := round((v_base * v_factor * v_weekend * (0.85 + random() * 0.3))::numeric, 2);

        insert into public.performances (outlet_id, indicator_id, performance_date, value, entered_by)
        values (v_outlet.id, v_kpi.id, v_day, v_value, 'd0000000-0000-0000-0000-000000000004')
        on conflict (outlet_id, indicator_id, performance_date) do nothing;
      end loop;
    end loop;
  end loop;
end;
$$;
