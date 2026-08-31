import { useMemo, useState, type FormEvent } from 'react';
import { CalendarDays, Download, History, PenSquare, ShieldAlert } from 'lucide-react';
import type { Profile } from '../../types';
import { CATEGORY_META } from '../../constants';
import { api, ApiError } from '../../lib/api';
import { fmtDateFull, fmtNum, todayISO } from '../../lib/format';
import { performanceValueSchema } from '../../lib/validators';
import { useDB } from '../../hooks/useData';
import { Button, Card, Chip, cx, EmptyState, Field, Input, Select, Table, Row, useToast } from '../../components/ui';
import { exportCSV, exportExcel, exportSlug } from '../../lib/export';
import type { RouteKey } from '../../components/layout/AppShell';

export function PerformancesPage({ profile, onNavigate }: { profile: Profile; onNavigate: (r: RouteKey) => void }) {
  const db = useDB();
  const toast = useToast();
  const isManager = profile.role === 'AGENCY_MANAGER';

  /* ----- Formulaire de saisie (manager) ----- */
  const [date, setDate] = useState(todayISO());
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [duplicateCodes, setDuplicateCodes] = useState<string[]>([]);
  const [prefilled, setPrefilled] = useState(false);

  const activeKpis = db.indicators.filter((i) => i.is_active).sort((a, b) => a.display_order - b.display_order);
  const existingForDate = useMemo(
    () => (isManager && profile.outlet_id ? api.performancesForDate(profile, profile.outlet_id, date) : []),
    [db, isManager, profile, date],
  );

  const loadDate = (d: string) => {
    setDate(d);
    setDuplicateCodes([]);
    setErrors({});
    if (!isManager || !profile.outlet_id) return;
    const rows = api.performancesForDate(profile, profile.outlet_id, d);
    const next: Record<string, string> = {};
    rows.forEach((r) => { next[r.indicator_id] = String(r.value); });
    setValues(next);
    setPrefilled(rows.length > 0);
  };

  const submit = (e: FormEvent, overwrite: boolean) => {
    e.preventDefault();
    if (!profile.outlet_id) return;
    const nextErrors: Record<string, string> = {};
    const entries: { indicator_id: string; value: number }[] = [];
    for (const kpi of activeKpis) {
      const raw = (values[kpi.id] ?? '').trim();
      if (raw === '') continue;
      const parsed = performanceValueSchema.safeParse(raw);
      if (!parsed.success) {
        nextErrors[kpi.id] = parsed.error.issues[0]?.message ?? 'Valeur invalide';
        continue;
      }
      entries.push({ indicator_id: kpi.id, value: parsed.data });
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    if (entries.length === 0) {
      toast.push({ title: 'Aucune valeur à enregistrer', message: 'Renseignez au moins un indicateur.', variant: 'error' });
      return;
    }
    setSaving(true);
    window.setTimeout(() => {
      try {
        const res = api.savePerformanceBatch(profile, profile.outlet_id as string, date, entries, overwrite);
        setDuplicateCodes([]);
        setPrefilled(false);
        toast.push({
          title: overwrite ? 'Saisie mise à jour' : 'Saisie enregistrée',
          message: `${res.inserted} valeur(s) ajoutée(s), ${res.updated} mise(s) à jour pour le ${fmtDateFull(date)}.`,
          variant: 'success',
        });
        setValues({});
      } catch (err) {
        if (err instanceof ApiError && err.duplicates.length > 0) {
          setDuplicateCodes(err.duplicates);
        } else {
          toast.push({ title: 'Échec de la saisie', message: err instanceof Error ? err.message : 'Erreur inattendue.', variant: 'error' });
        }
      } finally {
        setSaving(false);
      }
    }, 350);
  };

  /* ----- Historique / consultation ----- */
  const scopedOutlets = api.listOutlets(profile);
  const [filterOutlet, setFilterOutlet] = useState<string>(isManager ? profile.outlet_id ?? '' : '');
  const [filterKpi, setFilterKpi] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');

  const rows = useMemo(() => {
    try {
      return api.listPerformances(profile, {
        outletIds: filterOutlet ? [filterOutlet] : undefined,
        indicatorId: filterKpi || undefined,
        from: filterFrom || undefined,
        to: filterTo || undefined,
      }).slice(0, 300);
    } catch {
      return [];
    }
  }, [db, profile, filterOutlet, filterKpi, filterFrom, filterTo]);

  const exportRows = () => rows.map((p) => ({
    Date: p.performance_date,
    PdV: db.outlets.find((o) => o.id === p.outlet_id)?.name ?? p.outlet_id,
    Indicateur: db.indicators.find((i) => i.id === p.indicator_id)?.name ?? p.indicator_id,
    Code: db.indicators.find((i) => i.id === p.indicator_id)?.code ?? '',
    Valeur: p.value,
    Unité: db.indicators.find((i) => i.id === p.indicator_id)?.unit ?? '',
    'Saisie par': db.users.find((u) => u.id === p.entered_by)?.full_name ?? '—',
  }));

  return (
    <div className="space-y-5">
      {isManager && (
        <Card
          title={<span className="flex items-center gap-2"><PenSquare size={16} className="text-signal" /> Saisie quotidienne des performances</span>}
          subtitle={`Point de vente : ${profile.outlet_name ?? ''} (${profile.outlet_code ?? ''}) — détecté automatiquement depuis votre profil, infalsifiable.`}
        >
          <form onSubmit={(e) => submit(e, prefilled && existingForDate.length > 0)}>
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <Field label="Date de performance" required className="w-44">
                <Input type="date" value={date} max={todayISO()} onChange={(e) => loadDate(e.target.value)} />
              </Field>
              <div className="flex items-center gap-2 pb-1">
                <CalendarDays size={15} className="text-ink-3" />
                {existingForDate.length > 0 ? (
                  <Chip className="bg-warn-soft text-warn">{existingForDate.length} valeur(s) déjà saisie(s) — mise à jour</Chip>
                ) : (
                  <Chip className="bg-ok-soft text-ok">Journée non saisie</Chip>
                )}
              </div>
            </div>

            {duplicateCodes.length > 0 && (
              <div className="anim-rise mb-4 rounded-md border border-warn/40 bg-warn-soft px-4 py-3">
                <p className="flex items-center gap-2 text-[13px] font-bold text-warn">
                  <ShieldAlert size={15} /> Anti-doublon : indicateurs déjà saisis pour cette date
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-warn/90">
                  {duplicateCodes.join(', ')} — la contrainte UNIQUE (PdV × indicateur × date) bloque l'insertion.
                  Vous pouvez écraser les valeurs existantes si c'est une correction.
                </p>
                <Button type="button" size="sm" variant="signal" className="mt-2.5" loading={saving} onClick={(e) => submit(e as unknown as FormEvent, true)}>
                  Écraser avec mes valeurs
                </Button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
              {activeKpis.map((kpi) => (
                <div key={kpi.id} className="rounded-md border border-line bg-line-soft/30 p-2.5 transition-colors focus-within:border-signal focus-within:bg-card">
                  <div className="mb-1.5 flex items-center justify-between gap-1">
                    <span className="truncate text-[11px] font-bold text-ink-2" title={kpi.name}>{kpi.name}</span>
                    <span className={cx('shrink-0 rounded px-1 py-px text-[9px] font-bold uppercase', CATEGORY_META[kpi.category].chip)}>{kpi.unit}</span>
                  </div>
                  <Input
                    inputMode="decimal"
                    placeholder="0"
                    value={values[kpi.id] ?? ''}
                    onChange={(e) => setValues((prev) => ({ ...prev, [kpi.id]: e.target.value }))}
                    className={cx('h-9 font-mono tabular text-[13px]', errors[kpi.id] && 'border-bad focus:border-bad focus:ring-bad/20')}
                  />
                  {errors[kpi.id] && <p className="mt-1 text-[10px] font-semibold text-bad">{errors[kpi.id]}</p>}
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center gap-3">
              <Button type="submit" variant="signal" loading={saving}>
                {existingForDate.length > 0 ? 'Mettre à jour la journée' : 'Enregistrer la saisie'}
              </Button>
              <Button type="button" variant="ghost" onClick={() => { setValues({}); setErrors({}); setDuplicateCodes([]); setPrefilled(false); }}>Vider</Button>
              <p className="ml-auto hidden text-[11px] text-ink-3 sm:block">Seuls les champs renseignés sont enregistrés · audit tracé</p>
            </div>
          </form>
        </Card>
      )}

      <Card
        title={<span className="flex items-center gap-2"><History size={16} className="text-ink-3" /> {isManager ? 'Historique de mes saisies' : 'Performances du réseau'}</span>}
        subtitle={isManager ? 'Vos valeurs remontées, jour par jour' : 'Lecture seule — filtrée par votre périmètre (RLS)'}
        actions={
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" onClick={() => exportCSV(exportSlug(['performances']), exportRows())}><Download size={13} /> CSV</Button>
            <Button size="sm" variant="outline" onClick={() => exportExcel(exportSlug(['performances']), exportRows())}><Download size={13} /> Excel</Button>
          </div>
        }
      >
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {!isManager && (
            <Field label="Point de vente">
              <Select value={filterOutlet} onChange={(e) => setFilterOutlet(e.target.value)}>
                <option value="">Tous les PdV visibles</option>
                {scopedOutlets.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </Select>
            </Field>
          )}
          <Field label="Indicateur">
            <Select value={filterKpi} onChange={(e) => setFilterKpi(e.target.value)}>
              <option value="">Tous</option>
              {db.indicators.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </Select>
          </Field>
          <Field label="Du"><Input type="date" value={filterFrom} onChange={(e) => setFilterFrom(e.target.value)} /></Field>
          <Field label="Au"><Input type="date" value={filterTo} onChange={(e) => setFilterTo(e.target.value)} /></Field>
        </div>

        {rows.length === 0 ? (
          <EmptyState icon={<History size={22} />} title="Aucune performance trouvée" hint="Modifiez les filtres ou saisissez une première journée de performance." action={isManager ? <Button size="sm" variant="signal" onClick={() => onNavigate('performances')}>Saisir</Button> : undefined} />
        ) : (
          <>
            <Table head={['Date', ...(isManager ? [] : ['PdV']), 'Indicateur', 'Valeur', 'Saisie par', 'Modifiée le']}>
              {rows.map((p) => {
                const kpi = db.indicators.find((i) => i.id === p.indicator_id);
                return (
                  <Row key={p.id}>
                    <td className="font-mono tabular px-3 py-2 text-[12.5px] font-semibold text-ink">{p.performance_date}</td>
                    {!isManager && <td className="px-3 py-2 text-[13px] text-ink-2">{db.outlets.find((o) => o.id === p.outlet_id)?.name ?? '—'}</td>}
                    <td className="px-3 py-2">
                      <span className="flex items-center gap-2">
                        <span className={cx('rounded px-1.5 py-0.5 text-[10px] font-bold uppercase', kpi ? CATEGORY_META[kpi.category].chip : '')}>{kpi?.code ?? '?'}</span>
                        <span className="text-[13px] font-medium text-ink-2">{kpi?.name ?? 'Indicateur supprimé'}</span>
                      </span>
                    </td>
                    <td className="font-mono tabular px-3 py-2 text-[13px] font-black text-ink">{fmtNum(p.value)} <span className="text-[10px] font-medium text-ink-3">{kpi?.unit ?? ''}</span></td>
                    <td className="px-3 py-2 text-[12.5px] text-ink-3">{db.users.find((u) => u.id === p.entered_by)?.full_name ?? '—'}</td>
                    <td className="px-3 py-2 text-[11.5px] text-ink-3">{new Date(p.updated_at).toLocaleDateString('fr-FR')}</td>
                  </Row>
                );
              })}
            </Table>
            <p className="mt-2 text-[11px] text-ink-3">{rows.length} ligne(s) affichée(s) — limité à 300 pour la lisibilité, export sans limite.</p>
          </>
        )}
      </Card>
    </div>
  );
}
