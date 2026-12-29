import { Sheet } from './ui'
import { RunRow, SessionRow } from './Entries'
import { useActions } from './Actions'
import { longDate, todayISO } from '../lib/format'
import type { Run, WorkoutSession } from '../lib/types'

/** What happened on one day: every session and run, each a tap from its detail. */
export function DaySheet({ iso, sessions, runs, onClose }: {
  iso: string | null; sessions: WorkoutSession[]; runs: Run[]; onClose: () => void
}) {
  const { add, openRun } = useActions()
  if (!iso) return null
  const past = iso < todayISO()

  return (
    <Sheet open onClose={onClose} title={longDate(iso)}
      footer={
        <button onClick={() => { onClose(); add(iso) }} className="btn-ghost w-full h-12">
          {past ? 'Log a run or workout' : 'Add something'}
        </button>
      }>
      {sessions.length === 0 && runs.length === 0 && (
        <p className="text-muted text-center py-6">{past ? 'Nothing logged on this day.' : 'Nothing planned yet.'}</p>
      )}
      <div className="-mx-4 divide-y divide-line">
        {sessions.map(s => (
          <div key={s.id}>
            <SessionRow session={s} showDate={false} onOpen={onClose} />
            {s.notes && <p className="px-4 pb-3 pl-[72px] text-sm text-muted leading-relaxed line-clamp-3">{s.notes}</p>}
          </div>
        ))}
        {runs.map(r => <RunRow key={r.id} run={r} showDate={false} onOpen={() => { onClose(); openRun(r) }} />)}
      </div>
    </Sheet>
  )
}
