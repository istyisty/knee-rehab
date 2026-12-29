import { useEffect, type ReactNode } from 'react'
import { Icon } from './Icon'

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted" role="status">
      <div className="h-8 w-8 rounded-full border-[3px] border-line border-t-ink animate-spin" />
      {label ? <p className="text-sm">{label}</p> : <span className="sr-only">Loading</span>}
    </div>
  )
}

export function Empty({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="card px-6 py-10 text-center">
      <h3 className="section">{title}</h3>
      {body && <p className="mt-2 text-sm text-muted leading-relaxed">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Sheet({ open, onClose, title, children, footer, className = '' }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode
  /** Stays put while the content scrolls, so the main action is never off screen. */
  footer?: ReactNode
  className?: string
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = before }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className={`fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center ${className}`}>
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title}
        className="relative w-full sm:max-w-md max-h-[90dvh] flex flex-col bg-surface rounded-t-[28px] sm:rounded-[28px] shadow-sheet animate-slideup overflow-hidden">
        <div className="flex items-center justify-between gap-3 pl-5 pr-3 pt-4 pb-2 shrink-0">
          <h2 className="display text-xl min-w-0">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="icon-btn bg-raised"><Icon name="close" className="h-5 w-5" /></button>
        </div>
        <div className={`px-5 pt-2 overflow-y-auto overscroll-contain ${footer ? 'pb-4' : 'pb-8'}`}>{children}</div>
        {footer && <div className="shrink-0 px-5 pt-3 pb-5 border-t border-line">{footer}</div>}
        <div className="pb-safe shrink-0" />
      </div>
    </div>
  )
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    planned: ['Planned', 'bg-raised text-muted'],
    in_progress: ['In progress', 'bg-warn-tint text-warn'],
    completed: ['Done', 'bg-good-tint text-good'],
    skipped: ['Skipped', 'bg-raised text-muted'],
    missed: ['Missed', 'bg-bad-tint text-bad'],
  }
  const [label, tone] = map[status] ?? map.planned
  return <span className={`chip shrink-0 ${tone}`}>{label}</span>
}

const STAR = 'M12 2.8l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.3l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8L12 2.8Z'

export function Stars({ value, onChange }: { value: number | null; onChange: (v: number) => void }) {
  return (
    <div className="flex justify-between gap-1">
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} type="button" onClick={() => onChange(n)}
          aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={value === n}
          className="flex-1 h-14 grid place-items-center rounded-xl active:scale-90 transition">
          <svg viewBox="0 0 24 24" className={`h-10 w-10 ${value != null && n <= value ? 'text-ink' : 'text-line'}`} fill="currentColor"><path d={STAR} /></svg>
        </button>
      ))}
    </div>
  )
}

/** Compact, read-only rating for lists. */
export function Rating({ value }: { value: number | null }) {
  if (value == null) return null
  return (
    <span className="inline-flex items-center gap-1 text-sm font-bold num shrink-0" aria-label={`Rated ${value} out of 5`}>
      {value}<svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d={STAR} /></svg>
    </span>
  )
}

/** A 0–10 (or 1–10) score. Colour follows the score only when low is good. */
export function Scale10({ value, onChange, from = 0, words, graded }: {
  value: number | null; onChange: (v: number) => void; from?: 0 | 1
  /** what the low and high ends mean */
  words: [string, string]; graded?: boolean
}) {
  const tone = (n: number) => !graded ? 'bg-ink text-ground'
    : n <= 2 ? 'plate-green bg-plate text-on-plate'
    : n <= 5 ? 'plate-yellow bg-plate text-on-plate' : 'plate-run bg-plate text-on-plate'
  const cells = Array.from({ length: 11 - from }, (_, i) => i + from)
  return (
    <div>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}>
        {cells.map(n => (
          <button key={n} type="button" onClick={() => onChange(n)} aria-pressed={value === n}
            className={`h-12 rounded-lg text-[15px] font-bold num transition active:scale-90 ${value === n ? tone(n) : 'bg-raised text-ink'}`}
          >{n}</button>
        ))}
      </div>
      <div className="flex justify-between mt-1.5 text-xs text-muted"><span>{words[0]}</span><span>{words[1]}</span></div>
    </div>
  )
}

export function SegmentedControl<T extends string>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label?: string
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 p-1 rounded-2xl bg-line/60">
      {options.map(o => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} aria-pressed={value === o.value}
          className={`flex-1 rounded-xl h-10 text-sm font-bold transition ${value === o.value ? 'bg-lift text-ink' : 'text-muted'}`}
        >{o.label}</button>
      ))}
    </div>
  )
}

/** One of several choices, laid out as equal buttons. */
export function Choice({ on, onClick, children, className = '' }: {
  on: boolean; onClick: () => void; children: ReactNode; className?: string
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`rounded-xl min-h-[44px] px-2 text-sm font-bold transition active:scale-95 ${on ? 'bg-ink text-ground' : 'bg-raised text-ink'} ${className}`}
    >{children}</button>
  )
}

export function Toggle({ checked, onChange, label, hint }: {
  checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className="w-full flex items-center gap-4 text-left py-1 min-h-[44px]">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold">{label}</span>
        {hint && <span className="block text-[13px] text-muted leading-snug mt-0.5">{hint}</span>}
      </span>
      <span className={`w-[52px] h-8 rounded-full shrink-0 transition relative ${checked ? 'bg-ink' : 'bg-line'}`}>
        <span className={`absolute top-1 h-6 w-6 rounded-full transition-all ${checked ? 'left-6 bg-ground' : 'left-1 bg-surface'}`} />
      </span>
    </button>
  )
}

/** Three-up figures: distance / time / pace and the like. */
export function Figures({ items }: { items: { value: string; unit?: string; label: string }[] }) {
  return (
    <dl className="grid gap-3" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map(i => (
        <div key={i.label} className="flex flex-col-reverse">
          <dt className="text-[13px] text-muted">{i.label}</dt>
          <dd className="display text-2xl num truncate">{i.value}{i.unit && <span className="text-sm font-bold ml-0.5">{i.unit}</span>}</dd>
        </div>
      ))}
    </dl>
  )
}
