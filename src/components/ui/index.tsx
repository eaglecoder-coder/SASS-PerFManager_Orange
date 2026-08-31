import {
  createContext, forwardRef, useCallback, useContext, useEffect, useMemo, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode,
  type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import type { KpiStatus } from '../../types';

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/* ---------------- Button ---------------- */
type ButtonVariant = 'primary' | 'signal' | 'outline' | 'ghost' | 'danger' | 'subtle';
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  loading?: boolean;
}

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-paper hover:bg-navy-3 active:scale-[0.98]',
  signal: 'bg-signal text-white hover:bg-signal-deep active:scale-[0.98] shadow-sm',
  outline: 'border border-line bg-card text-ink hover:border-ink-3 hover:bg-line-soft/60 active:scale-[0.98]',
  ghost: 'text-ink-2 hover:bg-line-soft/70 hover:text-ink active:scale-[0.98]',
  danger: 'bg-bad text-white hover:bg-[#b02a2a] active:scale-[0.98]',
  subtle: 'bg-line-soft text-ink-2 hover:bg-line hover:text-ink active:scale-[0.98]',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading = false, className, children, disabled, ...rest }, ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:opacity-50 disabled:pointer-events-none',
        size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-10 px-4 text-sm',
        buttonVariants[variant],
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 size={15} className="animate-spin" />}
      {children}
    </button>
  );
});

/* ---------------- Card ---------------- */
export function Card({ title, subtitle, actions, children, className, bodyClassName }: {
  title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string;
}) {
  return (
    <section className={cx('rounded-lg border border-line bg-card shadow-card', className)}>
      {(title || actions) && (
        <header className="flex items-start justify-between gap-3 border-b border-line-soft px-4 py-3">
          <div>
            <h3 className="font-display text-[15px] font-bold tracking-tight text-ink">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-ink-3">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cx('p-4', bodyClassName)}>{children}</div>
    </section>
  );
}

/* ---------------- Chip / Badge ---------------- */
export function Chip({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide', className)}>
      {children}
    </span>
  );
}

const statusChip: Record<KpiStatus, string> = {
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  bad: 'bg-bad-soft text-bad',
  none: 'bg-line-soft text-ink-3',
};

export function StatusChip({ status, label }: { status: KpiStatus; label: string }) {
  return <Chip className={statusChip[status]}>{label}</Chip>;
}

/* ---------------- Form fields ---------------- */
export function Field({ label, error, hint, required, children, className }: {
  label: string; error?: string; hint?: string; required?: boolean; children: ReactNode; className?: string;
}) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 flex items-baseline justify-between text-[13px] font-semibold text-ink-2">
        <span>{label}{required && <span className="ml-0.5 text-signal">*</span>}</span>
        {hint && <span className="text-[11px] font-normal text-ink-3">{hint}</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs font-medium text-bad">{error}</span>}
    </label>
  );
}

const inputBase = 'w-full rounded-md border border-line bg-card px-3 text-sm text-ink placeholder:text-ink-3/70 transition-colors focus:border-signal focus:outline-none focus:ring-2 focus:ring-signal/25 disabled:bg-line-soft/50 disabled:text-ink-3';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cx(inputBase, 'h-10', className)} {...rest} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cx(inputBase, 'h-10 appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%235d6f88%27 stroke-width=%272.5%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E")] bg-[position:right_10px_center] bg-no-repeat pr-8', className)} {...rest}>
      {children}
    </select>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cx(inputBase, 'min-h-[80px] py-2', className)} {...rest} />;
});

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 text-sm font-medium text-ink-2"
      aria-pressed={checked}
    >
      <span className={cx('relative h-5 w-9 rounded-full transition-colors duration-200', checked ? 'bg-ok' : 'bg-line')}>
        <span className={cx('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform duration-200', checked ? 'translate-x-[18px]' : 'translate-x-0.5')} />
      </span>
      {label}
    </button>
  );
}

