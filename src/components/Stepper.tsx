import { useEffect, useState } from 'react'

/**
 * Numeric input with -/+ shoulders. Keeps a local string while focused so
 * clearing the field to type a new value doesn't fight the parent state.
 */
export function Stepper({ value, onChange, step = 1, min = 0, max, suffix, placeholder, label, large }: {
  value: number | null
  onChange: (v: number | null) => void
  step?: number
  min?: number
  max?: number
  suffix?: string
  placeholder?: string
  /** What the number is, for screen readers. */
  label?: string
  /** Mid-set size: readable at arm's length, tappable with sweaty hands. */
  large?: boolean
}) {
  const [draft, setDraft] = useState<string>(value == null ? '' : String(value))
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (!focused) setDraft(value == null ? '' : String(value))
  }, [value, focused])

  const bump = (dir: 1 | -1) => {
    // Stepping from an empty field starts at the number it is hinting at.
    const base = value ?? (Number.parseFloat(placeholder ?? '') || 0)
    let next = Math.round((base + dir * step) * 100) / 100
    if (min != null) next = Math.max(min, next)
    if (max != null) next = Math.min(max, next)
    onChange(next)
  }

  const shoulder = `${large ? 'w-11 text-2xl' : 'w-9 text-xl'} shrink-0 grid place-items-center font-bold text-ink active:bg-line transition-colors`
  return (
    <div className={`flex items-stretch rounded-2xl border-2 overflow-hidden ${large ? 'h-16 bg-surface border-line' : 'h-12 bg-raised border-transparent'} focus-within:border-ink`}>
      <button type="button" onClick={() => bump(-1)} aria-label={`Decrease${label ? ` ${label}` : ''}`} className={shoulder}>−</button>
      <div className="relative flex-1 min-w-0">
        <input
          type="number"
          inputMode="decimal"
          aria-label={label}
          value={draft}
          placeholder={placeholder ?? '–'}
          onFocus={e => { setFocused(true); e.currentTarget.select() }}
          onBlur={() => {
            setFocused(false)
            const n = draft.trim() === '' ? null : Number(draft)
            onChange(n == null || Number.isNaN(n) ? null : n)
          }}
          onChange={e => {
            setDraft(e.target.value)
            const n = e.target.value.trim() === '' ? null : Number(e.target.value)
            if (n == null || !Number.isNaN(n)) onChange(n)
          }}
          style={large ? { fontSize: draft.length > 4 ? 21 : 25, fontStretch: draft.length > 4 ? '78%' : '88%' } : undefined}
          className="w-full h-full bg-transparent px-0 text-center font-extrabold num text-ink placeholder:text-faint focus:outline-none"
        />
        {suffix && draft !== '' && (
          <span className="pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted">{suffix}</span>
        )}
      </div>
      <button type="button" onClick={() => bump(1)} aria-label={`Increase${label ? ` ${label}` : ''}`} className={shoulder}>+</button>
    </div>
  )
}
