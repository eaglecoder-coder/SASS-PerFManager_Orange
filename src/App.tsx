import { useState } from 'react';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { useSettling } from './hooks/useData';
import { Spinner, ToastProvider } from './components/ui';
import { AppShell, NAV_BY_ROLE, type RouteKey } from './components/layout/AppShell';
import { LoginPage } from './features/auth/LoginPage';
import { RoleDashboard } from './features/dashboard/dashboards';
import { PerformancesPage } from './features/performances/PerformancesPage';
import { ObjectivesPage } from './features/objectives/ObjectivesPage';
import { PartnersPage, OutletsPage, UsersPage } from './features/admin/NetworkPages';
import { RegionsPage, IndicatorsPage, ScalesPage } from './features/admin/RegistryPages';
import { ActionPlansPage } from './features/action-plans/ActionPlansPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { AuditPage } from './features/audit/AuditPage';

function Splash() {
  return (
    <div className="ambient-bg flex min-h-screen flex-col items-center justify-center gap-4">
      <span className="relative flex h-14 w-14 items-center justify-center rounded-lg bg-signal shadow-[0_0_0_6px_rgba(241,110,0,0.15)]">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12h4l3-8 4 16 3-8h6" />
        </svg>
        <span className="absolute inset-0 rounded-lg bg-signal" style={{ animation: 'ping-dot 1.6s ease-out infinite' }} />
      </span>
      <p className="font-display text-sm font-black tracking-[0.2em] text-ink-3">PERFMANAGER</p>
    </div>
  );
}

function Root() {
  const { profile, booting, logout } = useAuth();
  const [route, setRoute] = useState<RouteKey>('dashboard');
  const viewKey = `${route}-${profile?.id ?? 'anon'}`;
  const settling = useSettling(viewKey);

  if (booting) return <Splash />;
  if (!profile) return <LoginPage />;

  const allowed = new Set<RouteKey>(NAV_BY_ROLE[profile.role].map((i) => i.key));
  const current: RouteKey = allowed.has(route) ? route : 'dashboard';

  const page = () => {
    switch (current) {
      case 'dashboard': return <RoleDashboard profile={profile} onNavigate={setRoute} />;
      case 'performances': return <PerformancesPage profile={profile} onNavigate={setRoute} />;
      case 'objectives': return <ObjectivesPage profile={profile} />;
      case 'partners': return <PartnersPage profile={profile} />;
      case 'outlets': return <OutletsPage profile={profile} />;
      case 'regions': return <RegionsPage profile={profile} />;
      case 'indicators': return <IndicatorsPage profile={profile} />;
      case 'scales': return <ScalesPage profile={profile} />;
      case 'users': return <UsersPage profile={profile} />;
      case 'action-plans': return <ActionPlansPage profile={profile} />;
      case 'reports': return <ReportsPage profile={profile} />;
      case 'audit': return <AuditPage profile={profile} />;
      default: return <RoleDashboard profile={profile} onNavigate={setRoute} />;
    }
  };

  return (
    <AppShell profile={profile} route={current} onNavigate={setRoute} onLogout={() => { logout(); setRoute('dashboard'); }}>
      <div key={viewKey} className="anim-fade">
        {settling ? <Spinner label="Chargement du périmètre…" /> : page()}
      </div>
    </AppShell>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Root />
      </AuthProvider>
    </ToastProvider>
  );
}
