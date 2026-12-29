import { useMemo } from 'react'
import { toISO, todayISO } from '../lib/format'
import { DayPlate } from './DayPlate'
import { Icon } from './Icon'
import type { Run, WorkoutSession } from '../lib/types'

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export interface DayEntry {
  iso: string
  inMonth: boolean
  sessions: WorkoutSession[]
  runs: Run[]
}

/** Monday-first grid covering whole weeks, so the month always sits square. */
export function buildMonth(year: number, month: number, sessions: WorkoutSession[], runs: Run[]): DayEntry[] {
  const first = new Date(year, month, 1)
  // getDay() is Sunday-first; shift so Monday is 0.
  const lead = (first.getDay() + 6) % 7
  const start = new Date(year, month, 1 - lead)

  const byDateSessions = new Map<string, WorkoutSession[]>()
  sessions.forEach(s => byDateSessions.set(s.scheduled_date, [...(byDateSessions.get(s.scheduled_date) ?? []), s]))
  const byDateRuns = new Map<string, Run[]>()
  runs.forEach(r => byDateRuns.set(r.date, [...(byDateRuns.get(r.date) ?? []), r]))

  const days: DayEntry[] = []
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    const iso = toISO(d)
    days.push({
      iso,
      inMonth: d.getMonth() === month,
      sessions: byDateSessions.get(iso) ?? [],
      runs: byDateRuns.get(iso) ?? [],
    })
    // Stop once the month is finished and the week is complete.
    if (i >= 27 && d.getMonth() !== month && (i + 1) % 7 === 0) break
  }
  return days
}

export function MonthCalendar({ year, month, sessions, runs, onSelect, onPrev, onNext, onToday }: {
  year: number
  month: number
  sessions: WorkoutSession[]
  runs: Run[]
  onSelect: (iso: string) => void
  onPrev: () => void
  onNext: () => void
  onToday: () => void
}) {
  const days = useMemo(() => buildMonth(year, month, sessions, runs), [year, month, sessions, runs])
  const today = todayISO()
  const label = new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const showingCurrent = new Date().getFullYear() === year && new Date().getMonth() === month

  return (
    <div className="card p-3 pb-4">
      <div className="flex items-center">
        <button onClick={onPrev} aria-label="Previous month" className="icon-btn"><Icon name="back" className="h-5 w-5" /></button>
        <h2 className="flex-1 text-center section">{label}</h2>
        <button onClick={onNext} aria-label="Next month" className="icon-btn"><Icon name="next" className="h-5 w-5" /></button>
      </div>

      <div className="grid grid-cols-7">
        {WEEKDAYS.map((d, i) => (
          <div key={i} className="text-center text-[13px] font-semibold text-muted py-1.5">{d}</div>
        ))}
        {days.map(day => {
          const has = day.sessions.length > 0 || day.runs.length > 0
          return (
            <button key={day.iso} onClick={() => onSelect(day.iso)} disabled={!day.inMonth && !has} aria-label={day.iso}
              className="flex flex-col items-center gap-0.5 pt-1 active:scale-95 transition">
              <DayPlate day={day} size={38} label={String(Number(day.iso.slice(8, 10)))} muted={!day.inMonth} />
              <span className={`h-1.5 w-1.5 rounded-full ${day.iso === today ? 'bg-ink' : ''}`} />
            </button>
          )
        })}
      </div>

      <div className="flex items-center justify-between gap-2 mt-2 px-2 min-h-[32px] text-[13px] text-muted">
        <span className="flex items-center gap-4">
          <Key className="bg-muted">Done</Key>
          <Key className="border-2 border-muted">Planned</Key>
          <Key className="border-2 border-dashed border-faint">Missed</Key>
        </span>
        {!showingCurrent && <button onClick={onToday} className="btn-ghost px-3 h-9 text-[13px]">Today</button>}
      </div>
    </div>
  )
}

function Key({ className, children }: { className: string; children: string }) {
  return <span className="inline-flex items-center gap-1.5"><span className={`h-3 w-3 rounded-full ${className}`} />{children}</span>
}
