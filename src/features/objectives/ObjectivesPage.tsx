import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Plus, Target, Trash2 } from 'lucide-react';
import type { Objective, Profile, TargetLevel } from '../../types';
import { PERIOD_META } from '../../constants';
import { api, ApiError, entityLabel } from '../../lib/api';
import { aggregate } from '../../lib/api';
import { fmtNum, fmtPct, periodLabel, rateStatus, todayISO } from '../../lib/format';
import { objectiveSchema } from '../../lib/validators';
import { useDB } from '../../hooks/useData';
import { Button, Card, Chip, cx, EmptyState, Field, Input, Modal, Progress, Select, StatusChip, Table, Row, Textarea, useToast } from '../../components/ui';
import { getDB } from '../../lib/db';

type ObjectiveFormValues = {
  target_level: TargetLevel;
  outlet_id: string;
  partner_id: string;
  region_id: string;
  indicator_id: string;
  period_type: 'annual' | 'quarterly' | 'monthly';
  period_year: number;
  period_value: number | undefined;
  target_value: number;
};

function scopeIdsFor(obj: Objective): string[] {
  const db = getDB();
  if (obj.target_level === 'outlet') return obj.outlet_id ? [obj.outlet_id] : [];
  if (obj.target_level === 'partner') return db.outlets.filter((o) => o.partner_id === obj.partner_id).map((o) => o.id);
  const partnerIds = new Set(db.partners.filter((p) => p.region_id === obj.region_id).map((p) => p.id));
  return db.outlets.filter((o) => partnerIds.has(o.partner_id)).map((o) => o.id);
}

