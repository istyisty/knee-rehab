import { useState } from 'react'
import { rescheduleSession, updateSession } from '../lib/api'
import { whenSettled } from '../lib/queue'
import { todayISO } from '../lib/format'
import type { WorkoutSession } from '../lib/types'
import { SessionRow } from './Entries'

/**
 * A planned workout whose date has passed shouldn't just sit there looking
 * accusatory. Offer the two things you'd actually do with it, and a way to
 * clear the lot after a week off.
 */
export function Missed({ sessions, onDone }: { sessions: WorkoutSession[]; onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  const [all, setAll] = useState(false)
  if (sessions.length === 0) return null

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true)
    try { await work(); await whenSettled() } finally { setBusy(false); onDone() }
  }
  const skip = (s: WorkoutSession) => updateSession(s.id, { status: 'skipped' })
  const shown = all ? sessions : sessions.slice(0, 2)

  return (
    <section>
      <div className="flex items-center justify-between gap-3 min-h-[44px]">
        <h2 className="section">Missed</h2>
        {sessions.length > 1 && (
          <button disabled={busy} onClick={() => run(async () => { for (const s of sessions) await skip(s) })}
            className="h-11 text-sm font-bold">Skip all {sessions.length}</button>
        )}
      </div>
      <div className="card overflow-hidden divide-y divide-line">
        {shown.map(s => (
          <div key={s.id}>
            <SessionRow session={s} />
            <div className="flex gap-2 px-4 pb-4 pl-[72px]">
              <button disabled={busy} onClick={() => run(() => rescheduleSession(s.id, todayISO()))} className="btn-ghost flex-1 h-11 text-sm">Do it today</button>
              <button disabled={busy} onClick={() => run(() => skip(s))} className="btn-ghost px-5 h-11 text-sm">Skip</button>
            </div>
          </div>
        ))}
        {sessions.length > shown.length && (
          <button onClick={() => setAll(true)} className="w-full h-12 text-sm font-bold">Show {sessions.length - shown.length} more</button>
        )}
      </div>
    </section>
  )
}
