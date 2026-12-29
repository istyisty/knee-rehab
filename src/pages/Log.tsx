import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Header, Page } from '../components/Header'
import { Empty, SegmentedControl, Spinner } from '../components/ui'
import { MonthCalendar } from '../components/MonthCalendar'
import { DaySheet } from '../components/DaySheet'
import { StravaCard } from '../components/StravaCard'
import { Unreachable } from '../components/Unreachable'
import { RunRow, SessionRow } from '../components/Entries'
import { useActions } from '../components/Actions'
import { getRuns, getSessions } from '../lib/api'
import { describe } from '../lib/health'
import type { Run, WorkoutSession } from '../lib/types'
import { fmtDuration, todayISO } from '../lib/format'

type Show = 'all' | 'workouts' | 'runs'

/** Everything you've done, a month at a time: the calendar and the list agree. */
export default function Log() {
  const { pathname } = useLocation()
  const [sessions, setSessions] = useState<WorkoutSession[]>([])
  const [runs, setRuns] = useState<Run[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  // /runs still works, and is where Strava sends you back to.
  const [show, setShow] = useState<Show>(pathname === '/runs' ? 'runs' : 'all')
  const [cursor, setCursor] = useState(() => ({ year: new Date().getFullYear(), month: new Date().getMonth() }))
  const [day, setDay] = useState<string | null>(null)
  const { openRun, add, changed } = useActions()

  const load = useCallback(async () => {
    setErr(null)
    try {
      const [s, r] = await Promise.all([getSessions(400), getRuns(400)])
      setSessions(s); setRuns(r)
    } catch (e) { setErr(describe(e)) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load, changed])

  const seen = useMemo(() => ({
    sessions: show === 'runs' ? [] : sessions,
    runs: show === 'workouts' ? [] : runs,
  }), [show, sessions, runs])

  const step = (delta: number) => setCursor(({ year, month }) => {
    const d = new Date(year, month + delta, 1)
    return { year: d.getFullYear(), month: d.getMonth() }
  })

  const prefix = `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}`
  const today = todayISO()
  const monthRuns = seen.runs.filter(r => r.date.startsWith(prefix))
  const entries = [
    ...seen.sessions.filter(s => s.scheduled_date.startsWith(prefix) && s.status !== 'skipped')
      .map(s => ({ date: s.scheduled_date, session: s, run: null })),
    ...monthRuns.map(r => ({ date: r.date, session: null, run: r })),
  ].sort((a, b) => b.date.localeCompare(a.date))
  const upcoming = entries.filter(e => e.date > today).reverse()
  const past = entries.filter(e => e.date <= today)
  const km = monthRuns.reduce((t, r) => t + (r.distance_m ?? 0), 0) / 1000
  const secs = monthRuns.reduce((t, r) => t + (r.moving_time_s ?? 0), 0)

  const list = (rows: typeof entries) => (
    <div className="card overflow-hidden divide-y divide-line">
      {rows.map(e => e.session
        ? <SessionRow key={e.session.id} session={e.session} />
        : <RunRow key={e.run!.id} run={e.run!} onOpen={() => openRun(e.run)} />)}
    </div>
  )

  return (
    <>
      <Header title="Log" />
      <Page>
        <SegmentedControl label="Show" value={show} onChange={setShow} options={[
          { value: 'all', label: 'Everything' }, { value: 'workouts', label: 'Workouts' }, { value: 'runs', label: 'Runs' },
        ]} />

        {loading ? <Spinner /> : err ? <Unreachable onRetry={load} detail={err} /> : (
          <>
            <MonthCalendar year={cursor.year} month={cursor.month} sessions={seen.sessions} runs={seen.runs}
              onSelect={setDay} onPrev={() => step(-1)} onNext={() => step(1)}
              onToday={() => setCursor({ year: new Date().getFullYear(), month: new Date().getMonth() })} />

            {show === 'runs' && <StravaCard onSynced={load} />}

            {past.length > 0 && (
              <section>
                <div className="flex items-baseline justify-between gap-3 mb-2">
                  <h2 className="section">{show === 'runs' ? 'Runs' : 'Done'}</h2>
                  {show === 'runs' && <p className="text-sm text-muted num">{km.toFixed(1)} km in {fmtDuration(secs)}</p>}
                </div>
                {list(past)}
              </section>
            )}
            {upcoming.length > 0 && (
              <section><h2 className="section mb-2">Coming up</h2>{list(upcoming)}</section>
            )}
            {entries.length === 0 && (
              <Empty title="An empty month"
                body={show === 'runs' ? 'No runs here. Log one by hand, or sync Strava to pull them in.' : 'Nothing was planned or logged this month.'}
                action={<button onClick={() => show === 'runs' ? openRun() : add()} className="btn-primary px-6 h-12">
                  {show === 'runs' ? 'Log a run' : 'Start a workout'}</button>} />
            )}
          </>
        )}
      </Page>

      <DaySheet iso={day}
        sessions={day ? sessions.filter(s => s.scheduled_date === day) : []}
        runs={day ? runs.filter(r => r.date === day) : []}
        onClose={() => setDay(null)} />
    </>
  )
}
