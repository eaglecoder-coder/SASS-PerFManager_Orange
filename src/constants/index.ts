import type { KpiCategory, PeriodType, PlanPriority, PlanStatus, Role } from '../types';

export const ROLE_META: Record<Role, { label: string; short: string; scope: string; badge: string; dot: string }> = {
  ORANGE_ADMIN: {
    label: 'Administrateur Orange CI',
    short: 'Admin Orange',
    scope: 'Vision nationale',
    badge: 'bg-ink text-paper',
    dot: 'bg-signal',
  },
  ORANGE_REGIONAL: {
    label: 'Responsable régional',
    short: 'Resp. régional',
    scope: 'Périmètre régional',
    badge: 'bg-navy-2 text-paper',
    dot: 'bg-sky-400',
  },
  PARTNER_ADMIN: {
    label: 'Administrateur partenaire',
    short: 'Partenaire',
    scope: 'Réseau partenaire',
    badge: 'bg-signal text-paper',
    dot: 'bg-signal',
  },
  AGENCY_MANAGER: {
    label: 'Manager de point de vente',
    short: 'Manager PdV',
    scope: 'Point de vente',
    badge: 'bg-ok text-paper',
    dot: 'bg-ok',
  },
};

export const CATEGORY_META: Record<KpiCategory, { label: string; chip: string; hex: string }> = {
  orange_money: { label: 'Orange Money', chip: 'bg-signal-soft text-signal-deep', hex: '#f16e00' },
  connectivite: { label: 'Connectivité', chip: 'bg-sky-100 text-sky-800', hex: '#0e7490' },
  vente: { label: 'Vente', chip: 'bg-violet-100 text-violet-800', hex: '#6d5bd0' },
  digital: { label: 'Digital', chip: 'bg-teal-100 text-teal-800', hex: '#0d8f7a' },
};

export const PERIOD_META: Record<PeriodType, string> = {
  annual: 'Annuel',
  quarterly: 'Trimestriel',
  monthly: 'Mensuel',
};

export const PRIORITY_META: Record<PlanPriority, { label: string; chip: string; rank: number }> = {
  critical: { label: 'Critique', chip: 'bg-bad text-paper', rank: 0 },
  high: { label: 'Haute', chip: 'bg-bad-soft text-bad', rank: 1 },
  medium: { label: 'Moyenne', chip: 'bg-warn-soft text-warn', rank: 2 },
  low: { label: 'Basse', chip: 'bg-line-soft text-ink-2', rank: 3 },
};

export const PLAN_STATUS_META: Record<PlanStatus, { label: string; chip: string }> = {
  todo: { label: 'À faire', chip: 'bg-line-soft text-ink-2' },
  in_progress: { label: 'En cours', chip: 'bg-warn-soft text-warn' },
  done: { label: 'Terminé', chip: 'bg-ok-soft text-ok' },
  cancelled: { label: 'Annulé', chip: 'bg-bad-soft text-bad' },
};

export const NOTIF_META: Record<string, { label: string; chip: string }> = {
  missing_entry: { label: 'Saisie manquante', chip: 'bg-bad-soft text-bad' },
  objective_risk: { label: 'Objectif à risque', chip: 'bg-warn-soft text-warn' },
  trend_down: { label: 'Tendance en baisse', chip: 'bg-warn-soft text-warn' },
  forecast: { label: 'Prévision', chip: 'bg-signal-soft text-signal-deep' },
  info: { label: 'Information', chip: 'bg-line-soft text-ink-2' },
};

/** Indicateurs de type "stock" : agrégés en moyenne, pas en somme */
export const AVG_INDICATOR_CODES = ['ARPU_NEW'];

export const KPI_BASELINES: Record<string, number> = {
  OM_CASHIN: 8.5,
  OM_CASHOUT: 6.2,
  OM_NEW_WALLETS: 14,
  OM_MERCHANTS: 3,
  SIM_ACTIV: 22,
  RECHARGE: 2.4,
  PORT_IN: 4,
  TERMINALS: 6,
  ARPU_NEW: 3200,
  OM_APP_INSTALLS: 9,
};

export const OUTLET_FACTORS: Record<string, number> = {
  AGBEO001: 1.12,
  AGBEO002: 0.97,
  YESH001: 0.81,
  YESH002: 0.63,
};

export const DEMO_PASSWORD = 'Demo1234!';
