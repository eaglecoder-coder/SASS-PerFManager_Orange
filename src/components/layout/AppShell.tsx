import { useMemo, useState, type ReactNode } from 'react';
import {
  Bell, Building2, Calculator, ChevronRight, ClipboardList, FileBarChart, LayoutDashboard,
  LineChart, LogOut, Map, Menu, RefreshCw, ScrollText, Store, Target, Users, X,
} from 'lucide-react';
import type { Profile } from '../../types';
import { NOTIF_META, ROLE_META } from '../../constants';
import { api } from '../../lib/api';
import { fmtDateTime } from '../../lib/format';
import { useDB } from '../../hooks/useData';
import { resetDB } from '../../lib/db';
import { Chip, cx, useToast } from '../ui';

export type RouteKey =
  | 'dashboard' | 'partners' | 'outlets' | 'regions' | 'objectives' | 'performances'
  | 'indicators' | 'scales' | 'action-plans' | 'reports' | 'users' | 'audit';

interface NavItem { key: RouteKey; label: string; icon: ReactNode; group: string }

const icon = (n: ReactNode) => n;

export const NAV_BY_ROLE: Record<Profile['role'], NavItem[]> = {
  ORANGE_ADMIN: [
    { key: 'dashboard', label: 'Tableau de bord', icon: icon(<LayoutDashboard size={17} />), group: 'Pilotage' },
    { key: 'performances', label: 'Performances', icon: icon(<LineChart size={17} />), group: 'Pilotage' },
    { key: 'objectives', label: 'Objectifs', icon: icon(<Target size={17} />), group: 'Pilotage' },
    { key: 'action-plans', label: 'Plans d’action', icon: icon(<ClipboardList size={17} />), group: 'Pilotage' },
    { key: 'reports', label: 'Rapports & exports', icon: icon(<FileBarChart size={17} />), group: 'Pilotage' },
    { key: 'partners', label: 'Partenaires', icon: icon(<Building2 size={17} />), group: 'Réseau' },
    { key: 'outlets', label: 'Points de vente', icon: icon(<Store size={17} />), group: 'Réseau' },
    { key: 'regions', label: 'Régions', icon: icon(<Map size={17} />), group: 'Réseau' },
    { key: 'indicators', label: 'Indicateurs (KPI)', icon: icon(<Calculator size={17} />), group: 'Référentiel' },
    { key: 'scales', label: 'Barèmes commission', icon: icon(<Calculator size={17} />), group: 'Référentiel' },
    { key: 'users', label: 'Utilisateurs', icon: icon(<Users size={17} />), group: 'Administration' },
    { key: 'audit', label: 'Journal d’audit', icon: icon(<ScrollText size={17} />), group: 'Administration' },
  ],
  ORANGE_REGIONAL: [
    { key: 'dashboard', label: 'Tableau de bord', icon: icon(<LayoutDashboard size={17} />), group: 'Pilotage' },
    { key: 'performances', label: 'Performances', icon: icon(<LineChart size={17} />), group: 'Pilotage' },
    { key: 'objectives', label: 'Objectifs', icon: icon(<Target size={17} />), group: 'Pilotage' },
    { key: 'action-plans', label: 'Plans d’action', icon: icon(<ClipboardList size={17} />), group: 'Pilotage' },
    { key: 'reports', label: 'Rapports & exports', icon: icon(<FileBarChart size={17} />), group: 'Pilotage' },
    { key: 'partners', label: 'Partenaires', icon: icon(<Building2 size={17} />), group: 'Réseau' },
    { key: 'outlets', label: 'Points de vente', icon: icon(<Store size={17} />), group: 'Réseau' },
    { key: 'scales', label: 'Barèmes commission', icon: icon(<Calculator size={17} />), group: 'Référentiel' },
  ],
  PARTNER_ADMIN: [
    { key: 'dashboard', label: 'Tableau de bord', icon: icon(<LayoutDashboard size={17} />), group: 'Pilotage' },
    { key: 'performances', label: 'Performances', icon: icon(<LineChart size={17} />), group: 'Pilotage' },
    { key: 'objectives', label: 'Objectifs', icon: icon(<Target size={17} />), group: 'Pilotage' },
    { key: 'action-plans', label: 'Plans d’action', icon: icon(<ClipboardList size={17} />), group: 'Pilotage' },
    { key: 'reports', label: 'Rapports & exports', icon: icon(<FileBarChart size={17} />), group: 'Pilotage' },
    { key: 'outlets', label: 'Points de vente', icon: icon(<Store size={17} />), group: 'Réseau' },
    { key: 'scales', label: 'Barèmes commission', icon: icon(<Calculator size={17} />), group: 'Référentiel' },
  ],
  AGENCY_MANAGER: [
    { key: 'dashboard', label: 'Tableau de bord', icon: icon(<LayoutDashboard size={17} />), group: 'Pilotage' },
    { key: 'performances', label: 'Saisie quotidienne', icon: icon(<LineChart size={17} />), group: 'Pilotage' },
    { key: 'objectives', label: 'Mes objectifs', icon: icon(<Target size={17} />), group: 'Pilotage' },
    { key: 'action-plans', label: 'Plans d’action', icon: icon(<ClipboardList size={17} />), group: 'Pilotage' },
    { key: 'reports', label: 'Mon rapport', icon: icon(<FileBarChart size={17} />), group: 'Pilotage' },
  ],
};

