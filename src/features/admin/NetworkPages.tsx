import { useMemo, useState } from 'react';
import { Building2, Download, Pencil, Plus, Store, Trash2, Users } from 'lucide-react';
import type { Outlet, Partner, Profile, Role, UserRecord } from '../../types';
import { ROLE_META } from '../../constants';
import { api, ApiError } from '../../lib/api';
import { fmtDateFull, fmtPct, rateStatus, startOfMonthISO, todayISO } from '../../lib/format';
import { outletSchema, partnerSchema, userSchema } from '../../lib/validators';
import { summarizeKpis } from '../../lib/api';
import { useDB } from '../../hooks/useData';
import { Button, Card, Chip, cx, EmptyState, Field, Input, Modal, Select, StatusChip, Table, Row, Toggle, useToast } from '../../components/ui';
import { exportCSV, exportSlug } from '../../lib/export';

function mapZodError(err: unknown): Record<string, string> {
  const fe: Record<string, string> = {};
  const issues = (err as { issues?: { path?: unknown[]; message?: string }[] }).issues ?? [];
  issues.forEach((iss) => { fe[String(iss.path?.[0] ?? 'form')] = iss.message ?? 'Erreur de validation'; });
  return fe;
}

const emptyStr = (v: string | null | undefined) => v ?? '';

