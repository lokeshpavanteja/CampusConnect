import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, RotateCcw, Sparkles, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

const GUIDED_STAGES: Array<{ stage: number; title: string; role: string; desc: string }> = [
  { stage: 1, title: 'Student checks assigned bus', role: 'Student', desc: 'Ananya opens the dashboard to check CC-01 on Kakinada Express, ETA, and open seats.' },
  { stage: 2, title: 'Live map tracking', role: 'Student', desc: 'Simulated GPS marker moves smoothly along the Kakinada → Surampalem polyline.' },
  { stage: 3, title: 'Traffic delay detected', role: 'Intelligence', desc: 'CC-01 hits +14 min simulated delay; Smart ETA recalculates immediately.' },
  { stage: 4, title: 'Overcrowding predicted', role: 'Intelligence', desc: 'Occupancy climbs to 96%+ critical risk; system flags upcoming boarding stops.' },
  { stage: 5, title: 'Alternative bus recommended', role: 'Student', desc: 'Multi-factor ranker suggests CC-09 with open seats and lower delay.' },
  { stage: 6, title: 'Transfer request submitted', role: 'Student', desc: 'Student requests a transfer from CC-01 to CC-09, visible in Admin queue.' },
  { stage: 7, title: 'Admin approves transfer', role: 'Admin', desc: 'Transport administrator reviews pending transfers in the control center.' },
  { stage: 8, title: 'Driver QR boarding check', role: 'Driver', desc: 'Driver on CC-09 verifies demo student 25B11CS001 using simulated QR scan.' },
  { stage: 9, title: 'Occupancy & assignment synced', role: 'Student', desc: 'Seat counts, notifications, and student assignment update across all roles.' },
  { stage: 10, title: 'Optimization & analytics', role: 'Admin', desc: 'Admin reviews nearest-neighbour route savings and 30-day synthetic analytics.' },
];

export function GuidedDemoBar({ onNavigateTab }: { onNavigateTab?: (tab: string) => void }) {
  const guidedDemo = useAppStore((s) => s.guidedDemo);
  const next = useAppStore((s) => s.nextGuidedStage);
  const prev = useAppStore((s) => s.prevGuidedStage);
  const restart = useAppStore((s) => s.startGuidedDemo);
  const exit = useAppStore((s) => s.exitGuidedDemo);

  const info = GUIDED_STAGES.find((g) => g.stage === guidedDemo.stage) ?? GUIDED_STAGES[0];

  const handleNext = () => {
    const targetStage = Math.min(10, guidedDemo.stage + 1);
    next();
    if (onNavigateTab) {
      if (targetStage === 2) onNavigateTab('tracking');
      else if (targetStage === 5 || targetStage === 6) onNavigateTab('recommendations');
      else if (targetStage === 7) onNavigateTab('students');
      else if (targetStage === 8) onNavigateTab('overview');
      else if (targetStage === 9) onNavigateTab('overview');
      else if (targetStage === 10) onNavigateTab('analytics');
    }
  };

  return (
    <AnimatePresence>
      {guidedDemo.active && (
        <motion.div
          initial={{ y: -24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -24, opacity: 0 }}
          className="sticky top-[57px] z-30 border-b border-sky-400/40 bg-navy-900 text-white shadow-md"
        >
          <div className="mx-auto flex flex-col gap-2.5 px-4 py-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-sky-500/20 px-2 py-1 text-[11px] font-bold text-sky-300 border border-sky-400/30">
                <Sparkles className="h-3 w-3" />
                Stage {info.stage}/10
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span>{info.title}</span>
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-sky-200">
                    {info.role}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 truncate max-w-2xl">{info.desc}</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="hidden sm:flex items-center gap-1 mr-2">
                {GUIDED_STAGES.map((g) => (
                  <span
                    key={g.stage}
                    className={`h-1.5 w-3 rounded-full transition ${
                      g.stage < guidedDemo.stage
                        ? 'bg-emerald-400'
                        : g.stage === guidedDemo.stage
                        ? 'bg-sky-400 w-5'
                        : 'bg-white/20'
                    }`}
                  />
                ))}
              </div>
              <button
                onClick={prev}
                disabled={guidedDemo.stage <= 1}
                className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-semibold hover:bg-white/20 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button
                onClick={handleNext}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1 text-xs font-bold text-navy-950 hover:bg-sky-400"
              >
                {guidedDemo.stage === 10 ? 'Finish' : 'Next'} <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={restart}
                className="rounded-lg border border-white/20 p-1 text-slate-300 hover:bg-white/10 hover:text-white"
                title="Restart Guided Demo"
                aria-label="Restart Guided Demo"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={exit}
                className="rounded-lg border border-white/20 p-1 text-slate-300 hover:bg-red-500/30 hover:text-white"
                title="Exit Guided Demo"
                aria-label="Exit Guided Demo"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
