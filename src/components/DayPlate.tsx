import { useLibrary, type PlateColour } from '../lib/plates'
import type { Run, WorkoutSession } from '../lib/types'
import { isMissed } from './Entries'

export interface DayItems { sessions: WorkoutSession[]; runs: Run[] }



/**
 * One day drawn as a plate. Filled: you did it. Outlined: it's planned.
 * Dashed: it was planned and the day went by. Two things in a day split it.
 */
export function DayPlate({ day, label, size, muted }: {
  day: DayItems; label: string; size: number; muted?: boolean
}) {
  const { plateFor } = useLibrary()
  const done: PlateColour[] = [
    ...day.sessions.filter(s => s.status === 'completed' || s.status === 'in_progress').map(s => plateFor(s).colour),
    ...(day.runs.length ? ['run' as const] : []),
  ]
  const planned = day.sessions.find(s => s.status === 'planned')
  const box = { width: size, height: size }
  const text = 'relative font-extrabold num leading-none'
  const font = { fontSize: size * 0.36 }

  if (done.length > 0) {
    const [a, b] = [done[0], done.find(c => c !== done[0])]
    return (
      <span className={`plate-${a} relative grid place-items-center rounded-full overflow-hidden bg-plate text-on-plate ${muted ? 'opacity-40' : ''}`} style={box}>
        {b && <span className={`plate-${b} absolute inset-y-0 right-0 w-1/2 bg-plate`} />}
        {/* On a split plate the figure needs its own ground to stay readable. */}
        <span className={`${text} ${b ? 'grid place-items-center rounded-full bg-surface text-ink h-[58%] w-[58%]' : ''}`} style={b ? { fontSize: size * 0.32 } : font}>{label}</span>
      </span>
    )
  }
  if (planned) {
    const missed = isMissed(planned)
    return (
      <span className={`plate-${plateFor(planned).colour} grid place-items-center rounded-full ${missed ? 'text-muted' : 'text-plate-ink'} bg-surface ${muted ? 'opacity-40' : ''}`}
        style={{ ...box, border: missed ? '2px dashed rgb(var(--faint))' : "2.5px solid rgb(var(--ring))" }}>
        <span className={text} style={font}>{label}</span>
      </span>
    )
  }
  return <span className={`grid place-items-center ${muted ? 'text-faint' : 'text-ink'}`} style={box}><span className={text} style={font}>{label}</span></span>
}
