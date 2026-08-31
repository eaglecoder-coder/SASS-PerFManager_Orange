import { useMemo, useState } from 'react';
import { Eye, ScrollText } from 'lucide-react';
import type { AuditLog, Profile } from '../../types';
import { api, userName } from '../../lib/api';
import { fmtDateTime } from '../../lib/format';
import { useDB } from '../../hooks/useData';
import { Button, Card, Chip, cx, EmptyState, Input, Modal, Select, Table, Row } from '../../components/ui';

const ACTION_CHIP: Record<AuditLog['action'], string> = {
  INSERT: 'bg-ok-soft text-ok',
  UPDATE: 'bg-warn-soft text-warn',
  DELETE: 'bg-bad-soft text-bad',
};

const TABLE_LABELS: Record<string, string> = {
  regions: 'Régions', partners: 'Partenaires', outlets: 'PdV', users: 'Utilisateurs',
  indicators: 'Indicateurs', objectives: 'Objectifs', performances: 'Performances',
  commission_scales: 'Barèmes', action_plans: 'Plans d’action',
};

export function AuditPage({ profile }: { profile: Profile }) {
  const db = useDB();
  const [actionFilter, setActionFilter] = useState('');
  const [tableFilter, setTableFilter] = useState('');
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<AuditLog | null>(null);

  const logs = useMemo(() => {
    try { return api.listAuditLogs(profile); } catch { return []; }
  }, [db, profile]);

  const filtered = logs
    .filter((l) => !actionFilter || l.action === actionFilter)
    .filter((l) => !tableFilter || l.table_name === tableFilter)
    .filter((l) => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        userName(db, l.user_id).toLowerCase().includes(q)
        || l.table_name.toLowerCase().includes(q)
        || (l.record_id ?? '').toLowerCase().includes(q)
      );
    })
    .slice(0, 200);

  const tables = [...new Set(logs.map((l) => l.table_name))];

  return (
    <>
      <Card
        title={<span className="flex items-center gap-2"><ScrollText size={16} className="text-signal" /> Journal d’audit</span>}
        subtitle="Toutes les mutations tracées par les triggers base de données — accès ORANGE_ADMIN exclusivement"
      >
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="col-span-2">
            <Input placeholder="Rechercher (utilisateur, table, id…)" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
            <option value="">Toutes actions</option>
            <option value="INSERT">INSERT</option>
            <option value="UPDATE">UPDATE</option>
            <option value="DELETE">DELETE</option>
          </Select>
          <Select value={tableFilter} onChange={(e) => setTableFilter(e.target.value)}>
            <option value="">Toutes tables</option>
            {tables.map((t) => <option key={t} value={t}>{TABLE_LABELS[t] ?? t}</option>)}
          </Select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={<ScrollText size={22} />} title="Aucune entrée d’audit" hint="Chaque création, modification ou suppression alimente ce journal via les triggers PostgreSQL." />
        ) : (
          <>
            <Table head={['Horodatage', 'Utilisateur', 'Action', 'Table', 'Enregistrement', '']}>
              {filtered.map((l) => (
                <Row key={l.id}>
                  <td className="font-mono tabular whitespace-nowrap px-3 py-2 text-[12px] text-ink-2">{fmtDateTime(l.created_at)}</td>
                  <td className="px-3 py-2 text-[13px] font-semibold text-ink">{userName(db, l.user_id)}</td>
                  <td className="px-3 py-2"><Chip className={ACTION_CHIP[l.action]}>{l.action}</Chip></td>
                  <td className="px-3 py-2 text-[12.5px] font-medium text-ink-2">{TABLE_LABELS[l.table_name] ?? l.table_name} <span className="font-mono text-[10px] text-ink-3">({l.table_name})</span></td>
                  <td className="font-mono px-3 py-2 text-[10.5px] text-ink-3">{l.record_id ? `${l.record_id.slice(0, 13)}…` : '—'}</td>
                  <td className="px-3 py-2 text-right">
                    <Button size="sm" variant="ghost" onClick={() => setDetail(l)}><Eye size={13} /> Détails</Button>
                  </td>
                </Row>
              ))}
            </Table>
            <p className="mt-2 text-[11px] text-ink-3">{filtered.length} entrée(s) · les payloads JSONB complets sont consultables dans le détail.</p>
          </>
        )}
      </Card>

      <Modal open={detail !== null} onClose={() => setDetail(null)} title="Détail de l’opération" width="max-w-3xl"
        subtitle={detail ? `${detail.action} sur ${detail.table_name} · ${fmtDateTime(detail.created_at)} · ${userName(db, detail.user_id)} · IP ${detail.ip_address ?? '—'}` : undefined}>
        {detail && (
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-3">Anciennes valeurs</p>
              <pre className={cx('max-h-72 overflow-auto rounded-md border border-line bg-navy p-3 font-mono text-[11px] leading-relaxed text-white/85')}>
                {detail.old_values ? JSON.stringify(detail.old_values, null, 2) : '— (INSERT)'}
              </pre>
            </div>
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-3">Nouvelles valeurs</p>
              <pre className={cx('max-h-72 overflow-auto rounded-md border border-line bg-navy p-3 font-mono text-[11px] leading-relaxed text-white/85')}>
                {detail.new_values ? JSON.stringify(detail.new_values, null, 2) : '— (DELETE)'}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
