import type {
  ActionPlan, AppNotification, AuditLog, CommissionLine, CommissionScale, DB,
  Indicator, KpiSummary, Objective, Outlet, Partner, Performance, Profile,
  Region, Role, UserRecord,
} from '../types';
import { AVG_INDICATOR_CODES } from '../constants';
import { buildProfile, findUser, getDB, mutateDB } from './db';
import { addDaysISO, dayOfMonth, daysInMonthOf, monthKey, rateStatus, todayISO, uid } from './format';

export class ApiError extends Error {
  duplicates: string[];
  constructor(message: string, duplicates: string[] = []) {
    super(message);
    this.name = 'ApiError';
    this.duplicates = duplicates;
  }
}

const now = () => new Date().toISOString();

function audit(db: DB, profile: Profile, action: AuditLog['action'], tableName: string, recordId: string, oldValues: Record<string, unknown> | null, newValues: Record<string, unknown> | null): void {
  db.audit_logs.unshift({
    id: uid(), user_id: profile.id, action, table_name: tableName, record_id: recordId,
    old_values: oldValues, new_values: newValues, ip_address: '10.24.8.17', created_at: now(),
  });
}

function requireRoles(profile: Profile, roles: Role[], label: string): void {
  if (!roles.includes(profile.role)) {
    throw new ApiError(`Accès refusé : ${label} réservé à ${roles.join(', ')}.`);
  }
}

/** Périmètre RLS reproduit côté client : liste stricte des PdV visibles. */
export function visibleOutletIds(profile: Profile, db: DB): string[] {
  switch (profile.role) {
    case 'ORANGE_ADMIN':
      return db.outlets.filter((o) => o.is_active).map((o) => o.id);
    case 'ORANGE_REGIONAL': {
      const partnerIds = new Set(db.partners.filter((p) => p.region_id === profile.region_id).map((p) => p.id));
      return db.outlets.filter((o) => partnerIds.has(o.partner_id)).map((o) => o.id);
    }
    case 'PARTNER_ADMIN':
      return db.outlets.filter((o) => o.partner_id === profile.partner_id).map((o) => o.id);
    case 'AGENCY_MANAGER':
      return profile.outlet_id ? [profile.outlet_id] : [];
    default:
      return [];
  }
}

function assertOutletVisible(profile: Profile, db: DB, outletId: string): void {
  if (!visibleOutletIds(profile, db).includes(outletId)) {
    throw new ApiError('Accès refusé : ce point de vente est hors de votre périmètre (règle d’isolation).');
  }
}

function partnerInRegion(db: DB, partnerId: string | null, regionId: string | null): boolean {
  if (!partnerId) return false;
  return db.partners.some((p) => p.id === partnerId && p.region_id === regionId);
}

function outletInRegion(db: DB, outletId: string | null, regionId: string | null): boolean {
  if (!outletId) return false;
  const outlet = db.outlets.find((o) => o.id === outletId);
  return outlet ? partnerInRegion(db, outlet.partner_id, regionId) : false;
}

function outletInPartner(db: DB, outletId: string | null, partnerId: string | null): boolean {
  if (!outletId) return false;
  return db.outlets.some((o) => o.id === outletId && o.partner_id === partnerId);
}

function upsert<T extends { id: string; created_at: string; updated_at: string }>(
  db: DB, arr: T[], row: T,
): { existing: T | undefined } {
  const idx = arr.findIndex((r) => r.id === row.id);
  if (idx >= 0) {
    arr[idx] = { ...row, updated_at: now() };
    return { existing: arr[idx] };
  }
  arr.unshift(row);
  return { existing: undefined };
}

export function aggregate(db: DB, outletIds: string[], indicatorId: string, from: string, to: string): number {
  const indicator = db.indicators.find((i) => i.id === indicatorId);
  const rows = db.performances.filter(
    (p) => outletIds.includes(p.outlet_id) && p.indicator_id === indicatorId && p.performance_date >= from && p.performance_date <= to,
  );
  if (rows.length === 0) return 0;
  if (indicator && AVG_INDICATOR_CODES.includes(indicator.code)) {
    return rows.reduce((s, p) => s + p.value, 0) / rows.length;
  }
  return rows.reduce((s, p) => s + p.value, 0);
}

