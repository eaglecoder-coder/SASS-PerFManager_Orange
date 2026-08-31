import { useState } from 'react';
import { ClipboardList, Plus, Trash2 } from 'lucide-react';
import type { ActionPlan, PlanStatus, Profile } from '../../types';
import { PLAN_STATUS_META, PRIORITY_META } from '../../constants';
import { api, ApiError } from '../../lib/api';
import { actionPlanSchema } from '../../lib/validators';
import { fmtDateFull } from '../../lib/format';
import { useDB } from '../../hooks/useData';
import { Button, Card, Chip, cx, EmptyState, Field, Input, Modal, Select, Textarea, useToast } from '../../components/ui';

function mapZodError(err: unknown): Record<string, string> {
  const fe: Record<string, string> = {};
  const issues = (err as { issues?: { path?: unknown[]; message?: string }[] }).issues ?? [];
  issues.forEach((iss) => { fe[String(iss.path?.[0] ?? 'form')] = iss.message ?? 'Erreur de validation'; });
  return fe;
}

const NEXT_STATUS: Partial<Record<PlanStatus, { to: PlanStatus; label: string }[]>> = {
  todo: [{ to: 'in_progress', label: 'Démarrer' }, { to: 'cancelled', label: 'Annuler' }],
  in_progress: [{ to: 'done', label: 'Marquer terminé' }, { to: 'cancelled', label: 'Annuler' }],
  done: [],
  cancelled: [{ to: 'todo', label: 'Réouvrir' }],
};

