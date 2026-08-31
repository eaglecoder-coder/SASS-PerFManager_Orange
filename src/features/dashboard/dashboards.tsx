import { useMemo, useState, type ReactNode } from 'react';
import { AlertTriangle, ArrowRight, PenSquare, TrendingDown, TrendingUp } from 'lucide-react';
import type { DB, KpiSummary, Profile } from '../../types';
import { CATEGORY_META } from '../../constants';
import { aggregate, computeCommissions, monthlyObjectiveForOutlets, summarizeKpis, visibleOutletIds } from '../../lib/api';
import { addDaysISO, dayOfMonth, daysInMonthOf, fmtCompact, fmtDateFull, fmtFCFA, fmtInt, fmtNum, fmtPct, rateStatus, startOfMonthISO, todayISO } from '../../lib/format';
import { useDB } from '../../hooks/useData';
import { Button, Card, Chip, cx, EmptyState, Progress, Select, StatusChip, Table, Row } from '../../components/ui';
import { KpiTrendChart, RankingBars, RateBarChart, STATUS_HEX } from './charts';
import type { RouteKey } from '../../components/layout/AppShell';

interface DashProps {
  profile: Profile;
  onNavigate: (r: RouteKey) => void;
}

function useMonthScope() {
  const today = todayISO();
  return { today, monthStart: startOfMonthISO(today), dom: dayOfMonth(today), dim: daysInMonthOf(today) };
}

function StatCard({ label, value, unit, chip, foot, accent = false }: {
  label: string; value: string; unit?: string; chip?: ReactNode; foot?: ReactNode; accent?: boolean;
}) {
  return (
    <div className={cx('group relative overflow-hidden rounded-lg border p-4 shadow-card transition-transform duration-200 hover:-translate-y-0.5', accent ? 'border-signal/40 bg-navy' : 'border-line bg-card')}>
      {accent && <span className="absolute inset-y-0 left-0 w-1 bg-signal" />}
      <div className="flex items-center justify-between gap-2">
        <p className={cx('text-[11px] font-bold uppercase tracking-[0.14em]', accent ? 'text-white/50' : 'text-ink-3')}>{label}</p>
        {chip}
      </div>
      <p className={cx('font-display tabular mt-2 text-[26px] font-black leading-none tracking-tight', accent ? 'text-white' : 'text-ink')}>
        {value}{unit && <span className={cx('ml-1 text-[13px] font-bold', accent ? 'text-signal' : 'text-ink-3')}>{unit}</span>}
      </p>
      {foot && <div className={cx('mt-2.5 text-[12px] font-medium', accent ? 'text-white/60' : 'text-ink-3')}>{foot}</div>}
    </div>
  );
}

function KpiTable({ summaries, compact = false }: { summaries: KpiSummary[]; compact?: boolean }) {
  return (
    <Table head={['Indicateur', 'Réalisé', 'Objectif', 'Écart', 'Taux', compact ? '' : 'Progression']}>
      {summaries.map((s) => (
        <Row key={s.indicator.id}>
          <td className="px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span className={cx('rounded px-1.5 py-0.5 text-[10px] font-bold uppercase', CATEGORY_META[s.indicator.category].chip)}>
                {s.indicator.code}
              </span>
              <span className="text-[13px] font-semibold text-ink">{s.indicator.name}</span>
            </div>
          </td>
          <td className="font-mono tabular px-3 py-2.5 text-[13px] font-bold text-ink">{fmtNum(s.realized)} <span className="text-[10px] font-medium text-ink-3">{s.indicator.unit}</span></td>
          <td className="font-mono tabular px-3 py-2.5 text-[13px] text-ink-2">{s.objective === null ? '—' : fmtNum(s.objective)}</td>
          <td className={cx('font-mono tabular px-3 py-2.5 text-[13px] font-semibold', s.gap === null ? 'text-ink-3' : s.gap >= 0 ? 'text-ok' : 'text-bad')}>
            {s.gap === null ? '—' : `${s.gap >= 0 ? '+' : ''}${fmtNum(s.gap)}`}
          </td>
          <td className="px-3 py-2.5"><StatusChip status={s.status} label={s.rate === null ? 'Sans obj.' : fmtPct(s.rate)} /></td>
          {!compact && (
            <td className="px-3 py-2.5"><Progress rate={s.rate} className="min-w-24" /></td>
          )}
        </Row>
      ))}
    </Table>
  );
}

