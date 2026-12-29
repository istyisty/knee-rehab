import { addDays, fromISO, longDate, toISO, todayISO } from '../lib/format'
import { DayPlate, type DayItems } from './DayPlate'

/** The week as a loaded bar: each day you train slides a plate onto it. */
export function WeekBar({ start, days, selected, runDays, onSelect }: {
  start: Date
  days: (iso: string) => DayItems
  selected: string
  /** weekdays (0 = Sunday) a program marks for running */
  runDays: number[]
  onSelect: (iso: string) => void
}) {
  const today = todayISO()
  return (
    <div className="relative grid grid-cols-7">
      <span aria-hidden="true" className="absolute left-1 right-1 h-1.5 rounded-full bg-line" style={{ top: 53 }} />
      {Array.from({ length: 7 }, (_, i) => {
        const iso = toISO(addDays(start, i))
        const day = days(iso)
        const empty = day.sessions.filter(s => s.status !== 'skipped').length === 0 && day.runs.length === 0
        const runDue = empty && iso >= today && runDays.includes(fromISO(iso).getDay())
        const on = iso === selected
        return (
          <button key={iso} onClick={() => onSelect(iso)} aria-pressed={on} aria-label={longDate(iso)}
            className={`relative flex flex-col items-center gap-2 pt-2 pb-2.5 rounded-2xl transition ${on ? 'bg-surface' : ''}`}>
            <span className={`h-5 leading-5 text-[13px] font-bold ${iso === today ? 'text-ink' : 'text-muted'}`}>
              {fromISO(iso).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3)}
            </span>
            <span className={`grid place-items-center h-10 rounded-full ${empty && !runDue ? `w-8 ${on ? 'bg-surface' : 'bg-ground'}` : 'w-10'}`}>
              {runDue
                ? <span className="plate-run grid place-items-center h-10 w-10 rounded-full bg-surface text-plate-ink font-extrabold num text-sm" style={{ border: '2.5px solid rgb(var(--ring))' }}>{Number(iso.slice(8))}</span>
                : <DayPlate day={day} size={40} label={String(Number(iso.slice(8)))} />}
            </span>
            <span className={`h-1.5 w-1.5 rounded-full ${iso === today ? 'bg-ink' : ''}`} />
          </button>
        )
      })}
    </div>
  )
}
