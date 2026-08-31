import type {
  ActionPlan, AppNotification, AuditLog, CommissionScale, DB, Indicator,
  Objective, Outlet, Partner, Performance, Profile, Region, UserRecord,
} from '../types';
import { DEMO_PASSWORD, KPI_BASELINES, OUTLET_FACTORS } from '../constants';
import { addDaysISO, parseISO, toISO, todayISO, uid } from './format';

const STORAGE_KEY = 'perfmanager.db.v3';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashCode(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const now = () => new Date().toISOString();

export function buildProfile(user: UserRecord, db: DB): Profile {
  const outlet = db.outlets.find((o) => o.id === user.outlet_id) ?? null;
  const partner = db.partners.find((p) => p.id === (user.partner_id ?? outlet?.partner_id)) ?? null;
  const region = db.regions.find((r) => r.id === (user.region_id ?? partner?.region_id)) ?? null;
  const rm = db.users.find((u) => u.id === user.regional_manager_id) ?? null;
  const { password: _pw, ...rest } = user;
  return {
    ...rest,
    outlet_name: outlet?.name ?? null,
    outlet_code: outlet?.code ?? null,
    partner_name: partner?.name ?? null,
    partner_code: partner?.code ?? null,
    region_name: region?.name ?? null,
    region_code: region?.code ?? null,
    regional_manager_name: rm?.full_name ?? null,
  };
}

function seed(): DB {
  const ts = now();
  const rnd = mulberry32(42);

  const regions: Region[] = [
    { id: 'a0000000-0000-0000-0000-000000000001', code: 'ABJ', name: 'Abidjan Grand District', is_active: true, created_at: ts, updated_at: ts },
  ];

  const partners: Partner[] = [
    {
      id: 'b0000000-0000-0000-0000-000000000001', code: 'AGBEO001', name: 'Africa Global Distribution',
      legal_name: 'AGD Côte d’Ivoire SARL', region_id: regions[0].id, contact_name: 'Aristide Bamba',
      contact_email: 'a.bamba@agd.ci', contact_phone: '+225 07 08 11 22 33',
      contract_start_date: '2024-01-01', contract_end_date: '2026-12-31', is_active: true, created_at: ts, updated_at: ts,
    },
    {
      id: 'b0000000-0000-0000-0000-000000000002', code: 'YESH001', name: 'Yeshi Distribution',
      legal_name: 'Yeshi & Fils SA', region_id: regions[0].id, contact_name: 'Mariam Cissé',
      contact_email: 'm.cisse@yeshi.ci', contact_phone: '+225 05 44 55 66 77',
      contract_start_date: '2023-06-01', contract_end_date: '2026-05-31', is_active: true, created_at: ts, updated_at: ts,
    },
  ];

  const outlets: Outlet[] = [
    { id: 'c0000000-0000-0000-0000-000000000001', code: 'AGBEO001', name: 'Agence Marcory Zone 4', partner_id: partners[0].id, address: 'Bd VGE, Marcory Zone 4, Abidjan', is_active: true, created_at: ts, updated_at: ts },
    { id: 'c0000000-0000-0000-0000-000000000002', code: 'AGBEO002', name: 'Agence Cocody Angré', partner_id: partners[0].id, address: 'Carrefour Angré 8e tranche, Cocody', is_active: true, created_at: ts, updated_at: ts },
    { id: 'c0000000-0000-0000-0000-000000000003', code: 'YESH001', name: 'Boutique Yopougon Niangon', partner_id: partners[1].id, address: 'Avenue des Saules, Yopougon', is_active: true, created_at: ts, updated_at: ts },
    { id: 'c0000000-0000-0000-0000-000000000004', code: 'YESH002', name: 'Boutique Adjamé Liberté', partner_id: partners[1].id, address: 'Marché Liberté, Adjamé', is_active: true, created_at: ts, updated_at: ts },
  ];

  const users: UserRecord[] = [
    { id: 'd0000000-0000-0000-0000-000000000001', email: 'admin@orange.ci', full_name: 'Awa Koné', role: 'ORANGE_ADMIN', region_id: null, partner_id: null, outlet_id: null, regional_manager_id: null, password: DEMO_PASSWORD, is_active: true, created_at: ts, updated_at: ts },
    { id: 'd0000000-0000-0000-0000-000000000002', email: 'regional.abj@orange.ci', full_name: 'Jean-Marc Kouassi', role: 'ORANGE_REGIONAL', region_id: regions[0].id, partner_id: null, outlet_id: null, regional_manager_id: null, password: DEMO_PASSWORD, is_active: true, created_at: ts, updated_at: ts },
    { id: 'd0000000-0000-0000-0000-000000000003', email: 'admin@agd.ci', full_name: 'Aristide Bamba', role: 'PARTNER_ADMIN', region_id: null, partner_id: partners[0].id, outlet_id: null, regional_manager_id: null, password: DEMO_PASSWORD, is_active: true, created_at: ts, updated_at: ts },
    { id: 'd0000000-0000-0000-0000-000000000005', email: 'admin@yeshi.ci', full_name: 'Mariam Cissé', role: 'PARTNER_ADMIN', region_id: null, partner_id: partners[1].id, outlet_id: null, regional_manager_id: null, password: DEMO_PASSWORD, is_active: true, created_at: ts, updated_at: ts },
    { id: 'd0000000-0000-0000-0000-000000000004', email: 'manager.marcory@agd.ci', full_name: 'Serge N’Guessan', role: 'AGENCY_MANAGER', region_id: null, partner_id: null, outlet_id: outlets[0].id, regional_manager_id: 'd0000000-0000-0000-0000-000000000002', password: DEMO_PASSWORD, is_active: true, created_at: ts, updated_at: ts },
    { id: 'd0000000-0000-0000-0000-000000000006', email: 'manager.yopougon@yeshi.ci', full_name: 'Kader Ouattara', role: 'AGENCY_MANAGER', region_id: null, partner_id: null, outlet_id: outlets[2].id, regional_manager_id: 'd0000000-0000-0000-0000-000000000002', password: DEMO_PASSWORD, is_active: true, created_at: ts, updated_at: ts },
  ];

  const indicators: Indicator[] = [
    { id: 'e0000000-0000-0000-0000-000000000001', code: 'OM_CASHIN', name: 'Cash-in Orange Money', category: 'orange_money', unit: 'M FCFA', description: 'Volume de dépôts OM du jour', is_active: true, display_order: 1, created_at: ts, updated_at: ts },
    { id: 'e0000000-0000-0000-0000-000000000002', code: 'OM_CASHOUT', name: 'Cash-out Orange Money', category: 'orange_money', unit: 'M FCFA', description: 'Volume de retraits OM du jour', is_active: true, display_order: 2, created_at: ts, updated_at: ts },
    { id: 'e0000000-0000-0000-0000-000000000003', code: 'OM_NEW_WALLETS', name: 'Nouveaux portefeuilles OM', category: 'orange_money', unit: 'unités', description: 'Comptes OM activés', is_active: true, display_order: 3, created_at: ts, updated_at: ts },
    { id: 'e0000000-0000-0000-0000-000000000004', code: 'OM_MERCHANTS', name: 'Commerçants enrôlés', category: 'orange_money', unit: 'unités', description: 'Marchands OM signés', is_active: true, display_order: 4, created_at: ts, updated_at: ts },
    { id: 'e0000000-0000-0000-0000-000000000005', code: 'SIM_ACTIV', name: 'SIM activées', category: 'connectivite', unit: 'unités', description: 'Puces activées sur le réseau', is_active: true, display_order: 5, created_at: ts, updated_at: ts },
    { id: 'e0000000-0000-0000-0000-000000000006', code: 'RECHARGE', name: 'Recharges électroniques', category: 'connectivite', unit: 'M FCFA', description: 'Valeur des recharges vendues', is_active: true, display_order: 6, created_at: ts, updated_at: ts },
    { id: 'e0000000-0000-0000-0000-000000000007', code: 'PORT_IN', name: 'Portabilités entrantes', category: 'connectivite', unit: 'unités', description: 'Numéros portés vers Orange', is_active: true, display_order: 7, created_at: ts, updated_at: ts },
    { id: 'e0000000-0000-0000-0000-000000000008', code: 'TERMINALS', name: 'Terminaux vendus', category: 'vente', unit: 'unités', description: 'Téléphones et devices vendus', is_active: true, display_order: 8, created_at: ts, updated_at: ts },
    { id: 'e0000000-0000-0000-0000-000000000009', code: 'ARPU_NEW', name: 'ARPU nouveaux clients', category: 'vente', unit: 'FCFA', description: 'Revenu moyen mensuel des nouveaux activés', is_active: true, display_order: 9, created_at: ts, updated_at: ts },
    { id: 'e0000000-0000-0000-0000-000000000010', code: 'OM_APP_INSTALLS', name: 'Installs appli Max it!', category: 'digital', unit: 'unités', description: 'Installations de l’application', is_active: true, display_order: 10, created_at: ts, updated_at: ts },
  ];

  const objectives: Objective[] = [];
  const today = todayISO();
  const d = parseISO(today);
  const curY = d.getFullYear();
  const curM = d.getMonth() + 1;
  const prev = new Date(d.getFullYear(), d.getMonth() - 1, 1);

  for (const outlet of outlets) {
    const factor = OUTLET_FACTORS[outlet.code] ?? 0.9;
    for (const kpi of indicators) {
      const base = KPI_BASELINES[kpi.code] ?? 10;
      const target = Math.round(base * 30 * 1.05 * factor * 100) / 100;
      objectives.push({
        id: uid(), target_level: 'outlet', outlet_id: outlet.id, partner_id: null, region_id: null,
        indicator_id: kpi.id, period_type: 'monthly', period_year: curY, period_value: curM,
        target_value: target, parent_objective_id: null, status: 'active',
        created_by: users[0].id, updated_by: users[0].id, created_at: ts, updated_at: ts,
      });
      objectives.push({
        id: uid(), target_level: 'outlet', outlet_id: outlet.id, partner_id: null, region_id: null,
        indicator_id: kpi.id, period_type: 'monthly', period_year: prev.getFullYear(), period_value: prev.getMonth() + 1,
        target_value: target, parent_objective_id: null, status: 'active',
        created_by: users[0].id, updated_by: users[0].id, created_at: ts, updated_at: ts,
      });
    }
  }

  for (const partner of partners) {
    const ownedOutlets = outlets.filter((o) => o.partner_id === partner.id);
    for (const kpi of indicators) {
      const base = KPI_BASELINES[kpi.code] ?? 10;
      const factorSum = ownedOutlets.reduce((s, o) => s + (OUTLET_FACTORS[o.code] ?? 0.9), 0);
      objectives.push({
        id: uid(), target_level: 'partner', outlet_id: null, partner_id: partner.id, region_id: null,
        indicator_id: kpi.id, period_type: 'annual', period_year: curY, period_value: null,
        target_value: Math.round(base * 365 * 1.05 * factorSum * 100) / 100, parent_objective_id: null,
        status: 'active', created_by: users[0].id, updated_by: users[0].id, created_at: ts, updated_at: ts,
      });
    }
  }

  const performances: Performance[] = [];
  const days = 45;
  for (let i = days; i >= 0; i -= 1) {
    const date = addDaysISO(today, -i);
    const dow = parseISO(date).getDay();
    const weekend = dow === 0 || dow === 6 ? 1.25 : 1;
    for (const outlet of outlets) {
      const factor = OUTLET_FACTORS[outlet.code] ?? 0.9;
      if ((dow + hashCode(outlet.code)) % 9 === 0) continue;
      for (const kpi of indicators) {
        const base = KPI_BASELINES[kpi.code] ?? 10;
        const value = Math.round(base * factor * weekend * (0.85 + rnd() * 0.3) * 100) / 100;
        performances.push({
          id: uid(), outlet_id: outlet.id, indicator_id: kpi.id, performance_date: date,
          value, entered_by: users[4].id, created_at: ts, updated_at: ts,
        });
      }
    }
  }

  const commission_scales: CommissionScale[] = [
    { id: uid(), indicator_id: indicators[4].id, min_threshold: 0, max_threshold: 20, commission_rate: 400, is_active: true, created_at: ts },
    { id: uid(), indicator_id: indicators[4].id, min_threshold: 20, max_threshold: 40, commission_rate: 600, is_active: true, created_at: ts },
    { id: uid(), indicator_id: indicators[4].id, min_threshold: 40, max_threshold: null, commission_rate: 900, is_active: true, created_at: ts },
    { id: uid(), indicator_id: indicators[2].id, min_threshold: 0, max_threshold: 10, commission_rate: 300, is_active: true, created_at: ts },
    { id: uid(), indicator_id: indicators[2].id, min_threshold: 10, max_threshold: 25, commission_rate: 500, is_active: true, created_at: ts },
    { id: uid(), indicator_id: indicators[2].id, min_threshold: 25, max_threshold: null, commission_rate: 800, is_active: true, created_at: ts },
    { id: uid(), indicator_id: indicators[7].id, min_threshold: 0, max_threshold: 5, commission_rate: 1500, is_active: true, created_at: ts },
    { id: uid(), indicator_id: indicators[7].id, min_threshold: 5, max_threshold: 15, commission_rate: 2500, is_active: true, created_at: ts },
    { id: uid(), indicator_id: indicators[7].id, min_threshold: 15, max_threshold: null, commission_rate: 4000, is_active: true, created_at: ts },
    { id: uid(), indicator_id: indicators[6].id, min_threshold: 0, max_threshold: null, commission_rate: 1000, is_active: true, created_at: ts },
    { id: uid(), indicator_id: indicators[5].id, min_threshold: 0, max_threshold: 2, commission_rate: 200, is_active: true, created_at: ts },
    { id: uid(), indicator_id: indicators[5].id, min_threshold: 2, max_threshold: 4, commission_rate: 350, is_active: true, created_at: ts },
    { id: uid(), indicator_id: indicators[5].id, min_threshold: 4, max_threshold: null, commission_rate: 500, is_active: true, created_at: ts },
  ];

  const mkPlan = (p: Omit<ActionPlan, 'id' | 'created_at' | 'updated_at'>): ActionPlan => ({
    ...p, id: uid(), created_at: ts, updated_at: ts,
  });
  const action_plans: ActionPlan[] = [
    mkPlan({ outlet_id: outlets[3].id, title: 'Rattrapage activations SIM', problem: 'Taux de réalisation SIM sous 65 % depuis 3 semaines', objective: 'Revenir à 90 % de l’objectif mensuel', action: 'Animation terrain quotidienne + kit welcome bonus', responsible: 'Kader Ouattara', start_date: addDaysISO(today, -5), end_date: addDaysISO(today, 9), priority: 'critical', status: 'in_progress', comments: 'Point quotidien à 18 h avec le responsable régional.', created_by: users[1].id }),
    mkPlan({ outlet_id: outlets[2].id, title: 'Formation marchands Orange Money', problem: 'Enrôlement commerçants en baisse (−40 % vs mois dernier)', objective: '15 nouveaux marchands signés ce mois', action: 'Tournée marchés avec tablette d’enrôlement dédiée', responsible: 'Mariam Cissé', start_date: addDaysISO(today, -2), end_date: addDaysISO(today, 12), priority: 'high', status: 'todo', comments: null, created_by: users[3].id }),
    mkPlan({ outlet_id: outlets[1].id, title: 'Push installs Max it!', problem: 'Sous-performance digitale (68 % de l’objectif)', objective: 'Atteindre 100 % de l’objectif installs', action: 'Démonstration systématique en caisse + QR code vitrine', responsible: 'Équipe Cocody', start_date: addDaysISO(today, -1), end_date: addDaysISO(today, 13), priority: 'medium', status: 'in_progress', comments: null, created_by: users[2].id }),
    mkPlan({ outlet_id: outlets[0].id, title: 'Guichet cash-in dédié heures de pointe', problem: 'File d’attente > 20 min le samedi', objective: 'Réduire l’attente à moins de 10 min', action: 'Second guichet OM ouvert 10 h – 14 h le samedi', responsible: 'Serge N’Guessan', start_date: addDaysISO(today, -12), end_date: addDaysISO(today, -2), priority: 'low', status: 'done', comments: 'Test concluant, pérennisé sur tous les samedis.', created_by: users[2].id }),
  ];

  return {
    regions, partners, outlets, users, indicators, objectives,
    performances, commission_scales, action_plans,
    audit_logs: [] as AuditLog[],
    notifications: [] as AppNotification[],
  };
}

let cache: DB | null = null;
let version = 0;
const listeners = new Set<() => void>();

export function getDB(): DB {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      cache = JSON.parse(raw) as DB;
      return cache;
    }
  } catch {
    cache = null;
  }
  cache = seed();
  persist();
  return cache;
}

function persist(): void {
  if (!cache) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch {
    /* stockage indisponible : mode mémoire uniquement */
  }
}

export function mutateDB(fn: (db: DB) => void): void {
  const db = getDB();
  fn(db);
  persist();
  version += 1;
  listeners.forEach((l) => l());
}

export function subscribeDB(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function getDBVersion(): number {
  return version;
}

export function resetDB(): void {
  cache = seed();
  persist();
  version += 1;
  listeners.forEach((l) => l());
}

export function findUser(email: string): UserRecord | null {
  const db = getDB();
  return db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase()) ?? null;
}
