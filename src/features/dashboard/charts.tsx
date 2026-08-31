import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ReferenceLine,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import type { KpiStatus } from '../../types';
import { fmtNum, fmtPct } from '../../lib/format';

export const CHART_COLORS = {
  signal: '#f16e00',
  ink: '#0d1b2e',
  ok: '#0d8f63',
  warn: '#d97706',
  bad: '#cf3434',
  grid: '#e7ecf4',
  axis: '#8b9ab1',
};

export const STATUS_HEX: Record<KpiStatus, string> = {
  ok: CHART_COLORS.ok,
  warn: CHART_COLORS.warn,
  bad: CHART_COLORS.bad,
  none: '#94a3b8',
};

const tooltipStyle = {
  backgroundColor: '#0d1b2e',
  border: 'none',
  borderRadius: 8,
  fontSize: 12,
  color: '#eef1f6',
  boxShadow: '0 8px 24px rgba(13,27,46,0.35)',
} as const;

export function KpiTrendChart({ data, unit, color = CHART_COLORS.signal }: {
  data: { date: string; value: number; target?: number | null }[];
  unit: string;
  color?: string;
}) {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
          <defs>
            <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis dataKey="date" tick={{ fontSize: 11, fill: CHART_COLORS.axis }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={28} />
          <YAxis tick={{ fontSize: 11, fill: CHART_COLORS.axis }} tickLine={false} axisLine={false} width={54} tickFormatter={(v: number) => fmtNum(v)} />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={{ color: '#94a3b8', fontWeight: 600 }}
            formatter={(value: number | string, name: string) => [`${fmtNum(Number(value))} ${unit}`, name === 'value' ? 'Réalisé' : 'Objectif / jour']}
          />
          <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2.2} fill="url(#trendFill)" dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />
          {data.some((d) => d.target !== null && d.target !== undefined) && (
            <Area type="monotone" dataKey="target" stroke={CHART_COLORS.ink} strokeWidth={1.4} strokeDasharray="5 4" fill="none" dot={false} />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RateBarChart({ data }: { data: { name: string; rate: number | null; status: KpiStatus }[] }) {
  const clean = data.map((d) => ({ ...d, rate: d.rate === null ? 0 : Math.round(d.rate * 10) / 10 }));
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={clean} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 10, fill: CHART_COLORS.axis }} tickLine={false} axisLine={false} interval={0} angle={-18} height={52} textAnchor="end" />
          <YAxis tick={{ fontSize: 11, fill: CHART_COLORS.axis }} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v}%`} />
          <Tooltip
            contentStyle={tooltipStyle}
            cursor={{ fill: 'rgba(13,27,46,0.05)' }}
            formatter={(value: number | string) => [fmtPct(Number(value)), 'Taux de réalisation']}
          />
          <ReferenceLine y={100} stroke={CHART_COLORS.ink} strokeDasharray="4 4" strokeOpacity={0.5} />
          <Bar dataKey="rate" radius={[3, 3, 0, 0]} maxBarSize={34}>
            {clean.map((d, i) => (
              <Cell key={i} fill={STATUS_HEX[d.status]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RankingBars({ items, unit }: {
  items: { label: string; sub?: string; value: number; rate: number | null; status: KpiStatus }[];
  unit: string;
}) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="space-y-3">
      {items.map((item, i) => (
        <li key={item.label} className="anim-rise group" style={{ animationDelay: `${i * 60}ms` }}>
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="font-mono tabular w-5 shrink-0 text-[11px] font-bold text-ink-3">{String(i + 1).padStart(2, '0')}</span>
              <span className="truncate text-[13px] font-semibold text-ink group-hover:text-signal-deep">{item.label}</span>
              {item.sub && <span className="hidden truncate text-[11px] text-ink-3 sm:block">{item.sub}</span>}
            </div>
            <div className="flex shrink-0 items-baseline gap-2">
              <span className="font-mono tabular text-[13px] font-bold text-ink">{fmtNum(item.value)} <span className="text-[10px] font-medium text-ink-3">{unit}</span></span>
              {item.rate !== null && (
                <span className="font-mono tabular w-14 text-right text-[11px] font-bold" style={{ color: STATUS_HEX[item.status] }}>
                  {fmtPct(item.rate)}
                </span>
              )}
            </div>
          </div>
          <div className="ml-7 h-2 overflow-hidden rounded-full bg-line-soft">
            <div
              className="anim-bar h-full rounded-full transition-all duration-300 group-hover:brightness-110"
              style={{ width: `${(item.value / max) * 100}%`, backgroundColor: STATUS_HEX[item.rate === null ? 'none' : item.status], animationDelay: `${i * 60}ms` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