function trendSeries(db: DB, outletIds: string[], indicatorId: string, from: string, to: string, monthStart: string, dim: number) {
  const objective = monthlyObjectiveForOutlets(db, outletIds, indicatorId, monthStart);
  const dailyTarget = objective === null ? null : objective / dim;
  const out: { date: string; value: number; target: number | null }[] = [];
  let d = from;
  while (d <= to) {
    const value = aggregate(db, outletIds, indicatorId, d, d);
    out.push({ date: d.slice(5).replace('-', '/'), value: Math.round(value * 100) / 100, target: dailyTarget === null ? null : Math.round(dailyTarget * 100) / 100 });
    d = addDaysISO(d, 1);
  }
  return out;
}

function globalRate(db: DB, outletIds: string[], from: string, to: string): number | null {
  const withRate = summarizeKpis(db, outletIds, from, to).filter((s) => s.rate !== null);
  if (withRate.length === 0) return null;
  return withRate.reduce((sum, s) => sum + (s.rate ?? 0), 0) / withRate.length;
}

function missingDays(db: DB, outletId: string, monthStart: string, yesterday: string): number {
  let count = 0;
  let d = monthStart;
  while (d <= yesterday) {
    if (!db.performances.some((p) => p.outlet_id === outletId && p.performance_date === d)) count += 1;
    d = addDaysISO(d, 1);
  }
  return count;
}

function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <h2 className="font-display text-[15px] font-bold tracking-tight text-ink">{children}</h2>
      {right}
    </div>
  );
}

