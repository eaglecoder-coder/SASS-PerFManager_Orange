import { useMemo, useState } from 'react';
import { Calculator, Download, Layers, Map, Pencil, Plus, Trash2 } from 'lucide-react';
import type { CommissionScale, Indicator, Profile, Region } from '../../types';
import { CATEGORY_META } from '../../constants';
import { api, ApiError, computeCommissions, visibleOutletIds } from '../../lib/api';
import { fmtFCFA, fmtNum, startOfMonthISO, todayISO } from '../../lib/format';
import { commissionScaleSchema, indicatorSchema, regionSchema } from '../../lib/validators';
import { useDB } from '../../hooks/useData';
import { Button, Card, Chip, EmptyState, Field, Input, Modal, Select, Table, Row, Textarea, Toggle, useToast } from '../../components/ui';
import { exportCSV, exportSlug } from '../../lib/export';

function mapZodError(err: unknown): Record<string, string> {
  const fe: Record<string, string> = {};
  const issues = (err as { issues?: { path?: unknown[]; message?: string }[] }).issues ?? [];
  issues.forEach((iss) => { fe[String(iss.path?.[0] ?? 'form')] = iss.message ?? 'Erreur de validation'; });
  return fe;
}

/* ================================ RÉGIONS ================================ */
export function RegionsPage({ profile }: { profile: Profile }) {
  const db = useDB();
  const toast = useToast();
  const regions = api.listRegions(profile);
  const canWrite = profile.role === 'ORANGE_ADMIN';

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Region | null>(null);
  const [toDelete, setToDelete] = useState<Region | null>(null);
  const [fe, setFe] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ code: '', name: '', is_active: true });

  const save = () => {
    const parsed = regionSchema.safeParse(form);
    if (!parsed.success) { setFe(mapZodError(parsed.error)); return; }
    try {
      api.saveRegion(profile, { id: editing?.id ?? `reg-${Date.now()}`, ...parsed.data });
      toast.push({ title: editing ? 'Région mise à jour' : 'Région créée', message: parsed.data.name, variant: 'success' });
      setModal(false);
    } catch (err) { setFe({ form: err instanceof ApiError ? err.message : 'Erreur inattendue.' }); }
  };

  return (
    <Card
      title={<span className="flex items-center gap-2"><Map size={16} className="text-signal" /> Régions commerciales</span>}
      subtitle="Périmètre des responsables régionaux Orange"
      actions={canWrite ? <Button size="sm" variant="signal" onClick={() => { setEditing(null); setForm({ code: '', name: '', is_active: true }); setFe({}); setModal(true); }}><Plus size={14} /> Nouvelle région</Button> : undefined}
    >
      {fe.form && <div className="anim-rise mb-3 rounded-md border border-bad/30 bg-bad-soft px-3 py-2.5 text-[13px] font-semibold text-bad">{fe.form}</div>}
      <Table head={['Code', 'Région', 'Partenaires', 'PdV', 'Statut', ...(canWrite ? [''] : [])]}>
        {regions.map((r) => {
          const partnerIds = db.partners.filter((p) => p.region_id === r.id).map((p) => p.id);
          const outletCount = db.outlets.filter((o) => partnerIds.includes(o.partner_id)).length;
          return (
            <Row key={r.id}>
              <td className="font-mono px-3 py-2.5 text-[12.5px] font-bold text-signal-deep">{r.code}</td>
              <td className="px-3 py-2.5 text-[13px] font-bold text-ink">{r.name}</td>
              <td className="font-mono tabular px-3 py-2.5 text-[13px] font-black text-ink">{partnerIds.length}</td>
              <td className="font-mono tabular px-3 py-2.5 text-[13px] font-black text-ink">{outletCount}</td>
              <td className="px-3 py-2.5">{r.is_active ? <Chip className="bg-ok-soft text-ok">Active</Chip> : <Chip className="bg-line-soft text-ink-3">Inactive</Chip>}</td>
              {canWrite && (
                <td className="px-3 py-2.5">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => { setEditing(r); setForm({ code: r.code, name: r.name, is_active: r.is_active }); setFe({}); setModal(true); }} className="rounded p-1.5 text-ink-3 transition-colors hover:bg-line-soft hover:text-ink" aria-label="Modifier"><Pencil size={14} /></button>
                    <button onClick={() => setToDelete(r)} className="rounded p-1.5 text-ink-3 transition-colors hover:bg-bad-soft hover:text-bad" aria-label="Supprimer"><Trash2 size={14} /></button>
                  </div>
                </td>
              )}
            </Row>
          );
        })}
      </Table>

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Modifier la région' : 'Nouvelle région'}
        footer={<><Button variant="ghost" onClick={() => setModal(false)}>Annuler</Button><Button variant="signal" onClick={save}>{editing ? 'Enregistrer' : 'Créer'}</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code" required error={fe.code}><Input value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))} placeholder="ABJ" /></Field>
          <Field label="Nom" required error={fe.name}><Input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} /></Field>
        </div>
        <div className="mt-4"><Toggle checked={form.is_active} onChange={(v) => setForm((p) => ({ ...p, is_active: v }))} label="Région active" /></div>
      </Modal>

      <Modal open={toDelete !== null} onClose={() => setToDelete(null)} title="Supprimer cette région ?"
        footer={<><Button variant="ghost" onClick={() => setToDelete(null)}>Annuler</Button><Button variant="danger" onClick={() => {
          if (!toDelete) return;
          try { api.deleteRegion(profile, toDelete.id); toast.push({ title: 'Région supprimée', variant: 'success' }); setToDelete(null); }
          catch (err) { toast.push({ title: 'Suppression impossible', message: err instanceof Error ? err.message : '', variant: 'error' }); setToDelete(null); }
        }}><Trash2 size={14} /> Supprimer</Button></>}>
        <p className="text-sm text-ink-2">Bloqué si des partenaires sont rattachés à la région.</p>
      </Modal>
    </Card>
  );
}