export function pageTitle(profile: Profile, route: RouteKey): string {
  return NAV_BY_ROLE[profile.role].find((n) => n.key === route)?.label ?? 'Tableau de bord';
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-md bg-signal shadow-[0_0_0_4px_rgba(241,110,0,0.15)]">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12h4l3-8 4 16 3-8h6" />
        </svg>
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-ok">
          <span className="absolute inset-0 rounded-full bg-ok" style={{ animation: 'ping-dot 2s ease-out infinite' }} />
        </span>
      </span>
      {!compact && (
        <span className="leading-none">
          <span className="font-display block text-[15px] font-black tracking-tight text-white">PERF<span className="text-signal">Manager</span></span>
          <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">Orange CI · Réseau</span>
        </span>
      )}
    </div>
  );
}

function SidebarContent({ profile, route, onNavigate, onClose }: {
  profile: Profile; route: RouteKey; onNavigate: (r: RouteKey) => void; onClose?: () => void;
}) {
  const items = NAV_BY_ROLE[profile.role];
  const groups = [...new Set(items.map((i) => i.group))];
  const meta = ROLE_META[profile.role];

  return (
    <div className="sidebar-texture flex h-full flex-col">
      <div className="flex items-center justify-between px-4 pb-5 pt-5">
        <Brand />
        {onClose && (
          <button onClick={onClose} className="rounded p-1.5 text-white/60 hover:bg-white/10 hover:text-white lg:hidden" aria-label="Fermer le menu">
            <X size={18} />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 pb-4">
        {groups.map((group) => (
          <div key={group} className="mb-4">
            <p className="px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/35">{group}</p>
            <ul className="space-y-0.5">
              {items.filter((i) => i.group === group).map((item) => {
                const active = item.key === route;
                return (
                  <li key={item.key}>
                    <button
                      onClick={() => { onNavigate(item.key); onClose?.(); }}
                      className={cx(
                        'group relative flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13.5px] font-medium transition-all duration-150',
                        active ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white',
                      )}
                    >
                      <span className={cx('absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-signal transition-all duration-200', active ? 'opacity-100' : 'opacity-0 group-hover:opacity-40')} />
                      <span className={cx('transition-colors', active ? 'text-signal' : 'text-white/50 group-hover:text-white/80')}>{item.icon}</span>
                      {item.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-2.5 rounded-md bg-white/5 px-2.5 py-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-signal/90 font-display text-[12px] font-black text-white">
            {profile.full_name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-white">{profile.full_name}</p>
            <p className="truncate text-[11px] text-white/50">{meta.short} · {meta.scope}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ChainBreadcrumb({ profile }: { profile: Profile }) {
  const segments: string[] = useMemo(() => {
    switch (profile.role) {
      case 'ORANGE_ADMIN':
        return ['National', 'Toutes régions'];
      case 'ORANGE_REGIONAL':
        return [`Région ${profile.region_code ?? ''}`, 'Responsable régional'];
      case 'PARTNER_ADMIN':
        return [profile.region_name ?? 'Région', profile.partner_name ?? 'Partenaire'];
      case 'AGENCY_MANAGER':
        return [
          profile.region_name ?? 'Région',
          profile.partner_name ?? 'Partenaire',
          profile.outlet_name ?? 'PdV',
          ...(profile.regional_manager_name ? [`Resp. ${profile.regional_manager_name}`] : []),
        ];
      default:
        return [];
    }
  }, [profile]);

  return (
    <div className="hidden min-w-0 items-center gap-1 text-[12px] md:flex">
      {segments.map((s, i) => (
        <span key={i} className="flex min-w-0 items-center gap-1">
          {i > 0 && <ChevronRight size={12} className="shrink-0 text-ink-3/60" />}
          <span className={cx('truncate', i === segments.length - 1 ? 'font-bold text-ink' : 'text-ink-3')}>{s}</span>
        </span>
      ))}
    </div>
  );
}

function NotificationBell({ profile }: { profile: Profile }) {
  const db = useDB();
  const [open, setOpen] = useState(false);
  const notifications = db.notifications.filter((n) => n.user_id === profile.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const unread = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className={cx('relative flex h-9 w-9 items-center justify-center rounded-md border border-line bg-card text-ink-2 transition-all hover:border-ink-3 hover:text-ink', open && 'border-signal text-signal')}
        aria-label="Notifications"
      >
        <Bell size={16} />
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-signal px-1 text-[10px] font-black text-white">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="anim-rise absolute right-0 z-40 mt-2 w-[min(360px,calc(100vw-2rem))] rounded-lg border border-line bg-card shadow-pop">
            <header className="flex items-center justify-between border-b border-line-soft px-4 py-2.5">
              <p className="font-display text-sm font-bold text-ink">Notifications</p>
              {unread > 0 && (
                <button onClick={() => api.markAllNotificationsRead(profile)} className="text-[11px] font-bold text-signal hover:text-signal-deep">
                  Tout marquer lu
                </button>
              )}
            </header>
            <div className="max-h-80 overflow-y-auto">
              {notifications.length === 0 && (
                <p className="px-4 py-8 text-center text-xs text-ink-3">Aucune notification. Les alertes (saisie manquante, objectif à risque, tendance) apparaîtront ici.</p>
              )}
              {notifications.map((n) => {
                const meta = NOTIF_META[n.type] ?? NOTIF_META.info;
                return (
                  <button
                    key={n.id}
                    onClick={() => api.markNotificationRead(profile, n.id)}
                    className={cx('block w-full border-b border-line-soft px-4 py-3 text-left transition-colors hover:bg-line-soft/50', !n.is_read && 'bg-signal-soft/30')}
                  >
                    <div className="flex items-center gap-2">
                      <Chip className={meta.chip}>{meta.label}</Chip>
                      {!n.is_read && <span className="h-1.5 w-1.5 rounded-full bg-signal" />}
                      <span className="ml-auto text-[10px] text-ink-3">{fmtDateTime(n.created_at)}</span>
                    </div>
                    <p className="mt-1.5 text-[13px] font-semibold leading-snug text-ink">{n.title}</p>
                    {n.message && <p className="mt-0.5 text-xs leading-relaxed text-ink-3">{n.message}</p>}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function AppShell({ profile, route, onNavigate, onLogout, children }: {
  profile: Profile;
  route: RouteKey;
  onNavigate: (r: RouteKey) => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const toast = useToast();
  const meta = ROLE_META[profile.role];

  const handleReset = () => {
    resetDB();
    setMenuOpen(false);
    toast.push({ title: 'Données de démonstration réinitialisées', message: 'Le jeu de données seed a été régénéré.', variant: 'info' });
  };

  return (
    <div className="ambient-bg flex min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 lg:block">
        <SidebarContent profile={profile} route={route} onNavigate={onNavigate} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="anim-fade absolute inset-0 bg-ink/60" onClick={() => setMobileOpen(false)} />
          <aside className="anim-slide absolute inset-y-0 left-0 w-64 shadow-pop">
            <SidebarContent profile={profile} route={route} onNavigate={onNavigate} onClose={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
        <header className="sticky top-0 z-20 border-b border-line bg-paper/85 backdrop-blur-md">
          <div className="flex h-14 items-center gap-3 px-4 lg:px-6">
            <button onClick={() => setMobileOpen(true)} className="rounded-md border border-line bg-card p-2 text-ink-2 lg:hidden" aria-label="Ouvrir le menu">
              <Menu size={16} />
            </button>
            <div className="min-w-0">
              <h1 className="font-display truncate text-[17px] font-black tracking-tight text-ink">{pageTitle(profile, route)}</h1>
            </div>
            <div className="mx-2 hidden h-6 w-px bg-line sm:block" />
            <ChainBreadcrumb profile={profile} />

            <div className="ml-auto flex items-center gap-2">
              <Chip className={cx(meta.badge, 'hidden sm:inline-flex')}>{meta.short}</Chip>
              <NotificationBell profile={profile} />
              <div className="relative">
                <button
                  onClick={() => setMenuOpen((v) => !v)}
                  className="flex h-9 items-center gap-2 rounded-md border border-line bg-card px-2.5 text-[13px] font-semibold text-ink-2 transition-colors hover:border-ink-3"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-[10px] font-black text-paper">
                    {profile.full_name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}
                  </span>
                  <span className="hidden max-w-28 truncate sm:block">{profile.full_name}</span>
                </button>
                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                    <div className="anim-rise absolute right-0 z-40 mt-2 w-56 rounded-lg border border-line bg-card py-1 shadow-pop">
                      <div className="border-b border-line-soft px-3.5 py-2.5">
                        <p className="text-[13px] font-bold text-ink">{profile.full_name}</p>
                        <p className="text-[11px] text-ink-3">{profile.email}</p>
                      </div>
                      <button onClick={handleReset} className="flex w-full items-center gap-2 px-3.5 py-2 text-[13px] font-medium text-ink-2 transition-colors hover:bg-line-soft/60 hover:text-ink">
                        <RefreshCw size={14} /> Réinitialiser la démo
                      </button>
                      <button onClick={onLogout} className="flex w-full items-center gap-2 px-3.5 py-2 text-[13px] font-medium text-bad transition-colors hover:bg-bad-soft/50">
                        <LogOut size={14} /> Se déconnecter
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-5 lg:px-6">{children}</main>

        <footer className="border-t border-line-soft px-4 py-3 text-[11px] text-ink-3 lg:px-6">
          PERFManager · Orange Côte d’Ivoire — 4 rôles, isolation RLS par périmètre · Données de démonstration
        </footer>
      </div>
    </div>
  );
}
