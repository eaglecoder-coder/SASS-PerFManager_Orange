import type { KpiStatus } from '../types';

let counter = 0;
export function uid(): string {
  counter += 1;
  return `${Date.now().toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayISO(): string {
  return toISO(new Date());
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function addDaysISO(iso: string, n: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function startOfMonthISO(iso: string): string {
  const d = parseISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth(), 1));
}

export function endOfMonthISO(iso: string): string {
  const d = parseISO(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0));
}

export function daysInMonthOf(iso: string): number {
  const d = parseISO(iso);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export function dayOfMonth(iso: string): number {
  return parseISO(iso).getDate();
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86400000);
}

const nfInt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const nfNum = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

export function fmtInt(n: number): string {
  return nfInt.format(Math.round(n));
}

export function fmtNum(n: number): string {
  return nfNum.format(n);
}

export function fmtCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${nfNum.format(n / 1_000_000_000)} Md`;
  if (abs >= 1_000_000) return `${nfNum.format(n / 1_000_000)} M`;
  if (abs >= 10_000) return `${nfNum.format(n / 1_000)} k`;
  return nfNum.format(n);
}

export function fmtFCFA(n: number): string {
  return `${nfInt.format(Math.round(n))} FCFA`;
}

export function fmtPct(rate: number | null): string {
  if (rate === null || Number.isNaN(rate)) return '—';
  return `${nfNum.format(rate)} %`;
}

const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short' });
const dateFullFmt = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });

export function fmtDate(iso: string): string {
  return dateFmt.format(parseISO(iso));
}

export function fmtDateFull(iso: string): string {
  return dateFullFmt.format(parseISO(iso));
}

export function fmtDateTime(ts: string): string {
  return dateTimeFmt.format(new Date(ts));
}

export function fmtMonth(isoInMonth: string): string {
  const d = parseISO(isoInMonth);
  const s = monthFmt.format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function periodLabel(type: 'annual' | 'quarterly' | 'monthly', year: number, value: number | null): string {
  if (type === 'annual') return `Année ${year}`;
  if (type === 'quarterly') return `T${value} ${year}`;
  const names = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
  return `${names[(value ?? 1) - 1]} ${year}`;
}

/** Statut d'un taux de réalisation : >= 100 vert · >= 70 orange · < 70 rouge */
export function rateStatus(rate: number | null): KpiStatus {
  if (rate === null || Number.isNaN(rate)) return 'none';
  if (rate >= 100) return 'ok';
  if (rate >= 70) return 'warn';
  return 'bad';
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
