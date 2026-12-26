import { motion } from 'framer-motion';
import {
  ArrowRight,
  BrainCircuit,
  Bus,
  MapPin,
  Moon,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { BRANDING } from '../config/branding';
import { useAppStore } from '../store/useAppStore';

export function WelcomePage() {
  const navigate = useNavigate();
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const setRole = useAppStore((s) => s.setRole);
  const startGuidedDemo = useAppStore((s) => s.startGuidedDemo);
  const buses = useAppStore((s) => s.buses);
  const routes = useAppStore((s) => s.routes);
  const students = useAppStore((s) => s.students);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const enterRole = (role: 'student' | 'driver' | 'admin') => {
    setRole(role);
    navigate(`/${role}`);
  };

  const handleLaunchDemo = () => {
    startGuidedDemo();
    navigate('/student');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-200/80 dark:border-navy-800 bg-white/90 dark:bg-navy-900/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 h-16">
          <Logo />
          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 dark:bg-amber-500/15 dark:border-amber-500/30 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Interactive Demo Mode
            </span>
            <button
              onClick={toggleTheme}
              className="rounded-xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-800 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-navy-700"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1 mx-auto max-w-6xl w-full px-4 sm:px-6 py-10 sm:py-14 space-y-12">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="lg:col-span-7 space-y-6"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 dark:border-sky-500/30 dark:bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              Smart Campus Mobility Prototype • {BRANDING.institution}
            </span>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-navy-900 dark:text-white leading-[1.08]">
              {BRANDING.appName}
            </h1>
            <p className="text-lg sm:text-xl font-semibold text-sky-600 dark:text-sky-400">
              {BRANDING.tagline}
            </p>
            <p className="max-w-xl text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              An intelligent campus transportation platform connecting students, bus drivers, and transport administrators through live simulated tracking, seat availability, predictive crowding alerts, route optimization, and instant emergency response — running entirely in your browser.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button onClick={handleLaunchDemo} className="btn-primary px-6 py-3 text-sm">
                <Sparkles className="h-4 w-4" />
                Launch Demo (10-Stage Guided Tour)
                <ArrowRight className="h-4 w-4" />
              </button>
              <button onClick={() => enterRole('admin')} className="btn-secondary px-5 py-3 text-sm">
                Open Control Center
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-3 max-w-md">
              <div>
                <p className="text-2xl font-extrabold text-navy-900 dark:text-white tabular-nums">{buses.length}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">College Buses</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-navy-900 dark:text-white tabular-nums">{routes.length}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Regional Routes</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-navy-900 dark:text-white tabular-nums">{students.length}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Demo Students</p>
              </div>
            </div>
          </motion.div>

          {/* Compact Smart-City Visual Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35, delay: 0.08 }}
            className="lg:col-span-5"
          >
            <div className="rounded-3xl border border-navy-700/80 bg-navy-900 p-6 text-white shadow-elevated space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Live Corridor Snapshot
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Synced
                </span>
              </div>

              {/* Stylized SVG route schematic */}
              <svg viewBox="0 0 360 150" className="w-full rounded-2xl bg-navy-950/90 border border-white/10 p-2">
                <path d="M 30 115 Q 110 35, 190 78 T 325 60" fill="none" stroke="#0284c7" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M 45 35 Q 150 90, 230 50 T 325 60" fill="none" stroke="#10b981" strokeWidth="2.5" strokeDasharray="5 5" />
                <path d="M 85 130 Q 175 110, 250 85 T 325 60" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeDasharray="4 4" />
                <circle cx="30" cy="115" r="5" fill="#0b1530" stroke="#38bdf8" strokeWidth="2" />
                <circle cx="135" cy="60" r="9" fill="#10b981" stroke="#fff" strokeWidth="2" />
                <text x="135" y="63" textAnchor="middle" fontSize="7" fontWeight="800" fill="#fff">01</text>
                <circle cx="215" cy="56" r="8" fill="#f59e0b" stroke="#fff" strokeWidth="2" />
                <text x="215" y="59" textAnchor="middle" fontSize="7" fontWeight="800" fill="#fff">04</text>
                <rect x="311" y="46" width="28" height="28" rx="7" fill="#0b1530" stroke="#38bdf8" strokeWidth="2" />
                <text x="325" y="64" textAnchor="middle" fontSize="10" fontWeight="800" fill="#38bdf8">AU</text>
                <text x="22" y="135" fontSize="9" fill="#94a3b8">Kakinada</text>
                <text x="26" y="24" fontSize="9" fill="#94a3b8">Pithapuram</text>
                <text x="292" y="90" fontSize="9" fill="#38bdf8" fontWeight="700">Surampalem</text>
              </svg>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-white/5 border border-white/10 p-3 flex items-center gap-2.5">
                  <MapPin className="h-4 w-4 text-sky-400 shrink-0" />
                  <div>
                    <div className="font-semibold">Simulated GPS</div>
                    <div className="text-[11px] text-slate-400">OSM + Schematic</div>
                  </div>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3 flex items-center gap-2.5">
                  <BrainCircuit className="h-4 w-4 text-cyan-400 shrink-0" />
                  <div>
                    <div className="font-semibold">Smart AI Demo</div>
                    <div className="text-[11px] text-slate-400">Local Algorithms</div>
                  </div>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3 flex items-center gap-2.5">
                  <Bus className="h-4 w-4 text-emerald-400 shrink-0" />
                  <div>
                    <div className="font-semibold">Live Seat Map</div>
                    <div className="text-[11px] text-slate-400">Overbook Protected</div>
                  </div>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/10 p-3 flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="font-semibold">Safety & SOS</div>
                    <div className="text-[11px] text-slate-400">Cross-role Sync</div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Role selection cards */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-1">
            <div>
              <h2 className="text-xl font-bold text-navy-900 dark:text-white">Choose a Role to Explore</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No credentials required — switch seamlessly between all three dashboards anytime.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                role: 'student' as const,
                title: 'Student Access',
                desc: 'Track your bus live, check ETAs, reserve available seats, view alternative buses, chat with the bilingual assistant, submit feedback, or test simulated SOS.',
                icon: Users,
                accent: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300',
                cta: 'Open Student Dashboard',
              },
              {
                role: 'driver' as const,
                title: 'Driver Access',
                desc: 'Mobile-friendly cockpit with trip controls, stop check-ins, safe passenger counting, simulated QR boarding verification, delay and breakdown reporting.',
                icon: UserCheck,
                accent: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
                cta: 'Open Driver Dashboard',
              },
              {
                role: 'admin' as const,
                title: 'Transport Administrator',
                desc: 'Centralized fleet control center with live all-bus map, fleet & route CRUD, student transfers, predictive demand analytics, route optimization & incidents.',
                icon: Shield,
                accent: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300',
                cta: 'Open Admin Control Center',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.role}
                  onClick={() => enterRole(card.role)}
                  className="card group p-5 text-left transition hover:border-sky-400 hover:shadow-elevated flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${card.accent}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-navy-900 dark:text-white">{card.title}</h3>
                      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{card.desc}</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-600 dark:text-sky-400 group-hover:translate-x-0.5 transition">
                    {card.cta} <ArrowRight className="h-4 w-4" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Disclaimer strip */}
        <div className="card-muted p-4 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          <strong className="text-navy-900 dark:text-white">Simulated Prototype Notice:</strong> {BRANDING.demoDisclaimer}
        </div>
      </main>
    </div>
  );
}
