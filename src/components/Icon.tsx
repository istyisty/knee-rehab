/** One stroke icon set, so weight and corner style match across the app. */
const PATHS = {
  today: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /><circle cx="12" cy="15" r="1.6" fill="currentColor" stroke="none" /></>,
  log: <><path d="M12 7.5V12l3 2" /><path d="M3.6 10.5A8.6 8.6 0 1 1 3.5 13.6" /><path d="M3 5.6v5h5" /></>,
  workouts: <path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" />,
  progress: <path d="M4 17.5 9.5 12l3.5 3.5L20 8.5M15 8h5v5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  down: <path d="m6 9 6 6 6-6" />,
  up: <path d="m6 15 6-6 6 6" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  check: <path d="M5 12.5 10 17.5 19 7" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5V12l3 2" /></>,
  more: <g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></g>,
  settings: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2.2" /><circle cx="9" cy="17" r="2.2" /></>,
  run: <><circle cx="14.5" cy="4.5" r="1.9" /><path d="M12.8 8.4 9.5 10.7l1.9 3.1-1.2 5.6M11.4 13.8l3.6 1.4 1.5 4.2M12.8 8.4l3.4-.6 2.3 3.2 2.3.5M9.5 10.7 6.4 11l-1.3 2.6" /></>,
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4ZM13 7l4 4" />,
  alert: <><circle cx="12" cy="12" r="9.5" /><path d="M12 7v6M12 16.5h.01" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, className = 'h-6 w-6', weight = 2 }: { name: IconName; className?: string; weight?: number }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={weight}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>
  )
}