/* ---------------- Segmented control ---------------- */
export function Segmented<T extends string>({ options, value, onChange, size = 'md' }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; size?: 'sm' | 'md';
}) {
  return (
    <div className={cx('inline-flex rounded-md border border-line bg-line-soft/60 p-0.5', size === 'sm' ? 'h-8' : 'h-10')}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cx(
            'rounded px-3 text-[13px] font-semibold transition-all duration-150',
            value === opt.value ? 'bg-card text-ink shadow-sm' : 'text-ink-3 hover:text-ink-2',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Modal ---------------- */
export function Modal({ open, onClose, title, subtitle, children, footer, width = 'max-w-xl' }: {
  open: boolean; onClose: () => void; title: string; subtitle?: string; children: ReactNode; footer?: ReactNode; width?: string;
}) {
  useEffect(() => {
    if (!open) return undefined;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="anim-fade fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/50 p-4 pt-[8vh] backdrop-blur-[2px]" onMouseDown={onClose}>
      <div
        className={cx('anim-rise w-full rounded-lg border border-line bg-card shadow-pop', width)}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line-soft px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-ink-3">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded p-1 text-ink-3 transition-colors hover:bg-line-soft hover:text-ink" aria-label="Fermer">
            <X size={18} />
          </button>
        </header>
        <div className="max-h-[65vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="flex items-center justify-end gap-2 border-t border-line-soft px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
}

/* ---------------- Table ---------------- */
export function Table({ head, children, minWidth = 'min-w-[640px]' }: { head: ReactNode[]; children: ReactNode; minWidth?: string }) {
  return (
    <div className="overflow-x-auto rounded-md border border-line">
      <table className={cx('w-full border-collapse text-sm', minWidth)}>
        <thead>
          <tr className="border-b border-line bg-line-soft/70">
            {head.map((h, i) => (
              <th key={i} className="px-3 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider text-ink-3">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line-soft bg-card">{children}</tbody>
      </table>
    </div>
  );
}

export function Row({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <tr
      onClick={onClick}
      className={cx('transition-colors hover:bg-signal-soft/25', onClick && 'cursor-pointer', className)}
    >
      {children}
    </tr>
  );
}

/* ---------------- Progress ---------------- */
export function Progress({ rate, className }: { rate: number | null; className?: string }) {
  const clamped = rate === null ? 0 : Math.min(rate, 100);
  const color = rate === null ? 'bg-line' : rate >= 100 ? 'bg-ok' : rate >= 70 ? 'bg-warn' : 'bg-bad';
  return (
    <div className={cx('h-1.5 w-full overflow-hidden rounded-full bg-line-soft', className)}>
      <div className={cx('anim-bar h-full rounded-full', color)} style={{ width: `${clamped}%` }} />
    </div>
  );
}

/* ---------------- Empty state ---------------- */
export function EmptyState({ icon, title, hint, action }: { icon: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-line bg-line-soft/30 px-6 py-10 text-center">
      <div className="text-ink-3/70">{icon}</div>
      <p className="font-display text-sm font-bold text-ink-2">{title}</p>
      {hint && <p className="max-w-sm text-xs text-ink-3">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Spinner({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-ink-3">
      <Loader2 size={18} className="animate-spin" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

/* ---------------- Toasts ---------------- */
interface Toast { id: string; title: string; message?: string; variant: 'success' | 'error' | 'info' }
interface ToastContextValue { push: (t: Omit<Toast, 'id'>) => void }
const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev.slice(-3), { ...t, id }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 4500);
  }, []);

  const value = useMemo(() => ({ push }), [push]);

  const icons = {
    success: <CheckCircle2 size={17} className="text-ok" />,
    error: <AlertTriangle size={17} className="text-bad" />,
    info: <Info size={17} className="text-navy-3" />,
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="anim-slide pointer-events-auto flex items-start gap-2.5 rounded-md border border-line bg-card px-3.5 py-3 shadow-pop">
            <span className="mt-0.5 shrink-0">{icons[t.variant]}</span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-ink">{t.title}</p>
              {t.message && <p className="mt-0.5 text-xs leading-relaxed text-ink-3">{t.message}</p>}
            </div>
            <button onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))} className="ml-auto shrink-0 text-ink-3 hover:text-ink" aria-label="Fermer">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast doit être utilisé dans un ToastProvider');
  return ctx;
}
