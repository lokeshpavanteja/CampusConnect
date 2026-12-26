import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Clock,
  FastForward,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Route as RouteIcon,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import { useAppStore, type DemoScenarioId } from '../../store/useAppStore';

const SCENARIOS: Array<{
  id: DemoScenarioId;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
}> = [
  { id: 'start_normal', title: 'Start Normal Journey', desc: 'Resume all corridors at 1.0x traffic', icon: Play, tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-300' },
  { id: 'traffic_congestion', title: 'Simulate Traffic Congestion', desc: 'Global 1.75x highway delay multiplier', icon: Activity, tone: 'text-amber-600 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-300' },
  { id: 'bus_delay', title: 'Simulate Bus Delay', desc: 'CC-01 delayed +14 min near Bhanugudi', icon: Clock, tone: 'text-orange-600 bg-orange-50 dark:bg-orange-500/15 dark:text-orange-300' },
  { id: 'overcrowding', title: 'Simulate Overcrowding', desc: 'Push CC-01 occupancy to 96%+ critical', icon: Users, tone: 'text-red-600 bg-red-50 dark:bg-red-500/15 dark:text-red-300' },
  { id: 'breakdown', title: 'Simulate Vehicle Breakdown', desc: 'Halt CC-01 & alert admin/students', icon: AlertOctagon, tone: 'text-rose-700 bg-rose-50 dark:bg-rose-500/20 dark:text-rose-300' },
  { id: 'student_sos', title: 'Trigger Simulated SOS', desc: 'Demo emergency alert with GPS coords', icon: ShieldAlert, tone: 'text-red-700 bg-red-100 dark:bg-red-500/25 dark:text-red-200' },
  { id: 'generate_alt', title: 'Alternative Bus Suggestion', desc: 'Compute top ranked backup corridor', icon: Navigation, tone: 'text-sky-600 bg-sky-50 dark:bg-sky-500/15 dark:text-sky-300' },
  { id: 'route_optimization', title: 'Demonstrate Route Optimization', desc: 'Apply nearest-neighbour stop ordering', icon: RouteIcon, tone: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 dark:text-indigo-300' },
  { id: 'peak_hour', title: 'Simulate Peak-Hour Demand', desc: 'Boost demand forecast +25% & charts', icon: TrendingUp, tone: 'text-purple-600 bg-purple-50 dark:bg-purple-500/15 dark:text-purple-300' },
  { id: 'reset_demo', title: 'Reset Entire Demo', desc: 'Restore original seeded dataset', icon: RotateCcw, tone: 'text-slate-700 bg-slate-100 dark:bg-slate-700/50 dark:text-slate-200' },
];

export function DemoControlPanel() {
  const open = useAppStore((s) => s.demoPanelOpen);
  const setOpen = useAppStore((s) => s.setDemoPanelOpen);
  const simulation = useAppStore((s) => s.simulation);
  const setRunning = useAppStore((s) => s.setSimulationRunning);
  const setSpeed = useAppStore((s) => s.setSimulationSpeed);
  const runScenario = useAppStore((s) => s.runScenario);
  const startGuidedDemo = useAppStore((s) => s.startGuidedDemo);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-navy-950/45 backdrop-blur-[2px]"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-navy-700 px-5 py-4">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-navy-900 dark:text-white">
                  <Sparkles className="h-4 w-4 text-sky-500" />
                  Ideathon Demo Control Panel
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  One-click scenarios synchronized across all roles
                </p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-navy-800"
                aria-label="Close demo panel"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Simulation playback */}
              <div className="card-muted p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Simulation Playback
                  </span>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    Tick #{simulation.tickCount} • Traffic {simulation.trafficMultiplier.toFixed(2)}x
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setRunning(!simulation.running)}
                    className={simulation.running ? 'btn-secondary flex-1 py-2 text-xs' : 'btn-primary flex-1 py-2 text-xs'}
                  >
                    {simulation.running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {simulation.running ? 'Pause Live Feed' : 'Resume Live Feed'}
                  </button>
                  <div className="flex items-center rounded-xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-950 p-0.5">
                    {([1, 2, 4] as const).map((sp) => (
                      <button
                        key={sp}
                        onClick={() => setSpeed(sp)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                          simulation.speedMultiplier === sp
                            ? 'bg-sky-500 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800'
                        }`}
                      >
                        {sp}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Guided demo launcher */}
              <div className="rounded-2xl border border-sky-200 dark:border-sky-500/30 bg-gradient-to-br from-navy-900 to-navy-800 p-4 text-white">
                <div className="flex items-start gap-3">
                  <FastForward className="h-5 w-5 text-sky-400 mt-0.5 shrink-0" />
                  <div className="flex-1">
                    <h3 className="text-sm font-bold">10-Stage Guided Judge Demo</h3>
                    <p className="mt-1 text-xs text-slate-300">
                      Run a curated 2–3 minute end-to-end story: delay detection, overcrowding prediction, alternative bus, transfer approval, QR boarding & optimization.
                    </p>
                    <button
                      onClick={() => {
                        setOpen(false);
                        startGuidedDemo();
                      }}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-1.5 text-xs font-bold text-navy-950 hover:bg-sky-400 transition"
                    >
                      Launch Guided Demo
                    </button>
                  </div>
                </div>
              </div>

              {/* One-click scenario grid */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Live Scenarios
                </h3>
                <div className="grid gap-2">
                  {SCENARIOS.map((sc) => {
                    const Icon = sc.icon;
                    const active = simulation.lastScenario === sc.id;
                    return (
                      <button
                        key={sc.id}
                        onClick={() => runScenario(sc.id)}
                        className={`flex items-center gap-3 rounded-xl border p-3 text-left transition hover:border-sky-400 ${
                          active
                            ? 'border-sky-500 bg-sky-50/50 dark:bg-sky-500/10'
                            : 'border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-950/60'
                        }`}
                      >
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${sc.tone}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-navy-900 dark:text-white">{sc.title}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{sc.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-3 text-[11px] text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>All actions are simulated locally in React state + LocalStorage. No real alerts or emergency calls are made.</span>
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