/* ================================ INDICATEURS ================================ */
export function IndicatorsPage({ profile }: { profile: Profile }) {
  const db = useDB();
  const toast = useToast();
  const canWrite = profile.role === 'ORANGE_ADMIN';
  const indicators = api.listIndicators();

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Indicator | null>(null);
  const [fe, setFe] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ code: '', name: '', category: 'orange_money' as Indicator['category'], unit: 'unités', description: '', display_order: 0, is_active: true });

  const save = () => {
    const parsed = indicatorSchema.safeParse(form);
    if (!parsed.success) { setFe(mapZodError(parsed.error)); return; }
    try {
      api.saveIndicator(profile, { id: editing?.id ?? `kpi-${Date.now()}`, ...parsed.data, description: parsed.data.description || null });
      toast.push({ title: editing ? 'Indicateur mis à jour' : 'Indicateur créé', message: parsed.data.name, variant: 'success' });
      setModal(false);
    } catch (err) { setFe({ form: err instanceof ApiError ? err.message : 'Erreur inattendue.' }); }
  };

  const categories = [...new Set(indicators.map((i) => i.category))];

  return (
    <Card
      title={<span className="flex items-center gap-2"><Layers size={16} className="text-signal" /> Référentiel des indicateurs</span>}
      subtitle="10 KPI suivis quotidiennement · catégories Orange Money, Connectivité, Vente, Digital"
      actions={
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" onClick={() => exportCSV(exportSlug(['indicateurs']), indicators.map((i) => ({ Code: i.code, Nom: i.name, Catégorie: i.category, Unité: i.unit, Ordre: i.display_order, Actif: i.is_active ? 'Oui' : 'Non' })))}><Download size={13} /> CSV</Button>
          {canWrite && <Button size="sm" variant="signal" onClick={() => { setEditing(null); setForm({ code: '', name: '', category: 'orange_money', unit: 'unités', description: '', display_order: indicators.length + 1, is_active: true }); setFe({}); setModal(true); }}><Plus size={14} /> Nouvel indicateur</Button>}
        </div>
      }
    >
      {fe.form && <div className="anim-rise mb-3 rounded-md border border-bad/30 bg-bad-soft px-3 py-2.5 text-[13px] font-semibold text-bad">{fe.form}</div>}
      {categories.map((cat) => (
        <div key={cat} className="mb-5 last:mb-0">
          <p className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-3">
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: CATEGORY_META[cat].hex }} />
            {CATEGORY_META[cat].label}
          </p>
          <Table head={['Code', 'Indicateur', 'Unité', 'Ordre', 'Statut', ...(canWrite ? [''] : [])]}>
            {indicators.filter((i) => i.category === cat).map((i) => (
              <Row key={i.id}>
                <td className="font-mono px-3 py-2.5 text-[12.5px] font-bold text-signal-deep">{i.code}</td>
                <td className="px-3 py-2.5">
                  <p className="text-[13px] font-bold text-ink">{i.name}</p>
                  <p className="text-[11px] text-ink-3">{i.description ?? '—'}</p>
                </td>
                <td className="px-3 py-2.5"><Chip className={CATEGORY_META[i.category].chip}>{i.unit}</Chip></td>
                <td className="font-mono tabular px-3 py-2.5 text-[12.5px] text-ink-2">{i.display_order}</td>
                <td className="px-3 py-2.5">{i.is_active ? <Chip className="bg-ok-soft text-ok">Actif</Chip> : <Chip className="bg-line-soft text-ink-3">Inactif</Chip>}</td>
                {canWrite && (
                  <td className="px-3 py-2.5">
                    <div className="flex justify-end">
                      <button onClick={() => { setEditing(i); setForm({ code: i.code, name: i.name, category: i.category, unit: i.unit, description: i.description ?? '', display_order: i.display_order, is_active: i.is_active }); setFe({}); setModal(true); }} className="rounded p-1.5 text-ink-3 transition-colors hover:bg-line-soft hover:text-ink" aria-label="Modifier"><Pencil size={14} /></button>
                    </div>
                  </td>
                )}
              </Row>
            ))}
          </Table>
        </div>
      ))}

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Modifier l’indicateur' : 'Nouvel indicateur'} subtitle="Le code alimente les saisies, barèmes et exports."
        footer={<><Button variant="ghost" onClick={() => setModal(false)}>Annuler</Button><Button variant="signal" onClick={save}>{editing ? 'Enregistrer' : 'Créer'}</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code" required error={fe.code}><Input value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))} placeholder="OM_CASHIN" /></Field>
          <Field label="Nom" required error={fe.name}><Input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} /></Field>
          <Field label="Catégorie" required>
            <Select value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value as Indicator['category'] }))}>
              {(Object.keys(CATEGORY_META) as Indicator['category'][]).map((c) => <option key={c} value={c}>{CATEGORY_META[c].label}</option>)}
            </Select>
          </Field>
          <Field label="Unité" required error={fe.unit}><Input value={form.unit} onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))} placeholder="unités / M FCFA / FCFA" /></Field>
          <Field label="Ordre d’affichage" error={fe.display_order}><Input type="number" value={form.display_order} onChange={(e) => setForm((p) => ({ ...p, display_order: Number(e.target.value) }))} /></Field>
        </div>
        <Field label="Description" className="mt-4"><Textarea value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} /></Field>
        <div className="mt-4"><Toggle checked={form.is_active} onChange={(v) => setForm((p) => ({ ...p, is_active: v }))} label="Indicateur actif (visible en saisie)" /></div>
      </Modal>
    </Card>
  );
}

