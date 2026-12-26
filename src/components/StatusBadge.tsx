import type { BusStatus } from '../types';
import { BUS_STATUS_META } from '../utils/format';

export function BusStatusBadge({ status, size = 'sm' }: { status: BusStatus; size?: 'xs' | 'sm' }) {
  const meta = BUS_STATUS_META[status];
  return (
    <span
      className={`badge ${meta.bg} ${meta.color} ${size === 'xs' ? 'px-2 py-0 text-[10px]' : ''}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot} ${status === 'breakdown' ? 'animate-pulse' : ''}`} />
      {meta.label}
    </span>
  );
}

export function OccupancyBar({ pct, showLabel = true }: { pct: number; showLabel?: boolean }) {
  const color =
    pct >= 93
      ? 'bg-red-500'
      : pct >= 78
      ? 'bg-amber-500'
      : 'bg-emerald-500';
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-navy-700">
        <div
          className={`h-full rounded-full transition-all duration-300 ${color}`}
          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        />
      </div>
      {showLabel && <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">{pct}%</span>}
    </div>
  );
}

export function SimulatedTag({ label = 'Simulated' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300">
      <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
      {label}
    </span>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = 'blue',
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'blue' | 'green' | 'amber' | 'red' | 'cyan' | 'slate';
}) {
  const toneMap = {
    blue: 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300',
    green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
    red: 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300',
    cyan: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300',
    slate: 'bg-slate-100 text-slate-600 dark:bg-slate-700/50 dark:text-slate-300',
  };

  return (
    <div className="card p-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">{label}</p>
        <p className="mt-1 text-2xl font-bold tracking-tight text-navy-900 dark:text-white tabular-nums">
          {value}
        </p>
        {sublabel && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">{sublabel}</p>}
      </div>
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneMap[tone]}`}>
        <Icon className="h-5 w-5" />
      </div>
    </div>
  );
}