/* ================================ PARTENAIRES ================================ */
export function PartnersPage({ profile }: { profile: Profile }) {
  const db = useDB();
  const toast = useToast();
  const canWrite = profile.role === 'ORANGE_ADMIN' || profile.role === 'ORANGE_REGIONAL';
  const canDelete = profile.role === 'ORANGE_ADMIN';
  const partners = api.listPartners(profile);
  const regions = api.listRegions(profile);

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Partner | null>(null);
  const [toDelete, setToDelete] = useState<Partner | null>(null);
  const [saving, setSaving] = useState(false);
  const [fe, setFe] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ code: '', name: '', legal_name: '', region_id: '', contact_name: '', contact_email: '', contact_phone: '', contract_start_date: '', contract_end_date: '', is_active: true });

  const openCreate = () => {
    setEditing(null);
    setForm({ code: '', name: '', legal_name: '', region_id: profile.role === 'ORANGE_REGIONAL' ? profile.region_id ?? '' : '', contact_name: '', contact_email: '', contact_phone: '', contract_start_date: '', contract_end_date: '', is_active: true });
    setFe({});
    setModal(true);
  };
  const openEdit = (p: Partner) => {
    setEditing(p);
    setForm({ code: p.code, name: p.name, legal_name: emptyStr(p.legal_name), region_id: p.region_id, contact_name: emptyStr(p.contact_name), contact_email: emptyStr(p.contact_email), contact_phone: emptyStr(p.contact_phone), contract_start_date: emptyStr(p.contract_start_date), contract_end_date: emptyStr(p.contract_end_date), is_active: p.is_active });
    setFe({});
    setModal(true);
  };
  const save = () => {
    const parsed = partnerSchema.safeParse(form);
    if (!parsed.success) { setFe(mapZodError(parsed.error)); return; }
    setSaving(true);
    window.setTimeout(() => {
      try {
        const existing = editing;
        api.savePartner(profile, {
          id: existing?.id ?? `ptr-${Date.now()}`,
          ...parsed.data,
          legal_name: parsed.data.legal_name || null,
          contact_name: parsed.data.contact_name || null,
          contact_email: parsed.data.contact_email || null,
          contact_phone: parsed.data.contact_phone || null,
          contract_start_date: parsed.data.contract_start_date || null,
          contract_end_date: parsed.data.contract_end_date || null,
        });
        toast.push({ title: existing ? 'Partenaire mis à jour' : 'Partenaire créé', message: parsed.data.name, variant: 'success' });
        setModal(false);
      } catch (err) {
        setFe({ form: err instanceof ApiError ? err.message : 'Erreur inattendue.' });
      } finally { setSaving(false); }
    }, 300);
  };

  const set = (k: keyof typeof form) => (v: string | boolean) => setForm((p) => ({ ...p, [k]: v }));

  return (
    <Card
      title={<span className="flex items-center gap-2"><Building2 size={16} className="text-signal" /> Partenaires distributeurs</span>}
      subtitle={profile.role === 'ORANGE_REGIONAL' ? 'Partenaires de votre région uniquement' : 'Tous les partenaires du réseau'}
      actions={
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" onClick={() => exportCSV(exportSlug(['partenaires']), partners.map((p) => ({ Code: p.code, Nom: p.name, Région: db.regions.find((r) => r.id === p.region_id)?.name ?? '', Contact: emptyStr(p.contact_name), Email: emptyStr(p.contact_email), 'Début contrat': emptyStr(p.contract_start_date), 'Fin contrat': emptyStr(p.contract_end_date), Actif: p.is_active ? 'Oui' : 'Non' })))}><Download size={13} /> CSV</Button>
          {canWrite && <Button size="sm" variant="signal" onClick={openCreate}><Plus size={14} /> Nouveau partenaire</Button>}
        </div>
      }
    >
      {fe.form && <div className="anim-rise mb-3 rounded-md border border-bad/30 bg-bad-soft px-3 py-2.5 text-[13px] font-semibold text-bad">{fe.form}</div>}
      {partners.length === 0 ? (
        <EmptyState icon={<Building2 size={22} />} title="Aucun partenaire" hint="Aucun partenaire dans votre périmètre." />
      ) : (
        <Table head={['Code', 'Partenaire', 'Région', 'Contact', 'Contrat', 'PdV', 'Statut', ...(canWrite ? [''] : [])]}>
          {partners.map((p) => {
            const outletCount = db.outlets.filter((o) => o.partner_id === p.id).length;
            const region = db.regions.find((r) => r.id === p.region_id);
            return (
              <Row key={p.id}>
                <td className="font-mono px-3 py-2.5 text-[12.5px] font-bold text-signal-deep">{p.code}</td>
                <td className="px-3 py-2.5">
                  <p className="text-[13px] font-bold text-ink">{p.name}</p>
                  <p className="text-[11px] text-ink-3">{p.legal_name ?? '—'}</p>
                </td>
                <td className="px-3 py-2.5 text-[12.5px] text-ink-2">{region?.name ?? '—'}</td>
                <td className="px-3 py-2.5">
                  <p className="text-[12.5px] font-medium text-ink-2">{p.contact_name ?? '—'}</p>
                  <p className="text-[11px] text-ink-3">{p.contact_email ?? ''}</p>
                </td>
                <td className="px-3 py-2.5 text-[11.5px] text-ink-3">
                  {p.contract_start_date ? `${fmtDateFull(p.contract_start_date)} → ${p.contract_end_date ? fmtDateFull(p.contract_end_date) : '—'}` : '—'}
                </td>
                <td className="font-mono tabular px-3 py-2.5 text-[13px] font-black text-ink">{outletCount}</td>
                <td className="px-3 py-2.5">{p.is_active ? <Chip className="bg-ok-soft text-ok">Actif</Chip> : <Chip className="bg-line-soft text-ink-3">Inactif</Chip>}</td>
                {canWrite && (
                  <td className="px-3 py-2.5">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => openEdit(p)} className="rounded p-1.5 text-ink-3 transition-colors hover:bg-line-soft hover:text-ink" aria-label="Modifier"><Pencil size={14} /></button>
                      {canDelete && <button onClick={() => setToDelete(p)} className="rounded p-1.5 text-ink-3 transition-colors hover:bg-bad-soft hover:text-bad" aria-label="Supprimer"><Trash2 size={14} /></button>}
                    </div>
                  </td>
                )}
              </Row>
            );
          })}
        </Table>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Modifier le partenaire' : 'Nouveau partenaire'} subtitle="Le rattachement régional conditionne la visibilité du responsable régional."
        footer={<><Button variant="ghost" onClick={() => setModal(false)}>Annuler</Button><Button variant="signal" loading={saving} onClick={save}>{editing ? 'Enregistrer' : 'Créer'}</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code partenaire" required error={fe.code}><Input value={form.code} onChange={(e) => set('code')(e.target.value.toUpperCase())} placeholder="YESH001" /></Field>
          <Field label="Nom commercial" required error={fe.name}><Input value={form.name} onChange={(e) => set('name')(e.target.value)} /></Field>
          <Field label="Raison sociale"><Input value={form.legal_name} onChange={(e) => set('legal_name')(e.target.value)} /></Field>
          <Field label="Région" required error={fe.region_id}>
            <Select value={form.region_id} onChange={(e) => set('region_id')(e.target.value)} disabled={profile.role === 'ORANGE_REGIONAL'}>
              <option value="">Choisir…</option>
              {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
          </Field>
          <Field label="Nom du contact"><Input value={form.contact_name} onChange={(e) => set('contact_name')(e.target.value)} /></Field>
          <Field label="Email contact" error={fe.contact_email}><Input type="email" value={form.contact_email} onChange={(e) => set('contact_email')(e.target.value)} /></Field>
          <Field label="Téléphone"><Input value={form.contact_phone} onChange={(e) => set('contact_phone')(e.target.value)} placeholder="+225 …" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Contrat début"><Input type="date" value={form.contract_start_date} onChange={(e) => set('contract_start_date')(e.target.value)} /></Field>
            <Field label="Contrat fin" error={fe.contract_end_date}><Input type="date" value={form.contract_end_date} onChange={(e) => set('contract_end_date')(e.target.value)} /></Field>
          </div>
        </div>
        <div className="mt-4"><Toggle checked={form.is_active} onChange={(v) => set('is_active')(v)} label="Partenaire actif" /></div>
      </Modal>

      <Modal open={toDelete !== null} onClose={() => setToDelete(null)} title="Supprimer ce partenaire ?"
        footer={<><Button variant="ghost" onClick={() => setToDelete(null)}>Annuler</Button><Button variant="danger" onClick={() => {
          if (!toDelete) return;
          try { api.deletePartner(profile, toDelete.id); toast.push({ title: 'Partenaire supprimé', variant: 'success' }); setToDelete(null); }
          catch (err) { toast.push({ title: 'Suppression impossible', message: err instanceof Error ? err.message : '', variant: 'error' }); setToDelete(null); }
        }}><Trash2 size={14} /> Supprimer</Button></>}>
        <p className="text-sm text-ink-2">La suppression est bloquée si des points de vente sont encore rattachés (intégrité référentielle).</p>
      </Modal>
    </Card>
  );
}

/* ================================ OUTLETS ================================ */
export function OutletsPage({ profile }: { profile: Profile }) {
  const db = useDB();
  const toast = useToast();
  const canWrite = profile.role !== 'AGENCY_MANAGER';
  const canDelete = profile.role === 'ORANGE_ADMIN';
  const outlets = api.listOutlets(profile);
  const partners = api.listPartners(profile);
  const monthStart = startOfMonthISO(todayISO());
  const today = todayISO();

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Outlet | null>(null);
  const [toDelete, setToDelete] = useState<Outlet | null>(null);
  const [saving, setSaving] = useState(false);
  const [fe, setFe] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ code: '', name: '', partner_id: '', address: '', is_active: true });

  const openCreate = () => {
    setEditing(null);
    setForm({ code: '', name: '', partner_id: profile.role === 'PARTNER_ADMIN' ? profile.partner_id ?? '' : '', address: '', is_active: true });
    setFe({});
    setModal(true);
  };
  const openEdit = (o: Outlet) => { setEditing(o); setForm({ code: o.code, name: o.name, partner_id: o.partner_id, address: emptyStr(o.address), is_active: o.is_active }); setFe({}); setModal(true); };
  const save = () => {
    const parsed = outletSchema.safeParse(form);
    if (!parsed.success) { setFe(mapZodError(parsed.error)); return; }
    setSaving(true);
    window.setTimeout(() => {
      try {
        api.saveOutlet(profile, { id: editing?.id ?? `out-${Date.now()}`, ...parsed.data, address: parsed.data.address || null });
        toast.push({ title: editing ? 'PdV mis à jour' : 'PdV créé', message: parsed.data.name, variant: 'success' });
        setModal(false);
      } catch (err) { setFe({ form: err instanceof ApiError ? err.message : 'Erreur inattendue.' }); }
      finally { setSaving(false); }
    }, 300);
  };
  const set = (k: keyof typeof form) => (v: string | boolean) => setForm((p) => ({ ...p, [k]: v }));

  return (
    <Card
      title={<span className="flex items-center gap-2"><Store size={16} className="text-signal" /> Points de vente</span>}
      subtitle={profile.role === 'AGENCY_MANAGER' ? 'Votre PdV uniquement — règle d’isolation' : `${outlets.length} PdV dans votre périmètre`}
      actions={canWrite ? <Button size="sm" variant="signal" onClick={openCreate}><Plus size={14} /> Nouveau PdV</Button> : undefined}
    >
      {fe.form && <div className="anim-rise mb-3 rounded-md border border-bad/30 bg-bad-soft px-3 py-2.5 text-[13px] font-semibold text-bad">{fe.form}</div>}
      {outlets.length === 0 ? (
        <EmptyState icon={<Store size={22} />} title="Aucun point de vente" hint="Aucun PdV dans votre périmètre." />
      ) : (
        <Table head={['Code', 'Point de vente', 'Partenaire', 'Adresse', 'Taux du mois', 'Statut', ...(canWrite ? [''] : [])]}>
          {outlets.map((o) => {
            const summaries = summarizeKpis(db, [o.id], monthStart, today);
            const withRate = summaries.filter((s) => s.rate !== null);
            const rate = withRate.length ? withRate.reduce((s2, k) => s2 + (k.rate ?? 0), 0) / withRate.length : null;
            return (
              <Row key={o.id}>
                <td className="font-mono px-3 py-2.5 text-[12.5px] font-bold text-signal-deep">{o.code}</td>
                <td className="px-3 py-2.5 text-[13px] font-bold text-ink">{o.name}</td>
                <td className="px-3 py-2.5 text-[12.5px] text-ink-2">{db.partners.find((p) => p.id === o.partner_id)?.name ?? '—'}</td>
                <td className="max-w-52 truncate px-3 py-2.5 text-[12px] text-ink-3">{o.address ?? '—'}</td>
                <td className="px-3 py-2.5"><StatusChip status={rateStatus(rate)} label={fmtPct(rate === null ? null : Math.round(rate * 10) / 10)} /></td>
                <td className="px-3 py-2.5">{o.is_active ? <Chip className="bg-ok-soft text-ok">Actif</Chip> : <Chip className="bg-line-soft text-ink-3">Inactif</Chip>}</td>
                {canWrite && (
                  <td className="px-3 py-2.5">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => openEdit(o)} className="rounded p-1.5 text-ink-3 transition-colors hover:bg-line-soft hover:text-ink" aria-label="Modifier"><Pencil size={14} /></button>
                      {canDelete && <button onClick={() => setToDelete(o)} className="rounded p-1.5 text-ink-3 transition-colors hover:bg-bad-soft hover:text-bad" aria-label="Supprimer"><Trash2 size={14} /></button>}
                    </div>
                  </td>
                )}
              </Row>
            );
          })}
        </Table>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Modifier le PdV' : 'Nouveau point de vente'} subtitle="Le code alimente les saisies et les rapports."
        footer={<><Button variant="ghost" onClick={() => setModal(false)}>Annuler</Button><Button variant="signal" loading={saving} onClick={save}>{editing ? 'Enregistrer' : 'Créer'}</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code PdV" required error={fe.code}><Input value={form.code} onChange={(e) => set('code')(e.target.value.toUpperCase())} placeholder="AGBEO001" /></Field>
          <Field label="Nom" required error={fe.name}><Input value={form.name} onChange={(e) => set('name')(e.target.value)} /></Field>
          <Field label="Partenaire de rattachement" required error={fe.partner_id} className="sm:col-span-2">
            <Select value={form.partner_id} onChange={(e) => set('partner_id')(e.target.value)} disabled={profile.role === 'PARTNER_ADMIN'}>
              <option value="">Choisir…</option>
              {partners.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.code}</option>)}
            </Select>
          </Field>
          <Field label="Adresse" className="sm:col-span-2"><Input value={form.address} onChange={(e) => set('address')(e.target.value)} /></Field>
        </div>
        <div className="mt-4"><Toggle checked={form.is_active} onChange={(v) => set('is_active')(v)} label="PdV actif" /></div>
      </Modal>

      <Modal open={toDelete !== null} onClose={() => setToDelete(null)} title="Supprimer ce PdV ?"
        footer={<><Button variant="ghost" onClick={() => setToDelete(null)}>Annuler</Button><Button variant="danger" onClick={() => {
          if (!toDelete) return;
          try { api.deleteOutlet(profile, toDelete.id); toast.push({ title: 'PdV supprimé', variant: 'success' }); setToDelete(null); }
          catch (err) { toast.push({ title: 'Suppression impossible', message: err instanceof Error ? err.message : '', variant: 'error' }); setToDelete(null); }
        }}><Trash2 size={14} /> Supprimer</Button></>}>
        <p className="text-sm text-ink-2">Bloqué si un historique de performance existe — préférez la désactivation pour conserver l’audit.</p>
      </Modal>
    </Card>
  );
}

