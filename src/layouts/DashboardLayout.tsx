import {
  Bell,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Moon,
  Pause,
  Play,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSession } from '../auth/session';
import { Logo } from '../components/Logo';
import { BRANDING } from '../config/branding';
import { DemoControlPanel } from '../features/simulation/DemoControlPanel';
import { GuidedDemoBar } from '../features/simulation/GuidedDemoBar';
import { useAppStore } from '../store/useAppStore';
import type { UserRole } from '../types';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface DashboardLayoutProps {
  role: UserRole;
  navItems: NavItem[];
  activeTab: string;
  onTabChange: (id: string) => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

const ROLE_OPTIONS: Array<{ id: UserRole; label: string; path: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'student', label: 'Student', path: '/student', icon: Users },
  { id: 'driver', label: 'Driver', path: '/driver', icon: UserCheck },
  { id: 'admin', label: 'Admin', path: '/admin', icon: Shield },
];

export function DashboardLayout({
  role,
  navItems,
  activeTab,
  onTabChange,
  title,
  subtitle,
  children,
}: DashboardLayoutProps) {
  const navigate = useNavigate();
  const session = useSession(s => s.session);
  const logout = useSession(s => s.logout);
  const [collapsed, setCollapsed] = useState(false);

  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const setRole = useAppStore((s) => s.setRole);
  const setDemoPanelOpen = useAppStore((s) => s.setDemoPanelOpen);
  const startGuidedDemo = useAppStore((s) => s.startGuidedDemo);
  const simulation = useAppStore((s) => s.simulation);
  const setRunning = useAppStore((s) => s.setSimulationRunning);
  const unreadCount = useAppStore(
    (s) => s.notifications.filter((n) => !n.read && n.targetRoles.includes(role)).length
  );

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const handleSwitchRole = (target: UserRole, path: string) => {
    setRole(target);
    navigate(path);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 border-r border-slate-200 dark:border-navy-800 bg-white dark:bg-navy-900 transition-all duration-200 sticky top-0 h-screen ${
          collapsed ? 'w-[72px]' : 'w-60'
        }`}
      >
        <div className="flex items-center justify-between px-4 h-[57px] border-b border-slate-200 dark:border-navy-800">
          <button onClick={() => navigate('/')} className="text-left focus:outline-none">
            <Logo compact={collapsed} />
          </button>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-navy-800"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-navy-900 text-white shadow-sm dark:bg-sky-500/20 dark:text-sky-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800'
                } ${collapsed ? 'justify-center px-2' : ''}`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate flex-1 text-left">{item.label}</span>}
                {!collapsed && item.badge !== undefined && item.badge > 0 && (
                  <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white leading-none">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar footer */}
        <div className="border-t border-slate-200 dark:border-navy-800 p-3 space-y-2">
          {!collapsed && session === 'demo' && (
            <button
              onClick={startGuidedDemo}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-500/20 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Guided Judge Demo
            </button>
          )}
          {!collapsed && (
            <p className="text-[10px] leading-relaxed text-slate-400 px-1">
              Demo Mode • Simulated telemetry & local storage only.
            </p>
          )}
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top header */}
        <header className="sticky top-0 z-40 flex h-[57px] items-center justify-between gap-2 border-b border-slate-200 dark:border-navy-800 bg-white/95 dark:bg-navy-900/95 px-3 sm:px-5 backdrop-blur">
          <div className="flex items-center gap-2.5 min-w-0">
            <button onClick={() => navigate('/')} className="md:hidden shrink-0">
              <Logo compact />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold tracking-tight text-navy-900 dark:text-white truncate">
                  {title}
                </h1>
                <span className="hidden lg:inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 dark:bg-amber-500/15 dark:border-amber-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Demo Mode
                </span>
              </div>
              {subtitle && (
                <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Role switcher */}
            <div className="flex items-center rounded-xl border border-slate-200 dark:border-navy-700 bg-slate-100 dark:bg-navy-950 p-0.5">
              {ROLE_OPTIONS.filter(opt => session === 'demo' || opt.id === role).map((opt) => {
                const active = role === opt.id;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    onClick={() => handleSwitchRole(opt.id, opt.path)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 sm:px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-white dark:bg-navy-800 text-navy-900 dark:text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400 hover:text-navy-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    <span className="hidden sm:inline">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <button aria-label="Log out" title="Log out" onClick={() => { useAppStore.getState().exitGuidedDemo(); logout(); navigate('/login', { replace: true }); }} className="rounded-xl p-2 text-slate-500 hover:text-red-500"><LogOut className="h-4 w-4" /></button>
            {/* Sim quick play/pause */}
            <button
              onClick={() => setRunning(!simulation.running)}
              className="hidden sm:inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-navy-700"
              title={simulation.running ? 'Pause live simulation' : 'Resume live simulation'}
              aria-label={simulation.running ? 'Pause live simulation' : 'Resume live simulation'}
            >
              {simulation.running ? <Pause className="h-4 w-4 text-emerald-500" /> : <Play className="h-4 w-4 text-amber-500" />}
            </button>

            {/* Demo Control Panel trigger */}
            <button
              onClick={() => setDemoPanelOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 dark:bg-sky-500 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white dark:text-navy-950 hover:bg-navy-800 dark:hover:bg-sky-400 transition"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Demo Controls</span>
            </button>

            {/* Notifications indicator */}
            {navItems.some((i) => i.id === 'notifications') && (
              <button
                onClick={() => onTabChange('notifications')}
                className="relative rounded-xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-navy-700"
                aria-label="Open notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
            )}

            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              className="rounded-xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-navy-700"
              aria-label="Toggle light and dark mode"
              title="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Guided Judge Demo banner */}
        <GuidedDemoBar onNavigateTab={onTabChange} />

        {/* Page body */}
        <main className="flex-1 p-3.5 sm:p-5 lg:p-6 pb-24 md:pb-6 max-w-[1440px] w-full mx-auto">
          {children}
          <footer className="mt-8 border-t border-slate-200/80 dark:border-navy-800 pt-4 text-[11px] text-slate-400 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <span>{BRANDING.appName} • {BRANDING.institution} • {BRANDING.regionNote}</span>
            <span>Simulated frontend-only prototype — no backend or real-time hardware GPS.</span>
          </footer>
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        className="fixed bottom-0 inset-x-0 z-40 flex md:hidden items-center justify-around border-t border-slate-200 dark:border-navy-800 bg-white/95 dark:bg-navy-900/95 px-1 py-1.5 backdrop-blur"
        aria-label="Mobile navigation"
      >
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`relative flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[10px] font-semibold transition ${
                active ? 'text-sky-600 dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="max-w-[56px] truncate">{item.label.split(' ')[0]}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="absolute right-1 top-0.5 h-2 w-2 rounded-full bg-red-500" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Ideathon Demo Control Drawer */}
      <DemoControlPanel />
    </div>
  );
}