export function monthlyObjectiveForOutlets(db: DB, outletIds: string[], indicatorId: string, monthISO: string): number | null {
  const [y, m] = monthKey(monthISO).split('-').map(Number);
  const rows = db.objectives.filter(
    (o) => o.target_level === 'outlet' && o.indicator_id === indicatorId && o.period_type === 'monthly'
      && o.period_year === y && o.period_value === m && outletIds.includes(o.outlet_id ?? ''),
  );
  if (rows.length === 0) return null;
  return rows.reduce((s, o) => s + o.target_value, 0);
}

export function summarizeKpis(db: DB, outletIds: string[], from: string, to: string): KpiSummary[] {
  return db.indicators
    .filter((i) => i.is_active)
    .sort((a, b) => a.display_order - b.display_order)
    .map((indicator) => {
      const realized = aggregate(db, outletIds, indicator.id, from, to);
      const objective = monthlyObjectiveForOutlets(db, outletIds, indicator.id, from);
      const gap = objective === null ? null : realized - objective;
      const rate = objective === null || objective === 0 ? null : (realized / objective) * 100;
      return { indicator, realized, objective, gap, rate, status: rateStatus(rate) };
    });
}

export function computeCommissions(db: DB, outletIds: string[], from: string, to: string): { lines: CommissionLine[]; total: number } {
  const lines: CommissionLine[] = [];
  for (const indicator of db.indicators.filter((i) => i.is_active)) {
    const scales = db.commission_scales
      .filter((s) => s.indicator_id === indicator.id && s.is_active)
      .sort((a, b) => a.min_threshold - b.min_threshold);
    if (scales.length === 0) continue;
    const units = aggregate(db, outletIds, indicator.id, from, to);
    let commission = 0;
    for (const scale of scales) {
      const span = scale.max_threshold === null ? Infinity : scale.max_threshold - scale.min_threshold;
      const inTier = Math.min(Math.max(units - scale.min_threshold, 0), span);
      commission += inTier * scale.commission_rate;
    }
    lines.push({ indicator_id: indicator.id, code: indicator.code, name: indicator.name, unit: indicator.unit, units, commission, has_scale: true });
  }
  const total = lines.reduce((s, l) => s + l.commission, 0);
  return { lines: lines.filter((l) => l.commission > 0 || l.units > 0), total };
}