export function ActionPlansPage({ profile }: { profile: Profile }) {
  const db = useDB();
  const toast = useToast();
  const canCreate = profile.role !== 'AGENCY_MANAGER';
  const plans = api.listActionPlans(profile).sort(
    (a, b) => PRIORITY_META[a.priority].rank - PRIORITY_META[b.priority].rank || b.updated_at.localeCompare(a.updated_at),
  );
  const outlets = api.listOutlets(profile);

  const [statusFilter, setStatusFilter] = useState<'all' | PlanStatus>('all');
  const [outletFilter, setOutletFilter] = useState('');
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<ActionPlan | null>(null);
  const [saving, setSaving] = useState(false);
  const [fe, setFe] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    outlet_id: '', title: '', problem: '', objective: '', action: '', responsible: '',
    start_date: '', end_date: '', priority: 'medium' as ActionPlan['priority'], status: 'todo' as PlanStatus, comments: '',
  });

  const filtered = plans
    .filter((p) => statusFilter === 'all' || p.status === statusFilter)
    .filter((p) => !outletFilter || p.outlet_id === outletFilter);

  const openCreate = () => {
    setEditing(null);
    setForm({ outlet_id: profile.role === 'AGENCY_MANAGER' ? profile.outlet_id ?? '' : outlets[0]?.id ?? '', title: '', problem: '', objective: '', action: '', responsible: '', start_date: '', end_date: '', priority: 'medium', status: 'todo', comments: '' });
    setFe({});
    setModal(true);
  };
  const openEdit = (p: ActionPlan) => {
    setEditing(p);
    setForm({ outlet_id: p.outlet_id, title: p.title, problem: p.problem ?? '', objective: p.objective ?? '', action: p.action ?? '', responsible: p.responsible ?? '', start_date: p.start_date ?? '', end_date: p.end_date ?? '', priority: p.priority, status: p.status, comments: p.comments ?? '' });
    setFe({});
    setModal(true);
  };

  const save = () => {
    const parsed = actionPlanSchema.safeParse(form);
    if (!parsed.success) { setFe(mapZodError(parsed.error)); return; }
    setSaving(true);
    window.setTimeout(() => {
      try {
        api.saveActionPlan(profile, {
          id: editing?.id ?? `pln-${Date.now()}`,
          ...parsed.data,
          problem: parsed.data.problem || null, objective: parsed.data.objective || null,
          action: parsed.data.action || null, responsible: parsed.data.responsible || null,
          start_date: parsed.data.start_date || null, end_date: parsed.data.end_date || null,
          comments: parsed.data.comments || null,
        });
        toast.push({ title: editing ? 'Plan mis à jour' : 'Plan d’action créé', message: parsed.data.title, variant: 'success' });
        setModal(false);
      } catch (err) { setFe({ form: err instanceof ApiError ? err.message : 'Erreur inattendue.' }); }
      finally { setSaving(false); }
    }, 300);
  };

  const advance = (plan: ActionPlan, to: PlanStatus) => {
    try {
      api.updateActionPlanStatus(profile, plan.id, to);
      toast.push({ title: `Statut : ${PLAN_STATUS_META[to].label}`, message: plan.title, variant: 'success' });
    } catch (err) {
      toast.push({ title: 'Action impossible', message: err instanceof Error ? err.message : '', variant: 'error' });
    }
  };

  const counts = (['todo', 'in_progress', 'done', 'cancelled'] as PlanStatus[]).map((s) => ({ s, n: plans.filter((p) => p.status === s).length }));

  return (
    <Card
      title={<span className="flex items-center gap-2"><ClipboardList size={16} className="text-signal" /> Plans d’action correctifs</span>}
      subtitle={profile.role === 'AGENCY_MANAGER' ? 'Les plans de votre PdV — vous pouvez faire avancer les statuts' : 'Correctifs liés aux écarts de performance, par PdV'}
      actions={canCreate ? <Button size="sm" variant="signal" onClick={openCreate}><Plus size={14} /> Nouveau plan</Button> : undefined}
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-md border border-line bg-line-soft/60 p-0.5">
          {(['all', 'todo', 'in_progress', 'done', 'cancelled'] as const).map((s) => (
            <button key={s} onClick={() => setStatusFilter(s)} className={cx('rounded px-3 py-1.5 text-[12.5px] font-semibold transition-all', statusFilter === s ? 'bg-card text-ink shadow-sm' : 'text-ink-3 hover:text-ink')}>
              {s === 'all' ? `Tous (${plans.length})` : `${PLAN_STATUS_META[s].label} (${counts.find((c) => c.s === s)?.n ?? 0})`}
            </button>
          ))}
        </div>
        {profile.role !== 'AGENCY_MANAGER' && (
          <Select value={outletFilter} onChange={(e) => setOutletFilter(e.target.value)} className="h-9 w-56 text-[12.5px]">
            <option value="">Tous les PdV</option>
            {outlets.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </Select>
        )}
      </div>

      {fe.form && <div className="anim-rise mb-3 rounded-md border border-bad/30 bg-bad-soft px-3 py-2.5 text-[13px] font-semibold text-bad">{fe.form}</div>}

      {filtered.length === 0 ? (
        <EmptyState icon={<ClipboardList size={22} />} title="Aucun plan sur ces filtres" hint="Créez un plan d’action pour corriger un écart de performance (PdV sous objectif, tendance en baisse…)." />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {filtered.map((p, idx) => {
            const outlet = db.outlets.find((o) => o.id === p.outlet_id);
            const meta = PLAN_STATUS_META[p.status];
            const prio = PRIORITY_META[p.priority];
            return (
              <li key={p.id} className={cx('anim-rise rounded-lg border bg-card p-4 shadow-card transition-all duration-200 hover:-translate-y-0.5', p.priority === 'critical' ? 'border-bad/40' : 'border-line')} style={{ animationDelay: `${idx * 40}ms` }}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-bold text-ink">{p.title}</p>
                    <p className="mt-0.5 text-[11.5px] text-ink-3">{outlet?.name ?? '—'} · {outlet?.code}</p>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <Chip className={prio.chip}>{prio.label}</Chip>
                    <Chip className={meta.chip}>{meta.label}</Chip>
                  </div>
                </div>
                <dl className="mt-3 space-y-1.5 text-[12.5px]">
                  {p.problem && <div className="flex gap-2"><dt className="w-20 shrink-0 font-bold uppercase tracking-wide text-[10px] leading-5 text-bad">Problème</dt><dd className="leading-relaxed text-ink-2">{p.problem}</dd></div>}
                  {p.objective && <div className="flex gap-2"><dt className="w-20 shrink-0 font-bold uppercase tracking-wide text-[10px] leading-5 text-ok">Objectif</dt><dd className="leading-relaxed text-ink-2">{p.objective}</dd></div>}
                  {p.action && <div className="flex gap-2"><dt className="w-20 shrink-0 font-bold uppercase tracking-wide text-[10px] leading-5 text-signal-deep">Action</dt><dd className="leading-relaxed text-ink-2">{p.action}</dd></div>}
                </dl>
                {p.comments && <p className="mt-2.5 rounded bg-line-soft/50 px-2.5 py-2 text-[12px] italic leading-relaxed text-ink-3">« {p.comments} »</p>}
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line-soft pt-3">
                  <span className="text-[11.5px] font-semibold text-ink-3">
                    {p.responsible ? `Resp. ${p.responsible}` : 'Non assigné'}
                    {p.start_date && p.end_date ? ` · ${fmtDateFull(p.start_date)} → ${fmtDateFull(p.end_date)}` : ''}
                  </span>
                  <div className="ml-auto flex gap-1.5">
                    {(NEXT_STATUS[p.status] ?? []).map((ns) => (
                      <Button key={ns.to} size="sm" variant={ns.to === 'done' ? 'signal' : 'subtle'} onClick={() => advance(p, ns.to)}>{ns.label}</Button>
                    ))}
                    {canCreate && <Button size="sm" variant="ghost" onClick={() => openEdit(p)}>Modifier</Button>}
                    {canCreate && (
                      <button onClick={() => { try { api.deleteActionPlan(profile, p.id); toast.push({ title: 'Plan supprimé', variant: 'success' }); } catch (err) { toast.push({ title: 'Erreur', message: err instanceof Error ? err.message : '', variant: 'error' }); } }} className="rounded p-1.5 text-ink-3 transition-colors hover:bg-bad-soft hover:text-bad" aria-label="Supprimer"><Trash2 size={14} /></button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Modifier le plan d’action' : 'Nouveau plan d’action'} subtitle="Méthode : problème constaté → objectif chiffré → action → responsable → échéance" width="max-w-2xl"
        footer={<><Button variant="ghost" onClick={() => setModal(false)}>Annuler</Button><Button variant="signal" loading={saving} onClick={save}>{editing ? 'Enregistrer' : 'Créer le plan'}</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Titre" required error={fe.title} className="sm:col-span-2"><Input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} placeholder="Rattrapage activations SIM" /></Field>
          <Field label="Point de vente" required error={fe.outlet_id}>
            <Select value={form.outlet_id} onChange={(e) => setForm((p) => ({ ...p, outlet_id: e.target.value }))} disabled={profile.role === 'AGENCY_MANAGER'}>
              {outlets.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </Select>
          </Field>
          <Field label="Priorité">
            <Select value={form.priority} onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value as ActionPlan['priority'] }))}>
              <option value="critical">Critique</option><option value="high">Haute</option><option value="medium">Moyenne</option><option value="low">Basse</option>
            </Select>
          </Field>
          <Field label="Problème constaté" className="sm:col-span-2"><Textarea value={form.problem} onChange={(e) => setForm((p) => ({ ...p, problem: e.target.value }))} /></Field>
          <Field label="Objectif visé" className="sm:col-span-2"><Textarea value={form.objective} onChange={(e) => setForm((p) => ({ ...p, objective: e.target.value }))} /></Field>
          <Field label="Action corrective" className="sm:col-span-2"><Textarea value={form.action} onChange={(e) => setForm((p) => ({ ...p, action: e.target.value }))} /></Field>
          <Field label="Responsable"><Input value={form.responsible} onChange={(e) => setForm((p) => ({ ...p, responsible: e.target.value }))} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Début" error={fe.start_date}><Input type="date" value={form.start_date} onChange={(e) => setForm((p) => ({ ...p, start_date: e.target.value }))} /></Field>
            <Field label="Échéance" error={fe.end_date}><Input type="date" value={form.end_date} onChange={(e) => setForm((p) => ({ ...p, end_date: e.target.value }))} /></Field>
          </div>
          <Field label="Statut">
            <Select value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as PlanStatus }))}>
              {(Object.keys(PLAN_STATUS_META) as PlanStatus[]).map((s) => <option key={s} value={s}>{PLAN_STATUS_META[s].label}</option>)}
            </Select>
          </Field>
          <Field label="Commentaires" className="sm:col-span-2"><Textarea value={form.comments} onChange={(e) => setForm((p) => ({ ...p, comments: e.target.value }))} /></Field>
        </div>
      </Modal>
    </Card>
  );
}
