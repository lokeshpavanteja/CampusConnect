import { BRANDING } from '../config/branding';

interface LogoProps {
  compact?: boolean;
  lightText?: boolean;
}

export function Logo({ compact = false, lightText = false }: LogoProps) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-900 dark:bg-sky-500/20 border border-sky-400/30 shadow-sm">
        <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true">
          <path
            d="M7 11a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v9a2.5 2.5 0 0 1-2.5 2.5h-.8l1.3 2.5h-2.4l-1.3-2.5H12.7L11.4 25H9l1.3-2.5h-.8A2.5 2.5 0 0 1 7 20v-9Z"
            fill="#38bdf8"
          />
          <rect x="9.5" y="10" width="13" height="5.5" rx="1.2" fill="#0b1530" />
          <circle cx="11.5" cy="19" r="1.4" fill="#0b1530" />
          <circle cx="20.5" cy="19" r="1.4" fill="#0b1530" />
          <circle cx="26" cy="6" r="3" fill="#10b981" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className={`text-base font-bold tracking-tight ${lightText ? 'text-white' : 'text-navy-900 dark:text-white'}`}>
            {BRANDING.appName}
          </div>
          <div className={`text-[10px] font-medium uppercase tracking-wider ${lightText ? 'text-sky-300' : 'text-sky-600 dark:text-sky-400'}`}>
            {BRANDING.institution}
          </div>
        </div>
      )}
    </div>
  );
}