export const api = {
  authenticate(email: string, password: string): Profile {
    const user = findUser(email);
    if (!user || user.password !== password) throw new ApiError('Identifiants invalides. Vérifiez votre email et votre mot de passe.');
    if (!user.is_active) throw new ApiError('Ce compte a été désactivé. Contactez votre administrateur Orange.');
    return buildProfile(user, getDB());
  },

  listRegions(profile: Profile): Region[] {
    const db = getDB();
    if (profile.role === 'ORANGE_ADMIN') return [...db.regions];
    if (profile.role === 'ORANGE_REGIONAL') return db.regions.filter((r) => r.id === profile.region_id);
    return db.regions.filter((r) => r.id === profile.region_id);
  },

  listPartners(profile: Profile): Partner[] {
    const db = getDB();
    if (profile.role === 'ORANGE_ADMIN') return [...db.partners];
    if (profile.role === 'ORANGE_REGIONAL') return db.partners.filter((p) => p.region_id === profile.region_id);
    if (profile.role === 'PARTNER_ADMIN') return db.partners.filter((p) => p.id === profile.partner_id);
    return [];
  },

  listOutlets(profile: Profile): Outlet[] {
    const db = getDB();
    const ids = new Set(visibleOutletIds(profile, db));
    return db.outlets.filter((o) => ids.has(o.id));
  },

  listUsers(profile: Profile): UserRecord[] {
    requireRoles(profile, ['ORANGE_ADMIN'], 'la gestion des utilisateurs');
    return [...getDB().users];
  },

  listIndicators(): Indicator[] {
    return [...getDB().indicators].sort((a, b) => a.display_order - b.display_order);
  },

  saveRegion(profile: Profile, data: Omit<Region, 'created_at' | 'updated_at'>): Region {
    requireRoles(profile, ['ORANGE_ADMIN'], 'la gestion des régions');
    let saved: Region = { ...data, created_at: '', updated_at: '' };
    mutateDB((db) => {
      if (db.regions.some((r) => r.code.toLowerCase() === data.code.toLowerCase() && r.id !== data.id)) {
        throw new ApiError(`Le code région « ${data.code} » existe déjà.`);
      }
      const row: Region = { ...data, created_at: now(), updated_at: now() };
      const old = db.regions.find((r) => r.id === data.id);
      upsert(db, db.regions, row);
      saved = row;
      audit(db, profile, old ? 'UPDATE' : 'INSERT', 'regions', row.id, old ? { ...old } : null, { ...row });
    });
    return saved;
  },

  deleteRegion(profile: Profile, id: string): void {
    requireRoles(profile, ['ORANGE_ADMIN'], 'la suppression de régions');
    mutateDB((db) => {
      if (db.partners.some((p) => p.region_id === id)) throw new ApiError('Région rattachée à des partenaires : suppression impossible.');
      const old = db.regions.find((r) => r.id === id);
      db.regions = db.regions.filter((r) => r.id !== id);
      if (old) audit(db, profile, 'DELETE', 'regions', id, { ...old }, null);
    });
  },

  savePartner(profile: Profile, data: Omit<Partner, 'created_at' | 'updated_at'>): Partner {
    requireRoles(profile, ['ORANGE_ADMIN', 'ORANGE_REGIONAL'], 'la gestion des partenaires');
    if (profile.role === 'ORANGE_REGIONAL' && data.region_id !== profile.region_id) {
      throw new ApiError('Accès refusé : partenaire hors de votre région.');
    }
    let saved: Partner = { ...data, created_at: '', updated_at: '' };
    mutateDB((db) => {
      if (db.partners.some((p) => p.code.toLowerCase() === data.code.toLowerCase() && p.id !== data.id)) {
        throw new ApiError(`Le code partenaire « ${data.code} » existe déjà.`);
      }
      const row: Partner = { ...data, created_at: now(), updated_at: now() };
      const old = db.partners.find((p) => p.id === data.id);
      upsert(db, db.partners, row);
      saved = row;
      audit(db, profile, old ? 'UPDATE' : 'INSERT', 'partners', row.id, old ? { ...old } : null, { ...row });
    });
    return saved;
  },

  deletePartner(profile: Profile, id: string): void {
    requireRoles(profile, ['ORANGE_ADMIN'], 'la suppression de partenaires');
    mutateDB((db) => {
      if (db.outlets.some((o) => o.partner_id === id)) throw new ApiError('Des points de vente sont rattachés à ce partenaire.');
      const old = db.partners.find((p) => p.id === id);
      db.partners = db.partners.filter((p) => p.id !== id);
      if (old) audit(db, profile, 'DELETE', 'partners', id, { ...old }, null);
    });
  },

  saveOutlet(profile: Profile, data: Omit<Outlet, 'created_at' | 'updated_at'>): Outlet {
    requireRoles(profile, ['ORANGE_ADMIN', 'ORANGE_REGIONAL', 'PARTNER_ADMIN'], 'la gestion des points de vente');
    const db = getDB();
    if (profile.role === 'PARTNER_ADMIN' && data.partner_id !== profile.partner_id) {
      throw new ApiError('Accès refusé : rattachement à un autre partenaire interdit.');
    }
    if (profile.role === 'ORANGE_REGIONAL' && !partnerInRegion(db, data.partner_id, profile.region_id)) {
      throw new ApiError('Accès refusé : le partenaire n’appartient pas à votre région.');
    }
    let saved: Outlet = { ...data, created_at: '', updated_at: '' };
    mutateDB((d2) => {
      if (d2.outlets.some((o) => o.code.toLowerCase() === data.code.toLowerCase() && o.id !== data.id)) {
        throw new ApiError(`Le code PdV « ${data.code} » existe déjà.`);
      }
      const row: Outlet = { ...data, created_at: now(), updated_at: now() };
      const old = d2.outlets.find((o) => o.id === data.id);
      upsert(d2, d2.outlets, row);
      saved = row;
      audit(d2, profile, old ? 'UPDATE' : 'INSERT', 'outlets', row.id, old ? { ...old } : null, { ...row });
    });
    return saved;
  },

  deleteOutlet(profile: Profile, id: string): void {
    requireRoles(profile, ['ORANGE_ADMIN'], 'la suppression de points de vente');
    mutateDB((db) => {
      if (db.performances.some((p) => p.outlet_id === id)) throw new ApiError('Ce PdV possède un historique de performances : désactivez-le plutôt.');
      const old = db.outlets.find((o) => o.id === id);
      db.outlets = db.outlets.filter((o) => o.id !== id);
      if (old) audit(db, profile, 'DELETE', 'outlets', id, { ...old }, null);
    });
  },

  saveUser(profile: Profile, data: Omit<UserRecord, 'created_at' | 'updated_at'>): UserRecord {
    requireRoles(profile, ['ORANGE_ADMIN'], 'la gestion des utilisateurs');
    let saved: UserRecord = { ...data, created_at: '', updated_at: '' };
    mutateDB((db) => {
      if (db.users.some((u) => u.email.toLowerCase() === data.email.toLowerCase() && u.id !== data.id)) {
        throw new ApiError(`L’email « ${data.email} » est déjà utilisé.`);
      }
      const row: UserRecord = { ...data, created_at: now(), updated_at: now() };
      const old = db.users.find((u) => u.id === data.id);
      upsert(db, db.users, row);
      saved = row;
      audit(db, profile, old ? 'UPDATE' : 'INSERT', 'users', row.id, old ? { ...old, password: '•••' } : null, { ...row, password: '•••' });
    });
    return saved;
  },

  deleteUser(profile: Profile, id: string): void {
    requireRoles(profile, ['ORANGE_ADMIN'], 'la suppression d’utilisateurs');
    if (id === profile.id) throw new ApiError('Vous ne pouvez pas supprimer votre propre compte.');
    mutateDB((db) => {
      const old = db.users.find((u) => u.id === id);
      db.users = db.users.filter((u) => u.id !== id);
      if (old) audit(db, profile, 'DELETE', 'users', id, { ...old, password: '•••' }, null);
    });
  },

  saveIndicator(profile: Profile, data: Omit<Indicator, 'created_at' | 'updated_at'>): Indicator {
    requireRoles(profile, ['ORANGE_ADMIN'], 'la gestion des indicateurs');
    let saved: Indicator = { ...data, created_at: '', updated_at: '' };
    mutateDB((db) => {
      if (db.indicators.some((i) => i.code.toLowerCase() === data.code.toLowerCase() && i.id !== data.id)) {
        throw new ApiError(`Le code KPI « ${data.code} » existe déjà.`);
      }
      const row: Indicator = { ...data, created_at: now(), updated_at: now() };
      const old = db.indicators.find((i) => i.id === data.id);
      upsert(db, db.indicators, row);
      saved = row;
      audit(db, profile, old ? 'UPDATE' : 'INSERT', 'indicators', row.id, old ? { ...old } : null, { ...row });
    });
    return saved;
  },

  listObjectives(profile: Profile): Objective[] {
    const db = getDB();
    if (profile.role === 'ORANGE_ADMIN') return [...db.objectives];
    if (profile.role === 'ORANGE_REGIONAL') {
      return db.objectives.filter((o) =>
        o.region_id === profile.region_id
        || partnerInRegion(db, o.partner_id, profile.region_id)
        || outletInRegion(db, o.outlet_id, profile.region_id));
    }
    if (profile.role === 'PARTNER_ADMIN') {
      return db.objectives.filter((o) =>
        o.partner_id === profile.partner_id || outletInPartner(db, o.outlet_id, profile.partner_id));
    }
    return db.objectives.filter((o) => o.outlet_id === profile.outlet_id);
  },

  saveObjective(profile: Profile, data: Omit<Objective, 'created_at' | 'updated_at' | 'created_by' | 'updated_by'>): Objective {
    requireRoles(profile, ['ORANGE_ADMIN', 'ORANGE_REGIONAL', 'PARTNER_ADMIN'], 'la définition d’objectifs');
    const db = getDB();
    if (profile.role === 'PARTNER_ADMIN') {
      const inScope = (data.target_level === 'partner' && data.partner_id === profile.partner_id)
        || (data.target_level === 'outlet' && outletInPartner(db, data.outlet_id, profile.partner_id));
      if (!inScope) throw new ApiError('Accès refusé : objectif hors de votre périmètre partenaire.');
    }
    if (profile.role === 'ORANGE_REGIONAL') {
      const inScope = (data.target_level === 'region' && data.region_id === profile.region_id)
        || (data.target_level === 'partner' && partnerInRegion(db, data.partner_id, profile.region_id))
        || (data.target_level === 'outlet' && outletInRegion(db, data.outlet_id, profile.region_id));
      if (!inScope) throw new ApiError('Accès refusé : objectif hors de votre région.');
    }
    let saved: Objective = { ...data, created_by: profile.id, updated_by: profile.id, created_at: '', updated_at: '' };
    mutateDB((d2) => {
      const dup = d2.objectives.find((o) =>
        o.id !== data.id
        && o.target_level === data.target_level
        && o.outlet_id === data.outlet_id && o.partner_id === data.partner_id && o.region_id === data.region_id
        && o.indicator_id === data.indicator_id && o.period_type === data.period_type
        && o.period_year === data.period_year && o.period_value === data.period_value);
      if (dup) throw new ApiError('Un objectif identique existe déjà (même cible, même indicateur, même période).');
      const row: Objective = { ...data, created_by: profile.id, updated_by: profile.id, created_at: now(), updated_at: now() };
      const old = d2.objectives.find((o) => o.id === data.id);
      upsert(d2, d2.objectives, row);
      saved = row;
      audit(d2, profile, old ? 'UPDATE' : 'INSERT', 'objectives', row.id, old ? { ...old } : null, { ...row });
    });
    return saved;
  },

  deleteObjective(profile: Profile, id: string): void {
    requireRoles(profile, ['ORANGE_ADMIN', 'ORANGE_REGIONAL'], 'la suppression d’objectifs');
    mutateDB((db) => {
      const old = db.objectives.find((o) => o.id === id);
      db.objectives = db.objectives.filter((o) => o.id !== id);
      if (old) audit(db, profile, 'DELETE', 'objectives', id, { ...old }, null);
    });
  },

  listPerformances(profile: Profile, filters: { outletIds?: string[]; from?: string; to?: string; indicatorId?: string } = {}): Performance[] {
    const db = getDB();
    const visible = new Set(visibleOutletIds(profile, db));
    const requested = filters.outletIds ?? [...visible];
    const outOfScope = requested.filter((id) => !visible.has(id));
    if (outOfScope.length > 0) throw new ApiError('Accès refusé : certains PdV demandés sont hors de votre périmètre.');
    return db.performances
      .filter((p) => requested.includes(p.outlet_id))
      .filter((p) => (!filters.from || p.performance_date >= filters.from) && (!filters.to || p.performance_date <= filters.to))
      .filter((p) => !filters.indicatorId || p.indicator_id === filters.indicatorId)
      .sort((a, b) => b.performance_date.localeCompare(a.performance_date));
  },

  performancesForDate(profile: Profile, outletId: string, date: string): Performance[] {
    const db = getDB();
    assertOutletVisible(profile, db, outletId);
    return db.performances.filter((p) => p.outlet_id === outletId && p.performance_date === date);
  },

  savePerformanceBatch(
    profile: Profile,
    outletId: string,
    date: string,
    entries: { indicator_id: string; value: number }[],
    overwrite: boolean,
  ): { inserted: number; updated: number } {
    const db = getDB();
    assertOutletVisible(profile, db, outletId);
    if (profile.role === 'AGENCY_MANAGER' && outletId !== profile.outlet_id) {
      throw new ApiError('Isolation PdV violée : vous ne pouvez saisir que votre propre point de vente.');
    }
    if (date > todayISO()) throw new ApiError('Impossible de saisir une performance future.');
    if (entries.length === 0) throw new ApiError('Aucune valeur à enregistrer.');

    let inserted = 0;
    let updated = 0;
    mutateDB((d2) => {
      const existing = d2.performances.filter((p) => p.outlet_id === outletId && p.performance_date === date);
      const existingByIndicator = new Map(existing.map((p) => [p.indicator_id, p]));
      const duplicates = entries
        .filter((e) => existingByIndicator.has(e.indicator_id))
        .map((e) => d2.indicators.find((i) => i.id === e.indicator_id)?.code ?? e.indicator_id);
      if (duplicates.length > 0 && !overwrite) {
        throw new ApiError('Saisie déjà effectuée pour cette date (contrainte UNIQUE outlet × indicateur × date).', duplicates);
      }
      for (const entry of entries) {
        const old = existingByIndicator.get(entry.indicator_id);
        if (old) {
          old.value = entry.value;
          old.entered_by = profile.id;
          old.updated_at = now();
          updated += 1;
          audit(d2, profile, 'UPDATE', 'performances', old.id, { value: (old as Performance).value }, { ...old });
        } else {
          const row: Performance = {
            id: uid(), outlet_id: outletId, indicator_id: entry.indicator_id, performance_date: date,
            value: entry.value, entered_by: profile.id, created_at: now(), updated_at: now(),
          };
          d2.performances.unshift(row);
          inserted += 1;
          audit(d2, profile, 'INSERT', 'performances', row.id, null, { ...row });
        }
      }
    });
    return { inserted, updated };
  },

  listCommissionScales(profile: Profile): CommissionScale[] {
    requireRoles(profile, ['ORANGE_ADMIN', 'ORANGE_REGIONAL', 'PARTNER_ADMIN'], 'la consultation des barèmes');
    return [...getDB().commission_scales];
  },

  saveCommissionScale(profile: Profile, data: Omit<CommissionScale, 'created_at'>): CommissionScale {
    requireRoles(profile, ['ORANGE_ADMIN'], 'la gestion des barèmes');
    let saved: CommissionScale = { ...data, created_at: '' };
    mutateDB((db) => {
      const row: CommissionScale = { ...data, created_at: now() };
      const idx = db.commission_scales.findIndex((s) => s.id === data.id);
      const old = idx >= 0 ? db.commission_scales[idx] : undefined;
      if (idx >= 0) db.commission_scales[idx] = row;
      else db.commission_scales.push(row);
      saved = row;
      audit(db, profile, old ? 'UPDATE' : 'INSERT', 'commission_scales', row.id, old ? { ...old } : null, { ...row });
    });
    return saved;
  },

  deleteCommissionScale(profile: Profile, id: string): void {
    requireRoles(profile, ['ORANGE_ADMIN'], 'la gestion des barèmes');
    mutateDB((db) => {
      const old = db.commission_scales.find((s) => s.id === id);
      db.commission_scales = db.commission_scales.filter((s) => s.id !== id);
      if (old) audit(db, profile, 'DELETE', 'commission_scales', id, { ...old }, null);
    });
  },

  listActionPlans(profile: Profile): ActionPlan[] {
    const db = getDB();
    const ids = new Set(visibleOutletIds(profile, db));
    return db.action_plans.filter((p) => ids.has(p.outlet_id));
  },

  saveActionPlan(profile: Profile, data: Omit<ActionPlan, 'created_at' | 'updated_at' | 'created_by'>): ActionPlan {
    requireRoles(profile, ['ORANGE_ADMIN', 'ORANGE_REGIONAL', 'PARTNER_ADMIN'], 'la création de plans d’action');
    const db = getDB();
    assertOutletVisible(profile, db, data.outlet_id);
    let saved: ActionPlan = { ...data, created_by: profile.id, created_at: '', updated_at: '' };
    mutateDB((d2) => {
      const row: ActionPlan = { ...data, created_by: profile.id, created_at: now(), updated_at: now() };
      const old = d2.action_plans.find((p) => p.id === data.id);
      upsert(d2, d2.action_plans, row);
      saved = row;
      audit(d2, profile, old ? 'UPDATE' : 'INSERT', 'action_plans', row.id, old ? { ...old } : null, { ...row });
    });
    return saved;
  },

  updateActionPlanStatus(profile: Profile, id: string, status: ActionPlan['status'], comments?: string): void {
    const db = getDB();
    const plan = db.action_plans.find((p) => p.id === id);
    if (!plan) throw new ApiError('Plan d’action introuvable.');
    assertOutletVisible(profile, db, plan.outlet_id);
    mutateDB((d2) => {
      const target = d2.action_plans.find((p) => p.id === id);
      if (!target) return;
      const old = { ...target };
      target.status = status;
      if (comments !== undefined) target.comments = comments;
      target.updated_at = now();
      audit(d2, profile, 'UPDATE', 'action_plans', id, old, { ...target });
    });
  },

  deleteActionPlan(profile: Profile, id: string): void {
    requireRoles(profile, ['ORANGE_ADMIN', 'ORANGE_REGIONAL', 'PARTNER_ADMIN'], 'la suppression de plans');
    mutateDB((db) => {
      const old = db.action_plans.find((p) => p.id === id);
      db.action_plans = db.action_plans.filter((p) => p.id !== id);
      if (old) audit(db, profile, 'DELETE', 'action_plans', id, { ...old }, null);
    });
  },

  listAuditLogs(profile: Profile): AuditLog[] {
    requireRoles(profile, ['ORANGE_ADMIN'], 'le journal d’audit');
    return [...getDB().audit_logs];
  },

  listNotifications(profile: Profile): AppNotification[] {
    return getDB().notifications
      .filter((n) => n.user_id === profile.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  markNotificationRead(profile: Profile, id: string): void {
    mutateDB((db) => {
      const n = db.notifications.find((x) => x.id === id && x.user_id === profile.id);
      if (n) n.is_read = true;
    });
  },

  markAllNotificationsRead(profile: Profile): void {
    mutateDB((db) => {
      db.notifications.forEach((n) => {
        if (n.user_id === profile.id) n.is_read = true;
      });
    });
  },

  generateAlerts(profile: Profile): number {
    const db = getDB();
    const outlets = api.listOutlets(profile);
    const today = todayISO();
    const yesterday = addDaysISO(today, -1);
    const monthStart = today.slice(0, 8) + '01';
    const isManager = profile.role === 'AGENCY_MANAGER';
    const pending: Omit<AppNotification, 'id' | 'is_read' | 'created_at'>[] = [];

    const outletsMissing = outlets.filter(
      (o) => !db.performances.some((p) => p.outlet_id === o.id && p.performance_date === yesterday),
    );
    if (isManager && outletsMissing.length > 0) {
      pending.push({
        user_id: profile.id, type: 'missing_entry',
        title: `Saisie manquante — ${outletsMissing[0].name}`,
        message: `Aucune performance enregistrée le ${yesterday}. La saisie quotidienne est obligatoire.`,
      });
    } else if (!isManager && outletsMissing.length > 0) {
      pending.push({
        user_id: profile.id, type: 'missing_entry',
        title: `${outletsMissing.length} PdV sans saisie hier`,
        message: `${outletsMissing.slice(0, 3).map((o) => o.name).join(', ')}${outletsMissing.length > 3 ? '…' : ''} — relancez les managers concernés.`,
      });
    }

    const risky: string[] = [];
    const forecasted: string[] = [];
    for (const outlet of outlets) {
      const summaries = summarizeKpis(db, [outlet.id], monthStart, today);
      const withObj = summaries.filter((s) => s.rate !== null);
      if (withObj.length === 0) continue;
      const globalRate = withObj.reduce((s, k) => s + (k.rate ?? 0), 0) / withObj.length;
      if (globalRate < 70) risky.push(outlet.name);

      const dom = dayOfMonth(today);
      const dim = daysInMonthOf(today);
      if (dom >= 5) {
        const projected = globalRate * (dim / dom);
        if (projected < 80 && globalRate >= 70) forecasted.push(outlet.name);
      }

      if (isManager) {
        for (const s of withObj) {
          if ((s.rate ?? 100) < 70) {
            pending.push({
              user_id: profile.id, type: 'objective_risk',
              title: `${s.indicator.name} à ${Math.round(s.rate ?? 0)} % de l’objectif`,
              message: `Objectif mensuel : ${s.objective ?? 0} ${s.indicator.unit} · réalisé : ${Math.round(s.realized * 100) / 100}. Un plan d’action est recommandé.`,
            });
          }
        }
        const last3 = aggregate(db, [outlet.id], db.indicators[4]?.id ?? '', addDaysISO(today, -3), addDaysISO(today, -1));
        const prev3 = aggregate(db, [outlet.id], db.indicators[4]?.id ?? '', addDaysISO(today, -6), addDaysISO(today, -4));
        if (prev3 > 0 && last3 < prev3 * 0.85) {
          pending.push({
            user_id: profile.id, type: 'trend_down',
            title: 'Tendance SIM en recul sur 3 jours',
            message: `Activations en baisse de ${Math.round((1 - last3 / prev3) * 100)} % par rapport aux 3 jours précédents.`,
          });
        }
      }
    }

    if (!isManager) {
      if (risky.length > 0) {
        pending.push({
          user_id: profile.id, type: 'objective_risk',
          title: `${risky.length} PdV sous 70 % de leur objectif mensuel`,
          message: `${risky.slice(0, 3).join(', ')}${risky.length > 3 ? '…' : ''}`,
        });
      }
      if (forecasted.length > 0) {
        pending.push({
          user_id: profile.id, type: 'forecast',
          title: 'Prévision mensuelle sous 80 %',
          message: `Au rythme actuel : ${forecasted.slice(0, 3).join(', ')}${forecasted.length > 3 ? '…' : ''} n’atteindront pas 80 % de l’objectif.`,
        });
      }
    }

    let created = 0;
    mutateDB((d2) => {
      for (const n of pending) {
        const exists = d2.notifications.some((x) => x.user_id === n.user_id && !x.is_read && x.type === n.type && x.title === n.title);
        if (exists) continue;
        d2.notifications.unshift({ ...n, id: uid(), is_read: false, created_at: now() });
        created += 1;
      }
    });
    return created;
  },
};

export function entityLabel(db: DB, objective: Objective): string {
  if (objective.target_level === 'outlet') return db.outlets.find((o) => o.id === objective.outlet_id)?.name ?? '—';
  if (objective.target_level === 'partner') return db.partners.find((p) => p.id === objective.partner_id)?.name ?? '—';
  return db.regions.find((r) => r.id === objective.region_id)?.name ?? '—';
}

export function userName(db: DB, id: string | null): string {
  if (!id) return '—';
  return db.users.find((u) => u.id === id)?.full_name ?? 'Utilisateur supprimé';
}
