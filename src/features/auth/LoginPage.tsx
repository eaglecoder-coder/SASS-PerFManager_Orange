import { useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, KeyRound, Radio, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useDB } from '../../hooks/useData';
import { aggregate, ApiError } from '../../lib/api';
import { addDaysISO, fmtCompact, todayISO } from '../../lib/format';
import { DEMO_PASSWORD, ROLE_META } from '../../constants';
import { Button, cx, Field, Input } from '../../components/ui';

const DEMO_ACCOUNTS = [
  { email: 'admin@orange.ci', role: 'ORANGE_ADMIN' as const },
  { email: 'regional.abj@orange.ci', role: 'ORANGE_REGIONAL' as const },
  { email: 'admin@agd.ci', role: 'PARTNER_ADMIN' as const },
  { email: 'manager.marcory@agd.ci', role: 'AGENCY_MANAGER' as const },
];

export function LoginPage() {
  const { login } = useAuth();
  const db = useDB();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const tickerItems = useMemo(() => {
    const yesterday = addDaysISO(todayISO(), -1);
    return db.indicators
      .filter((i) => i.is_active)
      .map((i) => {
        const value = aggregate(db, db.outlets.map((o) => o.id), i.id, yesterday, yesterday);
        return { code: i.code, name: i.name, unit: i.unit, value };
      });
  }, [db]);

  const activeOutlets = db.outlets.filter((o) => o.is_active).length;
  const activePartners = db.partners.filter((p) => p.is_active).length;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    window.setTimeout(() => {
      try {
        login(email, password);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Erreur inattendue lors de la connexion.');
        setLoading(false);
      }
    }, 450);
  };

  const quickLogin = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
    setError(null);
    setLoading(true);
    window.setTimeout(() => {
      try {
        login(demoEmail, DEMO_PASSWORD);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Erreur inattendue.');
        setLoading(false);
      }
    }, 450);
  };

  return (
    <div className="ambient-bg flex min-h-screen">
      {/* Panneau réseau */}
      <aside className="sidebar-texture relative hidden w-[46%] flex-col justify-between overflow-hidden p-10 lg:flex">
        <div className="pointer-events-none absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)', backgroundSize: '40px 40px' }} />

        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-md bg-signal shadow-[0_0_0_5px_rgba(241,110,0,0.15)]">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 12h4l3-8 4 16 3-8h6" />
              </svg>
            </span>
            <div>
              <p className="font-display text-xl font-black tracking-tight text-white">PERF<span className="text-signal">Manager</span></p>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40">Orange Côte d’Ivoire</p>
            </div>
          </div>

          <h2 className="font-display mt-14 max-w-md text-[42px] font-black leading-[1.05] tracking-tight text-white">
            La performance du réseau de distribution, <span className="text-signal">en continu.</span>
          </h2>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/60">
            Objectifs, saisies quotidiennes, écarts, commissions et plans d’action —
            du point de vente jusqu’à la direction nationale, chaque rôle voit exactement son périmètre. Rien d’autre.
          </p>

          <div className="mt-8 flex gap-8">
            <div>
              <p className="font-display text-3xl font-black text-white">{activePartners}</p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-widest text-white/40">Partenaires</p>
            </div>
            <div>
              <p className="font-display text-3xl font-black text-white">{activeOutlets}</p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-widest text-white/40">Points de vente</p>
            </div>
            <div>
              <p className="font-display text-3xl font-black text-white">10</p>
              <p className="mt-1 text-[11px] font-semibold uppercase tracking-widest text-white/40">KPI suivis / jour</p>
            </div>
          </div>
        </div>

        <div className="relative">
          <div className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-white/40">
            <Radio size={13} className="text-signal" />
            Pulsations réseau · consolidé hier
            <span className="relative ml-1 flex h-2 w-2">
              <span className="absolute h-2 w-2 rounded-full bg-signal" style={{ animation: 'ping-dot 1.8s ease-out infinite' }} />
              <span className="h-2 w-2 rounded-full bg-signal" />
            </span>
          </div>
        </div>
        <div className="relative -mx-10 overflow-hidden border-t border-white/10 pt-4 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
          <div className="anim-ticker flex w-max gap-3">
            {[...tickerItems, ...tickerItems].map((item, i) => (
              <div key={i} className="flex items-center gap-2.5 rounded-md border border-white/10 bg-white/5 px-3.5 py-2">
                <span className="text-[11px] font-bold tracking-wide text-white/45">{item.code}</span>
                <span className="font-mono tabular text-[13px] font-semibold text-white">{fmtCompact(item.value)}</span>
                <span className="text-[10px] text-white/35">{item.unit}</span>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Formulaire */}
      <main className="flex flex-1 items-center justify-center px-5 py-10">
        <div className="anim-rise w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <p className="font-display text-2xl font-black tracking-tight text-ink">PERF<span className="text-signal">Manager</span></p>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-3">Orange Côte d’Ivoire</p>
          </div>

          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-signal">Accès sécurisé</p>
          <h1 className="font-display mt-2 text-[28px] font-black tracking-tight text-ink">Connexion à la plateforme</h1>
          <p className="mt-1.5 text-sm text-ink-3">Votre rôle détermine votre périmètre de données — appliqué en base, pas dans l’interface.</p>

          <form onSubmit={submit} className="mt-7 rounded-lg border border-line bg-card p-5 shadow-card">
            <div className="space-y-4">
              <Field label="Email professionnel" required>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="prenom.nom@orange.ci"
                  autoComplete="username"
                  required
                />
              </Field>
              <Field label="Mot de passe" required hint="Démo : Demo1234!">
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                />
              </Field>
            </div>

            {error && (
              <div className="anim-rise mt-4 flex items-start gap-2 rounded-md border border-bad/30 bg-bad-soft px-3 py-2.5 text-[13px] font-medium text-bad">
                <ShieldCheck size={15} className="mt-0.5 shrink-0" />
                {error}
              </div>
            )}

            <Button type="submit" variant="signal" className="mt-5 w-full" loading={loading}>
              Se connecter <ArrowRight size={15} />
            </Button>
          </form>

          <div className="mt-6">
            <p className="mb-2.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-3">
              <KeyRound size={12} /> Explorer les 4 niveaux de rôle
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const meta = ROLE_META[acc.role];
                return (
                  <button
                    key={acc.email}
                    onClick={() => quickLogin(acc.email)}
                    disabled={loading}
                    className="group flex items-center gap-2.5 rounded-md border border-line bg-card px-3 py-2.5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-signal hover:shadow-card disabled:opacity-60"
                  >
                    <span className={cx('h-2 w-2 shrink-0 rounded-full', meta.dot)} />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-bold text-ink">{meta.short}</span>
                      <span className="block truncate text-[11px] text-ink-3">{acc.email}</span>
                    </span>
                    <ArrowRight size={13} className="ml-auto shrink-0 text-ink-3 transition-all group-hover:translate-x-0.5 group-hover:text-signal" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