/* ============================= ORANGE_ADMIN ============================= */
export function DashboardAdmin({ profile, onNavigate }: DashProps) {
  const db = useDB();
  const { today, monthStart, dim } = useMonthScope();
  const outletIds = useMemo(() => visibleOutletIds(profile, db), [profile, db]);

  const summaries = useMemo(() => summarizeKpis(db, outletIds, monthStart, today), [db, outletIds, monthStart, today]);
  const omVolume = summaries.filter((s) => s.indicator.category === 'orange_money' && s.indicator.unit === 'M FCFA').reduce((s, k) => s + k.realized, 0);
  const commissions = useMemo(() => computeCommissions(db, outletIds, monthStart, today), [db, outletIds, monthStart, today]);

  const outletScores = useMemo(() => db.outlets.filter((o) => outletIds.includes(o.id)).map((o) => {
    const rate = globalRate(db, [o.id], monthStart, today);
    const partner = db.partners.find((p) => p.id === o.partner_id);
    return { outlet: o, partnerName: partner?.name ?? '—', rate, missing: missingDays(db, o.id, monthStart, addDaysISO(today, -1)) };
  }).sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1)), [db, outletIds, monthStart, today]);

  const underperformers = outletScores.filter((s) => s.rate !== null && s.rate < 70);
  const [trendKpi, setTrendKpi] = useState(db.indicators[0]?.id ?? '');
  const trend = useMemo(() => trendSeries(db, outletIds, trendKpi, addDaysISO(today, -29), today, monthStart, dim), [db, outletIds, trendKpi, today, monthStart, dim]);
  const trendIndicator = db.indicators.find((i) => i.id === trendKpi);

  return (
    <div className="space-y-5">
      <div className="stagger grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Volume Orange Money" value={fmtNum(omVolume)} unit="M FCFA" chip={<Chip className="bg-signal-soft text-signal-deep">{fmtMonthShort(monthStart)}</Chip>} foot={`Cumul mois courant · ${outletIds.length} PdV`} />
        <StatCard label="Commissions estimées" value={fmtCompact(commissions.total)} unit="FCFA" foot="Selon barèmes par paliers, mois courant" accent />
        <StatCard label="PdV sous objectif (< 70 %)" value={String(underperformers.length)} chip={underperformers.length > 0 ? <Chip className="bg-bad-soft text-bad">Alerte</Chip> : <Chip className="bg-ok-soft text-ok">Sain</Chip>} foot={`Sur ${outletScores.length} points de vente actifs`} />
        <StatCard label="Taux moyen réseau" value={fmtPct(outletScores.reduce((s, o) => s + (o.rate ?? 0), 0) / Math.max(outletScores.length, 1))} foot="Moyenne des taux de réalisation mensuels" />
      </div>

      <div className="grid gap-5 xl:grid-cols-5">
        <Card title="Taux de réalisation par KPI" subtitle="Mois courant · périmètre national · référence 100 %" className="xl:col-span-3">
          <RateBarChart data={summaries.map((s) => ({ name: s.indicator.code, rate: s.rate, status: s.status }))} />
        </Card>
        <Card
          title="Évolution quotidienne — réseau"
          subtitle="30 derniers jours"
          className="xl:col-span-2"
          actions={
            <Select value={trendKpi} onChange={(e) => setTrendKpi(e.target.value)} className="h-8 w-44 text-[12px]">
              {db.indicators.filter((i) => i.is_active).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </Select>
          }
        >
          <KpiTrendChart data={trend} unit={trendIndicator?.unit ?? ''} />
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Classement des points de vente" subtitle="Taux de réalisation global · mois courant">
          <RankingBars
            items={outletScores.map((s) => ({
              label: s.outlet.name, sub: s.partnerName, value: Math.round((s.rate ?? 0) * 10) / 10,
              rate: s.rate, status: rateStatus(s.rate),
            }))}
            unit="%"
          />
        </Card>
        <Card title="Partenaires sous-performants" subtitle="PdV sous 70 % de l’objectif mensuel" actions={<Button size="sm" variant="outline" onClick={() => onNavigate('action-plans')}>Plans d’action <ArrowRight size={13} /></Button>}>
          {underperformers.length === 0 ? (
            <EmptyState icon={<TrendingUp size={22} />} title="Aucun PdV sous-performant" hint="Tous les points de vente sont au-dessus de 70 % de leur objectif mensuel." />
          ) : (
            <ul className="space-y-2.5">
              {underperformers.map((s) => (
                <li key={s.outlet.id} className="flex items-center gap-3 rounded-md border border-bad/20 bg-bad-soft/40 px-3 py-2.5 transition-colors hover:border-bad/40">
                  <AlertTriangle size={16} className="shrink-0 text-bad" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold text-ink">{s.outlet.name}</p>
                    <p className="text-[11px] text-ink-3">{s.partnerName} · {s.missing} jour(s) sans saisie ce mois</p>
                  </div>
                  <span className="font-mono tabular text-[15px] font-black text-bad">{fmtPct(s.rate)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Détail KPI — réseau national" subtitle={`Réalisé vs objectif · ${fmtMonthShort(monthStart)}`} actions={<Button size="sm" variant="outline" onClick={() => onNavigate('reports')}>Exporter <ArrowRight size={13} /></Button>}>
        <KpiTable summaries={summaries} />
      </Card>
    </div>
  );
}

function fmtMonthShort(monthStartISO: string): string {
  const names = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
  const m = Number(monthStartISO.slice(5, 7));
  return names[m - 1] ?? '';
}

/* ============================= ORANGE_REGIONAL ============================= */
export function DashboardRegional({ profile, onNavigate }: DashProps) {
  const db = useDB();
  const { today, monthStart, dim } = useMonthScope();
  const outletIds = useMemo(() => visibleOutletIds(profile, db), [profile, db]);
  const partners = db.partners.filter((p) => p.region_id === profile.region_id);
  const summaries = useMemo(() => summarizeKpis(db, outletIds, monthStart, today), [db, outletIds, monthStart, today]);

  const partnerStats = useMemo(() => partners.map((p) => {
    const ids = db.outlets.filter((o) => o.partner_id === p.id).map((o) => o.id);
    const rate = globalRate(db, ids, monthStart, today);
    const comm = computeCommissions(db, ids, monthStart, today);
    const om = summarizeKpis(db, ids, monthStart, today).filter((s) => s.indicator.code === 'OM_CASHIN').reduce((s, k) => s + k.realized, 0);
    return { partner: p, count: ids.length, rate, comm: comm.total, om };
  }), [db, partners, monthStart, today]);

  const outletScores = useMemo(() => db.outlets.filter((o) => outletIds.includes(o.id)).map((o) => ({
    outlet: o,
    partnerName: db.partners.find((p) => p.id === o.partner_id)?.name ?? '—',
    rate: globalRate(db, [o.id], monthStart, today),
  })).sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1)), [db, outletIds, monthStart, today]);

  const [trendOutlet, setTrendOutlet] = useState('region');
  const [trendKpi, setTrendKpi] = useState(db.indicators[0]?.id ?? '');
  const scopeIds = trendOutlet === 'region' ? outletIds : [trendOutlet];
  const trend = useMemo(() => trendSeries(db, scopeIds, trendKpi, addDaysISO(today, -29), today, monthStart, dim), [db, scopeIds, trendKpi, today, monthStart, dim]);
  const trendIndicator = db.indicators.find((i) => i.id === trendKpi);

  return (
    <div className="space-y-5">
      <div className="stagger grid gap-3 lg:grid-cols-2">
        {partnerStats.map((ps) => (
          <div key={ps.partner.id} className="group rounded-lg border border-line bg-card p-4 shadow-card transition-transform duration-200 hover:-translate-y-0.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-3">Partenaire</p>
                <p className="font-display mt-1 text-lg font-black tracking-tight text-ink">{ps.partner.name}</p>
                <p className="text-[12px] text-ink-3">{ps.count} PdV · Code {ps.partner.code}</p>
              </div>
              <StatusChip status={rateStatus(ps.rate)} label={fmtPct(ps.rate)} />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line-soft pt-3 text-center">
              <div>
                <p className="font-mono tabular text-[15px] font-black text-ink">{fmtNum(ps.om)}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-3">Cash-in M FCFA</p>
              </div>
              <div>
                <p className="font-mono tabular text-[15px] font-black text-ink">{fmtCompact(ps.comm)}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-3">Commission FCFA</p>
              </div>
              <div>
                <p className="font-mono tabular text-[15px] font-black" style={{ color: STATUS_HEX[rateStatus(ps.rate)] }}>{fmtPct(ps.rate)}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-3">Taux global</p>
              </div>
            </div>
            <Progress rate={ps.rate} className="mt-3" />
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-5">
        <Card title="Taux de réalisation par KPI" subtitle={`Région ${profile.region_code ?? ''} · mois courant`} className="xl:col-span-3">
          <RateBarChart data={summaries.map((s) => ({ name: s.indicator.code, rate: s.rate, status: s.status }))} />
        </Card>
        <Card
          title="Évolution quotidienne"
          subtitle="30 derniers jours"
          className="xl:col-span-2"
          actions={
            <div className="flex gap-1.5">
              <Select value={trendOutlet} onChange={(e) => setTrendOutlet(e.target.value)} className="h-8 w-36 text-[12px]">
                <option value="region">Toute la région</option>
                {db.outlets.filter((o) => outletIds.includes(o.id)).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </Select>
              <Select value={trendKpi} onChange={(e) => setTrendKpi(e.target.value)} className="h-8 w-36 text-[12px]">
                {db.indicators.filter((i) => i.is_active).map((i) => <option key={i.id} value={i.id}>{i.code}</option>)}
              </Select>
            </div>
          }
        >
          <KpiTrendChart data={trend} unit={trendIndicator?.unit ?? ''} />
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Classement des PdV de la région" subtitle="Taux de réalisation global · mois courant">
          <RankingBars items={outletScores.map((s) => ({ label: s.outlet.name, sub: s.partnerName, value: Math.round((s.rate ?? 0) * 10) / 10, rate: s.rate, status: rateStatus(s.rate) }))} unit="%" />
        </Card>
        <Card title="Détail KPI — région" subtitle={`Réalisé vs objectif · ${fmtMonthShort(monthStart)}`} actions={<Button size="sm" variant="outline" onClick={() => onNavigate('reports')}>Exporter <ArrowRight size={13} /></Button>}>
          <KpiTable summaries={summaries} compact />
        </Card>
      </div>
    </div>
  );
}

/* ============================= PARTNER_ADMIN ============================= */
export function DashboardPartner({ profile, onNavigate }: DashProps) {
  const db = useDB();
  const { today, monthStart, dim } = useMonthScope();
  const outlets = db.outlets.filter((o) => o.partner_id === profile.partner_id);
  const outletIds = outlets.map((o) => o.id);
  const summaries = useMemo(() => summarizeKpis(db, outletIds, monthStart, today), [db, outletIds, monthStart, today]);
  const commissions = useMemo(() => computeCommissions(db, outletIds, monthStart, today), [db, outletIds, monthStart, today]);

  const outletStats = useMemo(() => outlets.map((o) => {
    const rate = globalRate(db, [o.id], monthStart, today);
    const comm = computeCommissions(db, [o.id], monthStart, today);
    return { outlet: o, rate, comm: comm.total, missing: missingDays(db, o.id, monthStart, addDaysISO(today, -1)) };
  }).sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1)), [db, outlets, monthStart, today]);

  const [trendOutlet, setTrendOutlet] = useState(outlets[0]?.id ?? '');
  const [trendKpi, setTrendKpi] = useState(db.indicators[0]?.id ?? '');
  const trend = useMemo(() => trendSeries(db, trendOutlet ? [trendOutlet] : outletIds, trendKpi, addDaysISO(today, -29), today, monthStart, dim), [db, trendOutlet, outletIds, trendKpi, today, monthStart, dim]);
  const trendIndicator = db.indicators.find((i) => i.id === trendKpi);

  return (
    <div className="space-y-5">
      <div className="stagger grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard label="Commission estimée" value={fmtCompact(commissions.total)} unit="FCFA" foot="Mois courant · barèmes par paliers" accent />
        <StatCard label="Points de vente" value={String(outlets.length)} foot={`${profile.partner_name ?? ''} · ${profile.region_name ?? ''}`} />
        <StatCard label="Taux global partenaire" value={fmtPct(globalRate(db, outletIds, monthStart, today))} chip={<StatusChip status={rateStatus(globalRate(db, outletIds, monthStart, today))} label={rateStatus(globalRate(db, outletIds, monthStart, today)) === 'ok' ? 'Sur objectif' : rateStatus(globalRate(db, outletIds, monthStart, today)) === 'warn' ? 'À surveiller' : 'Critique'} />} />
        <StatCard label="Saisies manquantes" value={String(outletStats.reduce((s, o) => s + o.missing, 0))} unit="jours" chip={outletStats.reduce((s, o) => s + o.missing, 0) > 0 ? <Chip className="bg-bad-soft text-bad">Relancer</Chip> : <Chip className="bg-ok-soft text-ok">À jour</Chip>} foot="Jours sans saisie ce mois, tous PdV" />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Classement de vos PdV" subtitle="Taux de réalisation global · mois courant">
          <RankingBars items={outletStats.map((s) => ({ label: s.outlet.name, sub: s.outlet.code, value: Math.round((s.rate ?? 0) * 10) / 10, rate: s.rate, status: rateStatus(s.rate) }))} unit="%" />
          <div className="mt-4 border-t border-line-soft pt-3">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-3">Commission estimée par PdV</p>
            <ul className="space-y-1.5">
              {outletStats.map((s) => (
                <li key={s.outlet.id} className="flex items-center justify-between rounded px-2 py-1.5 text-[13px] transition-colors hover:bg-line-soft/50">
                  <span className="font-semibold text-ink-2">{s.outlet.name}</span>
                  <span className="font-mono tabular font-black text-signal-deep">{fmtFCFA(s.comm)}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
        <Card
          title="Évolution quotidienne"
          subtitle="30 derniers jours"
          actions={
            <div className="flex gap-1.5">
              <Select value={trendOutlet} onChange={(e) => setTrendOutlet(e.target.value)} className="h-8 w-40 text-[12px]">
                {outlets.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </Select>
              <Select value={trendKpi} onChange={(e) => setTrendKpi(e.target.value)} className="h-8 w-32 text-[12px]">
                {db.indicators.filter((i) => i.is_active).map((i) => <option key={i.id} value={i.id}>{i.code}</option>)}
              </Select>
            </div>
          }
        >
          <KpiTrendChart data={trend} unit={trendIndicator?.unit ?? ''} />
        </Card>
      </div>

      <Card title="Détail KPI — réseau partenaire" subtitle={`Réalisé vs objectif · ${fmtMonthShort(monthStart)} · sommes consolidées de vos PdV`} actions={<Button size="sm" variant="outline" onClick={() => onNavigate('reports')}>Exporter <ArrowRight size={13} /></Button>}>
        <KpiTable summaries={summaries} />
      </Card>
    </div>
  );
}

/* ============================= AGENCY_MANAGER ============================= */
export function DashboardManager({ profile, onNavigate }: DashProps) {
  const db = useDB();
  const { today, monthStart, dim } = useMonthScope();
  const outletId = profile.outlet_id ?? '';
  const outletIds = [outletId];

  const summaries = useMemo(() => summarizeKpis(db, outletIds, monthStart, today), [db, outletIds, monthStart, today]);
  const todayEntries = db.performances.filter((p) => p.outlet_id === outletId && p.performance_date === today);
  const activeKpis = db.indicators.filter((i) => i.is_active);
  const enteredToday = activeKpis.filter((i) => todayEntries.some((p) => p.indicator_id === i.id)).length;

  const focusCodes = ['OM_CASHIN', 'SIM_ACTIV', 'RECHARGE', 'OM_APP_INSTALLS'];
  const focusCards = focusCodes.map((code) => {
    const indicator = db.indicators.find((i) => i.code === code);
    if (!indicator) return null;
    const todayRow = todayEntries.find((p) => p.indicator_id === indicator.id);
    const objective = monthlyObjectiveForOutlets(db, outletIds, indicator.id, monthStart);
    const dailyTarget = objective === null ? null : objective / dim;
    const rate = todayRow && dailyTarget ? (todayRow.value / dailyTarget) * 100 : null;
    return { indicator, value: todayRow?.value ?? null, rate, dailyTarget };
  }).filter((x) => x !== null);

  const [trendKpi, setTrendKpi] = useState(db.indicators[0]?.id ?? '');
  const trend = useMemo(() => trendSeries(db, outletIds, trendKpi, addDaysISO(today, -29), today, monthStart, dim), [db, outletIds, trendKpi, today, monthStart, dim]);
  const trendIndicator = db.indicators.find((i) => i.id === trendKpi);

  const plans = db.action_plans.filter((p) => p.outlet_id === outletId && p.status !== 'done' && p.status !== 'cancelled');

  return (
    <div className="space-y-5">
      <div className="anim-rise flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-navy px-5 py-4 shadow-card">
        <div>
          <p className="font-display text-lg font-black tracking-tight text-white">
            {profile.outlet_name} <span className="text-white/40">·</span> <span className="text-signal">{fmtDateFull(today)}</span>
          </p>
          <p className="mt-0.5 text-[12px] text-white/55">
            {enteredToday === activeKpis.length
              ? 'Saisie du jour complète — toutes les performances sont remontées.'
              : `${enteredToday}/${activeKpis.length} indicateurs saisis aujourd'hui.`}
          </p>
        </div>
        <Button variant="signal" onClick={() => onNavigate('performances')}>
          <PenSquare size={15} /> {enteredToday > 0 ? 'Compléter la saisie' : 'Saisir mes performances'}
        </Button>
      </div>

      <div className="stagger grid grid-cols-2 gap-3 xl:grid-cols-4">
        {focusCards.map((fc) => (
          <StatCard
            key={fc.indicator.id}
            label={fc.indicator.name}
            value={fc.value === null ? '—' : fmtNum(fc.value)}
            unit={fc.indicator.unit}
            chip={fc.value === null
              ? <Chip className="bg-line-soft text-ink-3">Non saisi</Chip>
              : <StatusChip status={rateStatus(fc.rate)} label={fc.rate === null ? 'Sans obj.' : fmtPct(fc.rate)} />}
            foot={fc.dailyTarget === null ? 'Objectif mensuel non défini' : `Rythme attendu : ${fmtNum(fc.dailyTarget)} ${fc.indicator.unit} / jour`}
          />
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-5">
        <Card title="Progression mensuelle par KPI" subtitle={`Réalisé vs objectif · ${fmtMonthShort(monthStart)}`} className="xl:col-span-3" bodyClassName="p-4 pt-2">
          <ul className="divide-y divide-line-soft">
            {summaries.map((s) => (
              <li key={s.indicator.id} className="flex items-center gap-3 py-2.5">
                <Chip className={cx('w-28 shrink-0 justify-center', CATEGORY_META[s.indicator.category].chip)}>{s.indicator.code}</Chip>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12.5px] font-semibold text-ink-2">{s.indicator.name}</span>
                    <span className="font-mono tabular shrink-0 text-[12px] font-bold text-ink">
                      {fmtNum(s.realized)} <span className="font-medium text-ink-3">/ {s.objective === null ? '—' : fmtNum(s.objective)}</span>
                    </span>
                  </div>
                  <Progress rate={s.rate} />
                </div>
                <span className="font-mono tabular w-14 shrink-0 text-right text-[12px] font-black" style={{ color: STATUS_HEX[s.status] }}>{fmtPct(s.rate)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card
          title="Évolution quotidienne"
          subtitle="30 derniers jours · votre PdV uniquement"
          className="xl:col-span-2"
          actions={
            <Select value={trendKpi} onChange={(e) => setTrendKpi(e.target.value)} className="h-8 w-40 text-[12px]">
              {db.indicators.filter((i) => i.is_active).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </Select>
          }
        >
          <KpiTrendChart data={trend} unit={trendIndicator?.unit ?? ''} />
        </Card>
      </div>

      <Card title="Mes plans d'action en cours" subtitle="Correctifs pilotés avec votre responsable régional" actions={<Button size="sm" variant="outline" onClick={() => onNavigate('action-plans')}>Tous les plans <ArrowRight size={13} /></Button>}>
        {plans.length === 0 ? (
          <EmptyState icon={<TrendingDown size={22} />} title="Aucun plan en cours" hint="Les plans d'action correctifs assignés à votre PdV apparaîtront ici." />
        ) : (
          <ul className="grid gap-2.5 md:grid-cols-2">
            {plans.map((p) => (
              <li key={p.id} className="rounded-md border border-line bg-line-soft/30 px-3.5 py-3 transition-colors hover:border-signal/50">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[13px] font-bold text-ink">{p.title}</p>
                  <Chip className={p.priority === 'critical' ? 'bg-bad text-paper' : p.priority === 'high' ? 'bg-bad-soft text-bad' : 'bg-warn-soft text-warn'}>{p.priority === 'critical' ? 'Critique' : p.priority === 'high' ? 'Haute' : 'Moyenne'}</Chip>
                </div>
                {p.action && <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-ink-3">{p.action}</p>}
                <p className="mt-1.5 text-[11px] font-semibold text-ink-3">Resp. : {p.responsible ?? '—'} {p.end_date ? `· échéance ${fmtDateFull(p.end_date)}` : ''}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/* Sélecteur de dashboard selon le rôle */
export function RoleDashboard({ profile, onNavigate }: DashProps) {
  switch (profile.role) {
    case 'ORANGE_ADMIN': return <DashboardAdmin profile={profile} onNavigate={onNavigate} />;
    case 'ORANGE_REGIONAL': return <DashboardRegional profile={profile} onNavigate={onNavigate} />;
    case 'PARTNER_ADMIN': return <DashboardPartner profile={profile} onNavigate={onNavigate} />;
    case 'AGENCY_MANAGER': return <DashboardManager profile={profile} onNavigate={onNavigate} />;
    default: return null;
  }
}