/* ================================ UTILISATEURS ================================ */
export function UsersPage({ profile }: { profile: Profile }) {
  const db = useDB();
  const toast = useToast();
  const users = useMemo(() => {
    try { return api.listUsers(profile); } catch { return []; }
  }, [db, profile]);

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<UserRecord | null>(null);
  const [toDelete, setToDelete] = useState<UserRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [fe, setFe] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ email: '', full_name: '', role: 'AGENCY_MANAGER' as Role, region_id: '', partner_id: '', outlet_id: '', regional_manager_id: '', password: '', is_active: true });

  const openCreate = () => { setEditing(null); setForm({ email: '', full_name: '', role: 'AGENCY_MANAGER', region_id: '', partner_id: '', outlet_id: '', regional_manager_id: '', password: '', is_active: true }); setFe({}); setModal(true); };
  const openEdit = (u: UserRecord) => { setEditing(u); setForm({ email: u.email, full_name: u.full_name, role: u.role, region_id: u.region_id ?? '', partner_id: u.partner_id ?? '', outlet_id: u.outlet_id ?? '', regional_manager_id: u.regional_manager_id ?? '', password: u.password, is_active: u.is_active }); setFe({}); setModal(true); };

  const save = () => {
    const parsed = userSchema.safeParse({
      ...form,
      region_id: form.role === 'ORANGE_REGIONAL' ? form.region_id : '',
      partner_id: form.role === 'PARTNER_ADMIN' ? form.partner_id : '',
      outlet_id: form.role === 'AGENCY_MANAGER' ? form.outlet_id : '',
      regional_manager_id: form.role === 'AGENCY_MANAGER' ? form.regional_manager_id : '',
    });
    if (!parsed.success) { setFe(mapZodError(parsed.error)); return; }
    setSaving(true);
    window.setTimeout(() => {
      try {
        api.saveUser(profile, {
          id: editing?.id ?? `usr-${Date.now()}`,
          ...parsed.data,
          region_id: parsed.data.region_id || null,
          partner_id: parsed.data.partner_id || null,
          outlet_id: parsed.data.outlet_id || null,
          regional_manager_id: parsed.data.regional_manager_id || null,
        });
        toast.push({ title: editing ? 'Utilisateur mis à jour' : 'Utilisateur créé', message: `${parsed.data.full_name} · ${ROLE_META[parsed.data.role].short}`, variant: 'success' });
        setModal(false);
      } catch (err) { setFe({ form: err instanceof ApiError ? err.message : 'Erreur inattendue.' }); }
      finally { setSaving(false); }
    }, 300);
  };

  const set = (k: keyof typeof form) => (v: string | boolean) => setForm((p) => ({ ...p, [k]: v }));
  const scopeLabel = (u: UserRecord) => {
    if (u.role === 'ORANGE_ADMIN') return 'National';
    if (u.role === 'ORANGE_REGIONAL') return db.regions.find((r) => r.id === u.region_id)?.name ?? '—';
    if (u.role === 'PARTNER_ADMIN') return db.partners.find((p) => p.id === u.partner_id)?.name ?? '—';
    return db.outlets.find((o) => o.id === u.outlet_id)?.name ?? '—';
  };

  return (
    <Card
      title={<span className="flex items-center gap-2"><Users size={16} className="text-signal" /> Utilisateurs & habilitations</span>}
      subtitle="Le rôle détermine le périmètre RLS — la cohérence rôle ↔ rattachement est validée (CHECK en base)."
      actions={<Button size="sm" variant="signal" onClick={openCreate}><Plus size={14} /> Nouvel utilisateur</Button>}
    >
      {fe.form && <div className="anim-rise mb-3 rounded-md border border-bad/30 bg-bad-soft px-3 py-2.5 text-[13px] font-semibold text-bad">{fe.form}</div>}
      <Table head={['Utilisateur', 'Rôle', 'Périmètre', 'Compte', '']}>
        {users.map((u) => (
          <Row key={u.id}>
            <td className="px-3 py-2.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-2 font-display text-[11px] font-black text-white">
                  {u.full_name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
                </span>
                <div>
                  <p className="text-[13px] font-bold text-ink">{u.full_name}</p>
                  <p className="text-[11px] text-ink-3">{u.email}</p>
                </div>
              </div>
            </td>
            <td className="px-3 py-2.5"><Chip className={ROLE_META[u.role].badge}>{ROLE_META[u.role].short}</Chip></td>
            <td className="px-3 py-2.5 text-[12.5px] font-medium text-ink-2">{scopeLabel(u)}</td>
            <td className="px-3 py-2.5">{u.is_active ? <Chip className="bg-ok-soft text-ok">Actif</Chip> : <Chip className="bg-bad-soft text-bad">Désactivé</Chip>}</td>
            <td className="px-3 py-2.5">
              <div className="flex justify-end gap-1">
                <button onClick={() => openEdit(u)} className="rounded p-1.5 text-ink-3 transition-colors hover:bg-line-soft hover:text-ink" aria-label="Modifier"><Pencil size={14} /></button>
                <button onClick={() => setToDelete(u)} className="rounded p-1.5 text-ink-3 transition-colors hover:bg-bad-soft hover:text-bad" aria-label="Supprimer" disabled={u.id === profile.id}><Trash2 size={14} /></button>
              </div>
            </td>
          </Row>
        ))}
      </Table>

      <Modal open={modal} onClose={() => setModal(false)} title={editing ? 'Modifier l’utilisateur' : 'Nouvel utilisateur'} subtitle="Association rôle → rattachement : exactement une FK selon le rôle."
        footer={<><Button variant="ghost" onClick={() => setModal(false)}>Annuler</Button><Button variant="signal" loading={saving} onClick={save}>{editing ? 'Enregistrer' : 'Créer'}</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom complet" required error={fe.full_name}><Input value={form.full_name} onChange={(e) => set('full_name')(e.target.value)} /></Field>
          <Field label="Email" required error={fe.email}><Input type="email" value={form.email} onChange={(e) => set('email')(e.target.value)} /></Field>
          <Field label="Mot de passe" required error={fe.password} hint="Min. 8 caractères"><Input type="password" value={form.password} onChange={(e) => set('password')(e.target.value)} /></Field>
          <Field label="Rôle" required error={fe.role}>
            <Select value={form.role} onChange={(e) => set('role')(e.target.value)}>
              {(Object.keys(ROLE_META) as Role[]).map((r) => <option key={r} value={r}>{ROLE_META[r].label}</option>)}
            </Select>
          </Field>
          {form.role === 'ORANGE_REGIONAL' && (
            <Field label="Région de rattachement" required error={fe.region_id}>
              <Select value={form.region_id} onChange={(e) => set('region_id')(e.target.value)}>
                <option value="">Choisir…</option>
                {db.regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
            </Field>
          )}
          {form.role === 'PARTNER_ADMIN' && (
            <Field label="Partenaire de rattachement" required error={fe.partner_id}>
              <Select value={form.partner_id} onChange={(e) => set('partner_id')(e.target.value)}>
                <option value="">Choisir…</option>
                {db.partners.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.code}</option>)}
              </Select>
            </Field>
          )}
          {form.role === 'AGENCY_MANAGER' && (
            <>
              <Field label="Point de vente" required error={fe.outlet_id}>
                <Select value={form.outlet_id} onChange={(e) => set('outlet_id')(e.target.value)}>
                  <option value="">Choisir…</option>
                  {db.outlets.map((o) => <option key={o.id} value={o.id}>{o.name} — {o.code}</option>)}
                </Select>
              </Field>
              <Field label="Responsable régional (affichage)">
                <Select value={form.regional_manager_id} onChange={(e) => set('regional_manager_id')(e.target.value)}>
                  <option value="">Choisir…</option>
                  {db.users.filter((u) => u.role === 'ORANGE_REGIONAL').map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
                </Select>
              </Field>
            </>
          )}
        </div>
        <div className="mt-4"><Toggle checked={form.is_active} onChange={(v) => set('is_active')(v)} label="Compte actif" /></div>
      </Modal>

      <Modal open={toDelete !== null} onClose={() => setToDelete(null)} title="Supprimer cet utilisateur ?"
        footer={<><Button variant="ghost" onClick={() => setToDelete(null)}>Annuler</Button><Button variant="danger" onClick={() => {
          if (!toDelete) return;
          try { api.deleteUser(profile, toDelete.id); toast.push({ title: 'Utilisateur supprimé', variant: 'success' }); setToDelete(null); }
          catch (err) { toast.push({ title: 'Suppression impossible', message: err instanceof Error ? err.message : '', variant: 'error' }); setToDelete(null); }
        }}><Trash2 size={14} /> Supprimer</Button></>}>
        <p className="text-sm text-ink-2">Le profil sera dissocié de auth.users (CASCADE). Les saisies passées restent attribuées dans l’audit.</p>
      </Modal>
    </Card>
  );
}

