import { Link } from 'react-router-dom'
import { useLibrary } from '../lib/plates'
import type { Run, WorkoutSession } from '../lib/types'
import { fmtDistance, fmtPace, prettyDate, todayISO } from '../lib/format'
import { Plate, RUN_PLATE } from './Plate'
import { Rating, StatusPill } from './ui'

export const isMissed = (s: WorkoutSession) => s.status === 'planned' && s.scheduled_date < todayISO()

const ROW = 'w-full flex items-center gap-3 px-4 py-3 text-left active:bg-raised transition'

/** One workout in a list, wherever that list is. */
export function SessionRow({ session: s, showDate = true, onOpen }: {
  session: WorkoutSession; showDate?: boolean; onOpen?: () => void
}) {
  const { plateFor } = useLibrary()
  const sub = [
    showDate && prettyDate(s.scheduled_date),
    s.knee_pain != null && `Knee ${s.knee_pain}/10`,
    s.difficulty != null && `Effort ${s.difficulty}/10`,
  ].filter(Boolean).join(' · ')
  return (
    <Link to={`/session/${s.id}`} onClick={onOpen} className={ROW}>
      <Plate plate={plateFor(s)} state={s.status === 'completed' || s.status === 'in_progress' ? 'solid' : 'outline'} />
      <span className="min-w-0 flex-1">
        <span className="block font-bold truncate">{s.name}</span>
        {sub && <span className="block text-[13px] text-muted truncate">{sub}</span>}
      </span>
      {s.status === 'completed' && s.rating != null
        ? <Rating value={s.rating} />
        : <StatusPill status={isMissed(s) ? 'missed' : s.status} />}
    </Link>
  )
}

export function RunRow({ run: r, showDate = true, onOpen }: { run: Run; showDate?: boolean; onOpen: () => void }) {
  const sub = [
    showDate && prettyDate(r.date),
    fmtDistance(r.distance_m),
    r.knee_pain != null && `Knee ${r.knee_pain}/10`,
  ].filter(Boolean).join(' · ')
  return (
    <button type="button" onClick={onOpen} className={ROW}>
      <Plate plate={RUN_PLATE} />
      <span className="min-w-0 flex-1">
        <span className="block font-bold truncate">{r.name || 'Run'}</span>
        <span className="block text-[13px] text-muted truncate">{sub}</span>
      </span>
      <span className="text-sm font-bold num shrink-0">{fmtPace(r.distance_m, r.moving_time_s)}</span>
    </button>
  )
}