/* ================================ BARÈMES ================================ */
export function ScalesPage({ profile }: { profile: Profile }) {
  const db = useDB();
  const toast = useToast();
  const canWrite = profile.role === 'ORANGE_ADMIN';
  const scales = useMemo(() => {
    try { return api.listCommissionScales(profile); } catch { return []; }
  }, [db, profile]);

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<CommissionScale | null>(null);
  const [fe, setFe] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ indicator_id: '', min_threshold: 0, max_threshold: '' as number | '', commission_rate: 0, is_active: true });

  const save = () => {
    const parsed = commissionScaleSchema.safeParse(form);
    if (!parsed.success) { setFe(mapZodError(parsed.error)); return; }
    try {
      api.saveCommissionScale(profile, {
        id: editing?.id ?? `scl-${Date.now()}`,
        indicator_id: parsed.data.indicator_id,
        min_threshold: Number(parsed.data.min_threshold),
        max_threshold: parsed.data.max_threshold === '' || parsed.data.max_threshold === undefined ? null : Number(parsed.data.max_threshold),
        commission_rate: Number(parsed.data.commission_rate),
        is_active: parsed.data.is_active,
      });
      toast.push({ title: editing ? 'Palier mis à jour' : 'Palier créé', variant: 'success' });
      setModal(false);
    } catch (err) { setFe({ form: err instanceof ApiError ? err.message : 'Erreur inattendue.' }); }
  };

  /* Simulateur de commissions */
  const outletIds = visibleOutletIds(profile, db);
  const [simScope, setSimScope] = useState('all');
  const [simPeriod, setSimPeriod] = useState<'month' | 'last30'>('month');
  const simResult = useMemo(() => {
    const today = todayISO();
    const from = simPeriod === 'month' ? startOfMonthISO(today) : (() => { const d = new Date(); d.setDate(d.getDate() - 29); return d.toISOString().slice(0, 10); })();
    const ids = simScope === 'all' ? outletIds : [simScope];
    return computeCommissions(db, ids, from, today);
  }, [db, simScope, simPeriod, outletIds]);

  const grouped = db.indicators
    .map((i) => ({ indicator: i, tiers: scales.filter((s) => s.indicator_id === i.id).sort((a, b) => a.min_threshold - b.min_threshold) }))
    .filter((g) => g.tiers.length > 0);

  return (
    <div className="space-y-5">
      <Card
        title={<span className="flex items-center gap-2"><Calculator size={16} className="text-signal" /> Barèmes de commission</span>}
        subtitle="FCFA par unité, par palier cumulatif · le moteur applique les tranches progressivement"
        actions={canWrite ? <Button size="sm" variant="signal" onClick={() => { setEditing(null); setForm({ indicator_id: db.indicators[0]?.id ?? '', min_threshold: 0, max_threshold: '', commission_rate: 0, is_active: true }); setFe({}); setModal(true); }}><Plus size={14} /> Nouveau palier</Button> : undefined}
      >
        {fe.form && <div className="anim-rise mb-3 rounded-md border border-bad/30 bg-bad-soft px-3 py-2.5 text-[13px] font-semibold text-bad">{fe.form}</div>}
        {grouped.length === 0 ? (
          <EmptyState icon={<Calculator size={22} />} title="Aucun barème" hint="Définissez des paliers pour générer les commissions estimées." />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {grouped.map(({ indicator, tiers }) => (
              <div key={indicator.id} className="rounded-md border border-line bg-line-soft/30 p-3.5 transition-colors hover:border-signal/50">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <p className="text-[13px] font-bold text-ink">{indicator.name}</p>
                  <Chip className={CATEGORY_META[indicator.category].chip}>{indicator.code}</Chip>
                </div>
                <ul className="space-y-1">
                  {tiers.map((t) => (
                    <li key={t.id} className="group flex items-center justify-between rounded bg-card px-2.5 py-1.5 text-[12px]">
                      <span className="font-mono tabular text-ink-2">
                        [{fmtNum(t.min_threshold)} ; {t.max_threshold === null ? '∞' : fmtNum(t.max_threshold)}[
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="font-mono tabular font-black text-signal-deep">{fmtNum(t.commission_rate)} F/u</span>
                        {canWrite && (
                          <>
                            <button onClick={() => { setEditing(t); setForm({ indicator_id: t.indicator_id, min_threshold: t.min_threshold, max_threshold: t.max_threshold ?? '', commission_rate: t.commission_rate, is_active: t.is_active }); setFe({}); setModal(true); }} className="rounded p-1 text-ink-3 opacity-0 transition-all hover:bg-line-soft hover:text-ink group-hover:opacity-100" aria-label="Modifier"><Pencil size={12} /></button>
                            <button onClick={() => { try { api.deleteCommissionScale(profile, t.id); toast.push({ title: 'Palier supprimé', variant: 'success' }); } catch (err) { toast.push({ title: 'Erreur', message: err instanceof Error ? err.message : '', variant: 'error' }); } }} className="rounded p-1 text-ink-3 opacity-0 transition-all hover:bg-bad-soft hover:text-bad group-hover:opacity-100" aria-label="Supprimer"><Trash2 size={12} /></button>
                          </>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Simulation du moteur de commissions" subtitle="Estimation calculée en direct depuis les performances saisies et les paliers actifs">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <Field label="Périmètre" className="w-60">
            <Select value={simScope} onChange={(e) => setSimScope(e.target.value)}>
              <option value="all">{profile.role === 'AGENCY_MANAGER' ? 'Mon PdV' : 'Tous les PdV visibles'}</option>
              {db.outlets.filter((o) => outletIds.includes(o.id)).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </Select>
          </Field>
          <Field label="Période" className="w-52">
            <Select value={simPeriod} onChange={(e) => setSimPeriod(e.target.value as 'month' | 'last30')}>
              <option value="month">Mois en cours</option>
              <option value="last30">30 derniers jours</option>
            </Select>
          </Field>
          <div className="ml-auto rounded-md border border-signal/40 bg-signal-soft px-4 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-signal-deep">Commission estimée</p>
            <p className="font-display tabular text-xl font-black text-signal-deep">{fmtFCFA(simResult.total)}</p>
          </div>
        </div>
        {simResult.lines.length === 0 ? (
          <EmptyState icon={<Calculator size={22} />} title="Aucune commission sur la période" hint="Aucune performance éligible aux barèmes sur ce périmètre/période." />
        ) : (
          <Table head={['Indicateur', 'Unités réalisées', 'Commission estimée']}>
            {simResult.lines.map((l) => (
              <Row key={l.indicator_id}>
                <td className="px-3 py-2.5 text-[13px] font-semibold text-ink">{l.name} <span className="text-[10px] text-ink-3">({l.code})</span></td>
                <td className="font-mono tabular px-3 py-2.5 text-[13px] font-bold text-ink-2">{fmtNum(Math.round(l.units * 100) / 100)} {l.unit}</td>
                <td className="font-mono tabular px-3 py-2.5 text-[13px] font-black text-signal-deep">{fmtFCFA(l.commission)}</td>
              </Row>
            ))}
          </Table>
        )}
      </Card>

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Modifier le palier' : 'Nouveau palier de commission'} subtitle="max vide = palier final (ouvert vers l’infini)"
        footer={<><Button variant="ghost" onClick={() => setModal(false)}>Annuler</Button><Button variant="signal" onClick={save}>{editing ? 'Enregistrer' : 'Créer'}</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Indicateur" required error={fe.indicator_id} className="sm:col-span-2">
            <Select value={form.indicator_id} onChange={(e) => setForm((p) => ({ ...p, indicator_id: e.target.value }))}>
              {db.indicators.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.code})</option>)}
            </Select>
          </Field>
          <Field label="Seuil bas (unités)" required error={fe.min_threshold}><Input type="number" min={0} value={form.min_threshold} onChange={(e) => setForm((p) => ({ ...p, min_threshold: Number(e.target.value) }))} /></Field>
          <Field label="Seuil haut (vide = ∞)" error={fe.max_threshold}><Input type="number" min={0} value={form.max_threshold} onChange={(e) => setForm((p) => ({ ...p, max_threshold: e.target.value === '' ? '' : Number(e.target.value) }))} placeholder="∞" /></Field>
          <Field label="Taux (FCFA / unité)" required error={fe.commission_rate}><Input type="number" min={0} value={form.commission_rate} onChange={(e) => setForm((p) => ({ ...p, commission_rate: Number(e.target.value) }))} /></Field>
        </div>
        <div className="mt-4"><Toggle checked={form.is_active} onChange={(v) => setForm((p) => ({ ...p, is_active: v }))} label="Palier actif" /></div>
      </Modal>
    </div>
  );
}
