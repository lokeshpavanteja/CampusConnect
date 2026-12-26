import type { BusStatus, IncidentSeverity, IncidentStatus, IncidentType } from '../types';

export function formatTimeAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export function formatClock(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export const BUS_STATUS_META: Record<
  BusStatus,
  { label: string; color: string; bg: string; dot: string; markerHex: string }
> = {
  running: {
    label: 'On Time',
    color: 'text-emerald-700 dark:text-emerald-300',
    bg: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-500/15 dark:border-emerald-500/30',
    dot: 'bg-emerald-500',
    markerHex: '#10b981',
  },
  delayed: {
    label: 'Delayed',
    color: 'text-amber-700 dark:text-amber-300',
    bg: 'bg-amber-50 border-amber-200 dark:bg-amber-500/15 dark:border-amber-500/30',
    dot: 'bg-amber-500',
    markerHex: '#f59e0b',
  },
  overcrowded: {
    label: 'Overcrowded',
    color: 'text-red-700 dark:text-red-300',
    bg: 'bg-red-50 border-red-200 dark:bg-red-500/15 dark:border-red-500/30',
    dot: 'bg-red-500',
    markerHex: '#ef4444',
  },
  breakdown: {
    label: 'Breakdown',
    color: 'text-rose-700 dark:text-rose-300',
    bg: 'bg-rose-50 border-rose-300 dark:bg-rose-500/20 dark:border-rose-500/40',
    dot: 'bg-rose-600',
    markerHex: '#be123c',
  },
  maintenance: {
    label: 'Maintenance',
    color: 'text-slate-700 dark:text-slate-300',
    bg: 'bg-slate-100 border-slate-300 dark:bg-slate-700/40 dark:border-slate-600',
    dot: 'bg-slate-500',
    markerHex: '#64748b',
  },
  inactive: {
    label: 'Inactive',
    color: 'text-slate-600 dark:text-slate-400',
    bg: 'bg-slate-100 border-slate-200 dark:bg-slate-800 dark:border-slate-700',
    dot: 'bg-slate-400',
    markerHex: '#94a3b8',
  },
  completed: {
    label: 'Completed',
    color: 'text-sky-700 dark:text-sky-300',
    bg: 'bg-sky-50 border-sky-200 dark:bg-sky-500/15 dark:border-sky-500/30',
    dot: 'bg-sky-500',
    markerHex: '#0ea5e9',
  },
};

export const SEVERITY_META: Record<IncidentSeverity, { label: string; className: string }> = {
  low: { label: 'Low', className: 'bg-slate-100 text-slate-700 dark:bg-slate-700/50 dark:text-slate-300' },
  medium: { label: 'Medium', className: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300' },
  high: { label: 'High', className: 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300' },
  critical: { label: 'Critical', className: 'bg-red-100 text-red-800 dark:bg-red-500/25 dark:text-red-200' },
};

export const INCIDENT_STATUS_META: Record<IncidentStatus, { label: string; className: string }> = {
  open: { label: 'Open', className: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30' },
  acknowledged: { label: 'Acknowledged', className: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30' },
  in_progress: { label: 'In Progress', className: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30' },
  resolved: { label: 'Resolved', className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30' },
};

export const INCIDENT_TYPE_LABEL: Record<IncidentType, string> = {
  traffic_delay: 'Traffic Delay',
  breakdown: 'Vehicle Breakdown',
  overcrowding: 'Overcrowding Alert',
  emergency_sos: 'Student SOS',
  driver_emergency: 'Driver Emergency',
  route_deviation: 'Route Deviation',
};

export const FEEDBACK_CATEGORY_LABELS = {
  overcrowding: 'Overcrowding',
  cleanliness: 'Cleanliness',
  driver_behaviour: 'Driver Behaviour',
  delays: 'Delays',
  route_issue: 'Route Issue',
  other: 'Other',
};

export function getOccupancyRatio(occupied: number, capacity: number, unavailable = 0): number {
  const usable = Math.max(1, capacity - unavailable);
  return Math.min(100, Math.round((occupied / usable) * 100));
}

export function getAvailableSeats(occupied: number, capacity: number, unavailable = 0): number {
  return Math.max(0, capacity - unavailable - occupied);
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
