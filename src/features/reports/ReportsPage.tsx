import { useMemo, useState } from 'react';
import { Download, FileBarChart } from 'lucide-react';
import type { Profile } from '../../types';
import { CATEGORY_META } from '../../constants';
import { aggregate, computeCommissions, summarizeKpis, visibleOutletIds } from '../../lib/api';
import { addDaysISO, endOfMonthISO, fmtFCFA, fmtNum, fmtPct, rateStatus, startOfMonthISO, todayISO } from '../../lib/format';
import { useDB } from '../../hooks/useData';
import { Button, Card, Chip, cx, Field, Input, Select, StatusChip, Table, Row } from '../../components/ui';
import { exportCSV, exportExcel, exportSlug } from '../../lib/export';

type Preset = 'today' | 'week' | 'month' | 'lastmonth' | 'custom';

const PRESETS: { value: Preset; label: string }[] = [
  { value: 'today', label: 'Aujourd’hui' },
  { value: 'week', label: '7 derniers jours' },
  { value: 'month', label: 'Mois en cours' },
  { value: 'lastmonth', label: 'Mois dernier' },
  { value: 'custom', label: 'Personnalisé' },
];

export function ReportsPage({ profile }: { profile: Profile }) {
  const db = useDB();
  const [preset, setPreset] = useState<Preset>('month');
  const today = todayISO();
  const [customFrom, setCustomFrom] = useState(addDaysISO(today, -6));
  const [customTo, setCustomTo] = useState(today);

  const { from, to } = useMemo(() => {
    switch (preset) {
      case 'today': return { from: today, to: today };
      case 'week': return { from: addDaysISO(today, -6), to: today };
      case 'month': return { from: startOfMonthISO(today), to: today };
      case 'lastmonth': {
        const firstThisMonth = startOfMonthISO(today);
        const lastPrev = addDaysISO(firstThisMonth, -1);
        return { from: startOfMonthISO(lastPrev), to: lastPrev };
      }
      case 'custom': return { from: customFrom, to: customTo };
      default: return { from: startOfMonthISO(today), to: today };
    }
  }, [preset, today, customFrom, customTo]);

  const outletIds = useMemo(() => visibleOutletIds(profile, db), [profile, db]);
  const [scope, setScope] = useState('all');
  const scopedIds = scope === 'all' ? outletIds : [scope];
  const multi = scopedIds.length > 1;

  const summaries = useMemo(() => summarizeKpis(db, scopedIds, from, to), [db, scopedIds, from, to]);
  const commissions = useMemo(() => computeCommissions(db, scopedIds, from, to), [db, scopedIds, from, to]);

  const perOutlet = useMemo(() => db.outlets.filter((o) => outletIds.includes(o.id)).map((o) => {
    const sums = summarizeKpis(db, [o.id], from, to);
    const withRate = sums.filter((s) => s.rate !== null);
    const rate = withRate.length ? withRate.reduce((acc, s) => acc + (s.rate ?? 0), 0) / withRate.length : null;
    const om = sums.filter((s) => s.indicator.code === 'OM_CASHIN').reduce((acc, s) => acc + s.realized, 0);
    const comm = computeCommissions(db, [o.id], from, to);
    const entries = db.performances.filter((p) => p.outlet_id === o.id && p.performance_date >= from && p.performance_date <= to).length;
    return { outlet: o, rate, om, comm: comm.total, entries, partner: db.partners.find((p) => p.id === o.partner_id) };
  }).sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1)), [db, outletIds, from, to]);

  const kpiRows = () => summaries.map((s) => ({
    Indicateur: s.indicator.name,
    Code: s.indicator.code,
    Catégorie: CATEGORY_META[s.indicator.category].label,
    'Réalisé': Math.round(s.realized * 100) / 100,
    'Unité': s.indicator.unit,
    'Objectif': s.objective === null ? '' : s.objective,
    'Écart': s.gap === null ? '' : Math.round(s.gap * 100) / 100,
    'Taux (%)': s.rate === null ? '' : Math.round(s.rate * 10) / 10,
  }));

  const outletRows = () => perOutlet.map((r) => ({
    'PdV': r.outlet.name,
    'Code': r.outlet.code,
    'Partenaire': r.partner?.name ?? '',
    'Taux global (%)': r.rate === null ? '' : Math.round(r.rate * 10) / 10,
    'Cash-in OM (M FCFA)': Math.round(r.om * 100) / 100,
    'Commission (FCFA)': Math.round(r.comm),
    'Lignes saisies': r.entries,
  }));

  const periodLabel = `${from} → ${to}`;
  const scopeName = scope === 'all'
    ? (profile.role === 'AGENCY_MANAGER' ? profile.outlet_code ?? 'PdV' : 'périmètre complet')
    : db.outlets.find((o) => o.id === scope)?.code ?? 'PdV';

  return (
    <div className="space-y-5">
      <Card
        title={<span className="flex items-center gap-2"><FileBarChart size={16} className="text-signal" /> Générateur de rapports</span>}
        subtitle="Quotidien, hebdomadaire, mensuel — export CSV (papaparse) et Excel (xlsx)"
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="inline-flex rounded-md border border-line bg-line-soft/60 p-0.5">
            {PRESETS.map((p) => (
              <button key={p.value} onClick={() => setPreset(p.value)} className={cx('rounded px-3 py-1.5 text-[12.5px] font-semibold transition-all', preset === p.value ? 'bg-card text-ink shadow-sm' : 'text-ink-3 hover:text-ink')}>
                {p.label}
              </button>
            ))}
          </div>
          {preset === 'custom' && (
            <>
              <Field label="Du" className="w-40"><Input type="date" value={customFrom} max={customTo} onChange={(e) => setCustomFrom(e.target.value)} /></Field>
              <Field label="Au" className="w-40"><Input type="date" value={customTo} min={customFrom} max={today} onChange={(e) => setCustomTo(e.target.value)} /></Field>
            </>
          )}
          {profile.role !== 'AGENCY_MANAGER' && (
            <Field label="Périmètre" className="w-60">
              <Select value={scope} onChange={(e) => setScope(e.target.value)}>
                <option value="all">Tous les PdV visibles ({outletIds.length})</option>
                {db.outlets.filter((o) => outletIds.includes(o.id)).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </Select>
            </Field>
          )}
          <div className="ml-auto flex gap-1.5 pb-0.5">
            <Button size="sm" variant="outline" onClick={() => exportCSV(exportSlug(['rapport', scopeName]), kpiRows())}><Download size={13} /> CSV</Button>
            <Button size="sm" variant="signal" onClick={() => exportExcel(exportSlug(['rapport', scopeName]), kpiRows(), 'KPI')}><Download size={13} /> Excel</Button>
          </div>
        </div>
        <p className="mt-3 text-[12px] font-semibold text-ink-3">Période : <span className="font-mono tabular text-ink-2">{periodLabel}</span> · Commission estimée sur la période : <span className="font-mono tabular font-black text-signal-deep">{fmtFCFA(commissions.total)}</span></p>
      </Card>

      <div className="grid gap-5 xl:grid-cols-5">
        <Card title="Réalisé vs objectif par KPI" subtitle={`${from} → ${to}`} className="xl:col-span-3">
          <Table head={['Indicateur', 'Réalisé', 'Objectif', 'Écart', 'Taux']}>
            {summaries.map((s) => (
              <Row key={s.indicator.id}>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className={cx('rounded px-1.5 py-0.5 text-[10px] font-bold uppercase', CATEGORY_META[s.indicator.category].chip)}>{s.indicator.code}</span>
                    <span className="text-[13px] font-semibold text-ink">{s.indicator.name}</span>
                  </div>
                </td>
                <td className="font-mono tabular px-3 py-2.5 text-[13px] font-bold text-ink">{fmtNum(s.realized)} <span className="text-[10px] text-ink-3">{s.indicator.unit}</span></td>
                <td className="font-mono tabular px-3 py-2.5 text-[13px] text-ink-2">{s.objective === null ? '—' : fmtNum(s.objective)}</td>
                <td className={cx('font-mono tabular px-3 py-2.5 text-[13px] font-semibold', s.gap === null ? 'text-ink-3' : s.gap >= 0 ? 'text-ok' : 'text-bad')}>{s.gap === null ? '—' : `${s.gap >= 0 ? '+' : ''}${fmtNum(s.gap)}`}</td>
                <td className="px-3 py-2.5"><StatusChip status={rateStatus(s.rate)} label={s.rate === null ? '—' : fmtPct(Math.round(s.rate * 10) / 10)} /></td>
              </Row>
            ))}
          </Table>
        </Card>

        <Card title="Commission par indicateur" subtitle="Moteur de paliers cumulatifs" className="xl:col-span-2">
          {commissions.lines.length === 0 ? (
            <p className="py-6 text-center text-xs text-ink-3">Aucun indicateur barémé sur la période.</p>
          ) : (
            <ul className="divide-y divide-line-soft">
              {commissions.lines.map((l) => (
                <li key={l.indicator_id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-ink">{l.name}</p>
                    <p className="font-mono tabular text-[11px] text-ink-3">{fmtNum(Math.round(l.units * 100) / 100)} {l.unit}</p>
                  </div>
                  <span className="font-mono tabular shrink-0 text-[13px] font-black text-signal-deep">{fmtFCFA(l.commission)}</span>
                </li>
              ))}
              <li className="flex items-center justify-between gap-3 py-3">
                <Chip className="bg-ink text-paper">Total période</Chip>
                <span className="font-display tabular text-lg font-black text-ink">{fmtFCFA(commissions.total)}</span>
              </li>
            </ul>
          )}
        </Card>
      </div>

      {multi && (
        <Card
          title="Synthèse par point de vente"
          subtitle={`Classement sur ${periodLabel}`}
          actions={
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" onClick={() => exportCSV(exportSlug(['synthese_pdv']), outletRows())}><Download size={13} /> CSV</Button>
              <Button size="sm" variant="outline" onClick={() => exportExcel(exportSlug(['synthese_pdv']), outletRows(), 'PdV')}><Download size={13} /> Excel</Button>
            </div>
          }
        >
          <Table head={['PdV', 'Partenaire', 'Taux global', 'Cash-in OM', 'Commission', 'Saisies']}>
            {perOutlet.map((r) => (
              <Row key={r.outlet.id}>
                <td className="px-3 py-2.5">
                  <p className="text-[13px] font-bold text-ink">{r.outlet.name}</p>
                  <p className="font-mono text-[10.5px] text-ink-3">{r.outlet.code}</p>
                </td>
                <td className="px-3 py-2.5 text-[12.5px] text-ink-2">{r.partner?.name ?? '—'}</td>
                <td className="px-3 py-2.5"><StatusChip status={rateStatus(r.rate)} label={r.rate === null ? '—' : fmtPct(Math.round(r.rate * 10) / 10)} /></td>
                <td className="font-mono tabular px-3 py-2.5 text-[13px] font-semibold text-ink-2">{fmtNum(r.om)} M</td>
                <td className="font-mono tabular px-3 py-2.5 text-[13px] font-black text-signal-deep">{fmtFCFA(r.comm)}</td>
                <td className="font-mono tabular px-3 py-2.5 text-[13px] text-ink-2">{r.entries} lignes</td>
              </Row>
            ))}
          </Table>
        </Card>
      )}
    </div>
  );
}