function periodRange(obj: Objective): { from: string; to: string } {
  const y = obj.period_year;
  const today = todayISO();
  if (obj.period_type === 'annual') {
    const from = `${y}-01-01`;
    const to = today.slice(0, 4) === String(y) ? today : `${y}-12-31`;
    return { from, to };
  }
  if (obj.period_type === 'quarterly') {
    const q = obj.period_value ?? 1;
    const startMonth = (q - 1) * 3 + 1;
    const endMonth = q * 3;
    const from = `${y}-${String(startMonth).padStart(2, '0')}-01`;
    const end = new Date(y, endMonth, 0);
    const to = `${y}-${String(endMonth).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
    return { from, to: to > today ? today : to };
  }
  const m = obj.period_value ?? 1;
  const from = `${y}-${String(m).padStart(2, '0')}-01`;
  const end = new Date(y, m, 0);
  const to = `${y}-${String(m).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
  return { from, to: to > today ? today : to };
}

export function ObjectivesPage({ profile }: { profile: Profile }) {
  const db = useDB();
  const toast = useToast();
  const canWrite = profile.role !== 'AGENCY_MANAGER';
  const canDelete = profile.role === 'ORANGE_ADMIN' || profile.role === 'ORANGE_REGIONAL';

  const [levelFilter, setLevelFilter] = useState<'all' | TargetLevel>('all');
  const [typeFilter, setTypeFilter] = useState('');
  const [yearFilter, setYearFilter] = useState(String(new Date().getFullYear()));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Objective | null>(null);
  const [toDelete, setToDelete] = useState<Objective | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const objectives = api.listObjectives(profile);
  const years = [...new Set(objectives.map((o) => o.period_year))].sort((a, b) => b - a);

  const filtered = objectives
    .filter((o) => levelFilter === 'all' || o.target_level === levelFilter)
    .filter((o) => !typeFilter || o.period_type === typeFilter)
    .filter((o) => String(o.period_year) === yearFilter)
    .sort((a, b) => (a.target_level + a.indicator_id).localeCompare(b.target_level + b.indicator_id));

  const outlets = api.listOutlets(profile);
  const partners = api.listPartners(profile);
  const regions = api.listRegions(profile);

  const defaultValues: ObjectiveFormValues = {
    target_level: profile.role === 'PARTNER_ADMIN' ? 'partner' : 'outlet',
    outlet_id: '',
    partner_id: profile.role === 'PARTNER_ADMIN' ? profile.partner_id ?? '' : '',
    region_id: profile.role === 'ORANGE_REGIONAL' ? profile.region_id ?? '' : '',
    indicator_id: '',
    period_type: 'monthly',
    period_year: new Date().getFullYear(),
    period_value: new Date().getMonth() + 1,
    target_value: 0,
  };

  const { register, handleSubmit, watch, reset } = useForm<ObjectiveFormValues>({ defaultValues });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const watchedLevel = watch('target_level');
  const watchedType = watch('period_type');

  const openCreate = () => {
    setEditing(null);
    reset(defaultValues);
    setApiError(null);
    setModalOpen(true);
  };

  const openEdit = (obj: Objective) => {
    setEditing(obj);
    reset({
      target_level: obj.target_level,
      outlet_id: obj.outlet_id ?? '',
      partner_id: obj.partner_id ?? '',
      region_id: obj.region_id ?? '',
      indicator_id: obj.indicator_id,
      period_type: obj.period_type,
      period_year: obj.period_year,
      period_value: obj.period_value ?? undefined,
      target_value: obj.target_value,
    });
    setApiError(null);
    setModalOpen(true);
  };

  const onSubmit = (v: ObjectiveFormValues) => {
    const parsed = objectiveSchema.safeParse({
      target_level: v.target_level, outlet_id: v.outlet_id, partner_id: v.partner_id, region_id: v.region_id,
      indicator_id: v.indicator_id, period_type: v.period_type, period_year: v.period_year,
      period_value: v.period_value, target_value: v.target_value,
    });
    if (!parsed.success) {
      const fe: Record<string, string> = {};
      parsed.error.issues.forEach((iss) => { fe[String(iss.path[0] ?? 'form')] = iss.message; });
      setFieldErrors(fe);
      return;
    }
    setFieldErrors({});
    setSaving(true);
    window.setTimeout(() => {
      try {
        api.saveObjective(profile, {
          id: editing?.id ?? `obj-${Date.now()}`,
          target_level: v.target_level,
          outlet_id: v.target_level === 'outlet' ? v.outlet_id : null,
          partner_id: v.target_level === 'partner' ? v.partner_id : null,
          region_id: v.target_level === 'region' ? v.region_id : null,
          indicator_id: v.indicator_id,
          period_type: v.period_type,
          period_year: Number(v.period_year),
          period_value: v.period_type === 'annual' ? null : Number(v.period_value),
          target_value: Number(v.target_value),
          parent_objective_id: editing?.parent_objective_id ?? null,
          status: editing?.status ?? 'active',
        });
        toast.push({ title: editing ? 'Objectif mis à jour' : 'Objectif créé', message: `${periodLabel(v.period_type, Number(v.period_year), v.period_type === 'annual' ? null : Number(v.period_value))} · objectif ${fmtNum(Number(v.target_value))}.`, variant: 'success' });
        setModalOpen(false);
      } catch (err) {
        setApiError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
      } finally {
        setSaving(false);
      }
    }, 300);
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    try {
      api.deleteObjective(profile, toDelete.id);
      toast.push({ title: 'Objectif supprimé', variant: 'success' });
      setToDelete(null);
    } catch (err) {
      toast.push({ title: 'Suppression impossible', message: err instanceof Error ? err.message : '', variant: 'error' });
    }
  };

  const levelChip: Record<TargetLevel, string> = {
    outlet: 'bg-ok-soft text-ok',
    partner: 'bg-signal-soft text-signal-deep',
    region: 'bg-navy-2 text-paper',
  };
  const levelName: Record<TargetLevel, string> = { outlet: 'PdV', partner: 'Partenaire', region: 'Région' };

  return (
    <div className="space-y-5">
      <Card
        title={<span className="flex items-center gap-2"><Target size={16} className="text-signal" /> Objectifs par indicateur</span>}
        subtitle={canWrite ? 'Déclinaison région → partenaire → PdV · période annuelle, trimestrielle ou mensuelle' : 'Lecture seule — les objectifs de votre PdV sont fixés par Orange et votre partenaire.'}
        actions={canWrite ? <Button size="sm" variant="signal" onClick={openCreate}><Plus size={14} /> Définir un objectif</Button> : undefined}
      >
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-md border border-line bg-line-soft/60 p-0.5">
            {(['all', 'outlet', 'partner', 'region'] as const).map((lv) => (
              <button key={lv} onClick={() => setLevelFilter(lv)} className={cx('rounded px-3 py-1.5 text-[12.5px] font-semibold transition-all', levelFilter === lv ? 'bg-card text-ink shadow-sm' : 'text-ink-3 hover:text-ink')}>
                {lv === 'all' ? 'Tous niveaux' : levelName[lv]}
              </button>
            ))}
          </div>
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="h-9 w-40 text-[12.5px]">
            <option value="">Toutes périodes</option>
            <option value="monthly">Mensuel</option>
            <option value="quarterly">Trimestriel</option>
            <option value="annual">Annuel</option>
          </Select>
          <Select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className="h-9 w-28 text-[12.5px]">
            {years.map((y) => <option key={y} value={String(y)}>{y}</option>)}
          </Select>
          <span className="ml-auto text-[12px] font-semibold text-ink-3">{filtered.length} objectif(s)</span>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={<Target size={22} />} title="Aucun objectif sur ces filtres" hint={canWrite ? 'Créez un premier objectif pour piloter la performance.' : 'Votre responsable n’a pas encore publié d’objectifs pour cette période.'} />
        ) : (
          <Table head={['Cible', 'Niveau', 'Indicateur', 'Période', 'Objectif', 'Réalisé', 'Taux', 'Progression', ...(canWrite ? [''] : [])]}>
            {filtered.map((obj) => {
              const kpi = db.indicators.find((i) => i.id === obj.indicator_id);
              const { from, to } = periodRange(obj);
              const realized = aggregate(db, scopeIdsFor(obj), obj.indicator_id, from, to);
              const rate = obj.target_value > 0 ? (realized / obj.target_value) * 100 : null;
              return (
                <Row key={obj.id}>
                  <td className="px-3 py-2.5 text-[13px] font-bold text-ink">{entityLabel(db, obj)}</td>
                  <td className="px-3 py-2.5"><Chip className={levelChip[obj.target_level]}>{levelName[obj.target_level]}</Chip></td>
                  <td className="px-3 py-2.5 text-[13px] text-ink-2">{kpi?.name ?? '?'} <span className="text-[10px] text-ink-3">({kpi?.code})</span></td>
                  <td className="px-3 py-2.5 text-[12.5px] font-medium text-ink-2">{periodLabel(obj.period_type, obj.period_year, obj.period_value)}</td>
                  <td className="font-mono tabular px-3 py-2.5 text-[13px] font-black text-ink">{fmtNum(obj.target_value)} <span className="text-[10px] font-medium text-ink-3">{kpi?.unit ?? ''}</span></td>
                  <td className="font-mono tabular px-3 py-2.5 text-[13px] font-semibold text-ink-2">{fmtNum(Math.round(realized * 100) / 100)}</td>
                  <td className="px-3 py-2.5"><StatusChip status={rateStatus(rate)} label={fmtPct(rate === null ? null : Math.round(rate * 10) / 10)} /></td>
                  <td className="px-3 py-2.5"><Progress rate={rate} className="min-w-20" /></td>
                  {canWrite && (
                    <td className="px-3 py-2.5">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => openEdit(obj)}>Modifier</Button>
                        {canDelete && (
                          <button onClick={() => setToDelete(obj)} className="rounded p-1.5 text-ink-3 transition-colors hover:bg-bad-soft hover:text-bad" aria-label="Supprimer">
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </Row>
              );
            })}
          </Table>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Modifier l’objectif' : 'Définir un objectif'}
        subtitle="La valeur cible s’applique à la période choisie ; l’écart et le taux sont recalculés en continu."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Annuler</Button>
            <Button variant="signal" loading={saving} onClick={handleSubmit(onSubmit)}>{editing ? 'Enregistrer' : 'Créer l’objectif'}</Button>
          </>
        }
      >
        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
          {apiError && <div className="anim-rise rounded-md border border-bad/30 bg-bad-soft px-3 py-2.5 text-[13px] font-semibold text-bad">{apiError}</div>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Niveau de cible" required>
              <Select {...register('target_level')} disabled={profile.role === 'PARTNER_ADMIN'}>
                {profile.role !== 'PARTNER_ADMIN' && <option value="region">Région</option>}
                <option value="partner">Partenaire</option>
                <option value="outlet">Point de vente</option>
              </Select>
            </Field>
            <Field label="Indicateur (KPI)" required error={fieldErrors.indicator_id}>
              <Select {...register('indicator_id')}>
                <option value="">Choisir…</option>
                {db.indicators.filter((i) => i.is_active).map((i) => <option key={i.id} value={i.id}>{i.name} ({i.code})</option>)}
              </Select>
            </Field>
          </div>

          {watchedLevel === 'outlet' && (
            <Field label="Point de vente" required error={fieldErrors.outlet_id}>
              <Select {...register('outlet_id')}>
                <option value="">Choisir…</option>
                {outlets.map((o) => <option key={o.id} value={o.id}>{o.name} — {o.code}</option>)}
              </Select>
            </Field>
          )}
          {watchedLevel === 'partner' && (
            <Field label="Partenaire" required error={fieldErrors.partner_id}>
              <Select {...register('partner_id')} disabled={profile.role === 'PARTNER_ADMIN'}>
                <option value="">Choisir…</option>
                {partners.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.code}</option>)}
              </Select>
            </Field>
          )}
          {watchedLevel === 'region' && (
            <Field label="Région" required error={fieldErrors.region_id}>
              <Select {...register('region_id')} disabled={profile.role === 'ORANGE_REGIONAL'}>
                <option value="">Choisir…</option>
                {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
            </Field>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Type de période" required>
              <Select {...register('period_type')}>
                <option value="monthly">Mensuel</option>
                <option value="quarterly">Trimestriel</option>
                <option value="annual">Annuel</option>
              </Select>
            </Field>
            <Field label="Année" required error={fieldErrors.period_year}>
              <Input type="number" {...register('period_year')} />
            </Field>
            {watchedType !== 'annual' && (
              <Field label={watchedType === 'monthly' ? 'Mois' : 'Trimestre'} required error={fieldErrors.period_value}>
                <Select {...register('period_value')}>
                  {watchedType === 'monthly'
                    ? ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'].map((m, i) => <option key={m} value={i + 1}>{m}</option>)
                    : [1, 2, 3, 4].map((q) => <option key={q} value={q}>T{q}</option>)}
                </Select>
              </Field>
            )}
          </div>

          <Field label="Valeur cible" required error={fieldErrors.target_value} hint="Écart = réalisé − objectif · Taux = réalisé / objectif × 100">
            <Input type="number" step="0.01" min="0" {...register('target_value')} className="font-mono tabular" />
          </Field>
          <button type="submit" className="hidden" />
        </form>
      </Modal>

      <Modal
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        title="Supprimer cet objectif ?"
        subtitle={toDelete ? `${entityLabel(db, toDelete)} · ${periodLabel(toDelete.period_type, toDelete.period_year, toDelete.period_value)}` : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={() => setToDelete(null)}>Annuler</Button>
            <Button variant="danger" onClick={confirmDelete}><Trash2 size={14} /> Supprimer définitivement</Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-2">
          L’objectif sera retiré du pilotage et des dashboards. Les performances saisies ne sont pas affectées. Cette action est tracée dans le journal d’audit.
        </p>
      </Modal>
    </div>
  );
}
