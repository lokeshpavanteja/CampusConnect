import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export function ToastContainer() {
  const toasts = useAppStore((s) => s.toasts);
  const dismissToast = useAppStore((s) => s.dismissToast);

  return (
    <div
      className="fixed bottom-20 right-4 z-[90] flex flex-col gap-2 md:bottom-5 pointer-events-none max-w-sm w-full px-2 sm:px-0"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((t) => {
          const styles = {
            success: 'border-emerald-200 bg-white dark:bg-navy-900 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300',
            info: 'border-sky-200 bg-white dark:bg-navy-900 dark:border-sky-500/40 text-sky-700 dark:text-sky-300',
            warning: 'border-amber-200 bg-white dark:bg-navy-900 dark:border-amber-500/40 text-amber-700 dark:text-amber-300',
            error: 'border-red-200 bg-white dark:bg-navy-900 dark:border-red-500/40 text-red-700 dark:text-red-300',
          }[t.variant];

          const Icon = {
            success: CheckCircle2,
            info: Info,
            warning: AlertTriangle,
            error: AlertCircle,
          }[t.variant];

          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-elevated ${styles}`}
            >
              <Icon className="h-5 w-5 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-navy-900 dark:text-white">{t.title}</p>
                {t.description && (
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{t.description}</p>
                )}
              </div>
              <button
                onClick={() => dismissToast(t.id)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-navy-800"
                aria-label="Dismiss notification"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
