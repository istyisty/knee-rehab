import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Header, Page } from '../components/Header'
import { Spinner, Figures } from '../components/ui'
import { Unreachable } from '../components/Unreachable'
import { Missed } from '../components/Overdue'
import { RunRow, SessionRow, isMissed } from '../components/Entries'
import { WeekBar } from '../components/WeekBar'
import { Plate, PlateArt, RUN_PLATE } from '../components/Plate'
import { Icon } from '../components/Icon'
import { useActions } from '../components/Actions'
import { useLibrary } from '../lib/plates'
import { ensureScheduledSessions, getPrograms, getRuns, getSession, getSessions } from '../lib/api'
import type { Program, Run, WorkoutSession } from '../lib/types'
import { addDays, fromISO, longDate, plural, prettyDate, toISO, todayISO, weekStart } from '../lib/format'
import { describe } from '../lib/health'

const shortDate = (iso: string) => fromISO(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })

export default function Home() {
  const [sessions, setSessions] = useState<WorkoutSession[]>([])
  const [runs, setRuns] = useState<Run[]>([])
  const [programs, setPrograms] = useState<Program[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [week, setWeek] = useState(0)
  const [selected, setSelected] = useState(todayISO)
  const { add, openRun, changed } = useActions()

  const load = useCallback(async () => {
    setErr(null)
    try {
      const [s, r, p] = await Promise.all([getSessions(120), getRuns(60), getPrograms()])
      setSessions(s); setRuns(r); setPrograms(p)
    } catch (e) {
      // Without this the page sat on its spinner forever and said nothing.
      setErr(describe(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load, changed])

  // Top the diary up from the recurring schedule, if one is set.
  useEffect(() => {
    ensureScheduledSessions().then(n => { if (n > 0) load() }).catch(() => {})
  }, [load])

  const today = todayISO()
  const start = useMemo(() => weekStart(week), [week])
  const from = toISO(start), to = toISO(addDays(start, 6))
  const dayItems = useCallback((iso: string) => ({
    sessions: sessions.filter(s => s.scheduled_date === iso),
    runs: runs.filter(r => r.date === iso),
  }), [sessions, runs])

  const moveWeek = (delta: number) => {
    const next = week + delta
    setWeek(next)
    // Land on today when it's in view, otherwise the first day of that week.
    setSelected(next === 0 ? today : toISO(weekStart(next)))
  }

  const inWeek = (d: string) => d >= from && d <= to
  const weekSessions = sessions.filter(s => inWeek(s.scheduled_date) && s.status !== 'skipped')
  const weekDone = weekSessions.filter(s => s.status === 'completed').length
  const weekRuns = runs.filter(r => inWeek(r.date))
  const km = weekRuns.reduce((t, r) => t + (r.distance_m ?? 0), 0) / 1000
  const runDays = programs.flatMap(p => p.run_days ?? [])

  const missed = sessions.filter(isMissed).sort((a, b) => b.scheduled_date.localeCompare(a.scheduled_date))
  const isToday = selected === today

  // A workout left running belongs on today, whichever day it was planned for.
  const live = isToday ? sessions.find(s => s.status === 'in_progress') : undefined
  const daySessions = dayItems(selected).sessions.filter(s => s.id !== live?.id)
  const main = live ?? daySessions.find(s => s.status === 'planned' && !isMissed(s))
  const others = daySessions.filter(s => s.id !== main?.id && !(isToday && isMissed(s)))
  const dayRuns = dayItems(selected).runs
  const runDue = selected >= today && runDays.includes(fromISO(selected).getDay()) && dayRuns.length === 0
  const nextUp = sessions.filter(s => s.scheduled_date > selected && s.status === 'planned')
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date))[0]

  return (
    <>
      <Header
        title={isToday ? 'Today' : fromISO(selected).toLocaleDateString(undefined, { weekday: 'long' })}
        subtitle={isToday ? longDate(selected) : shortDate(selected)}
        action={<Link to="/settings" aria-label="Settings" className="icon-btn"><Icon name="settings" /></Link>}
      />
      <Page>
        {loading ? <Spinner label="Loading your week" />
          : err ? <Unreachable onRetry={load} detail={err} /> : (
          <>
            <section aria-label="Week">
              <WeekBar start={start} days={dayItems} selected={selected} runDays={runDays} onSelect={setSelected} />
              <div className="mt-1 flex items-center">
                <button onClick={() => moveWeek(-1)} aria-label="Previous week" className="icon-btn"><Icon name="back" className="h-5 w-5" /></button>
                <p className="flex-1 text-center text-sm text-muted">
                  {week === 0 ? 'This week' : `${shortDate(from)} to ${shortDate(to)}`}
                </p>
                <button onClick={() => moveWeek(1)} aria-label="Next week" className="icon-btn"><Icon name="next" className="h-5 w-5" /></button>
              </div>
            </section>

            <section className="space-y-3">
              {main && <Hero key={main.id} session={main} />}

              {runDue && (
                <button onClick={() => openRun(null, isToday ? undefined : selected)} disabled={!isToday}
                  className="card w-full p-4 flex items-center gap-3 text-left active:scale-[.99] transition">
                  <Plate plate={RUN_PLATE} state="outline" />
                  <span className="flex-1">
                    <span className="block font-bold">Run day</span>
                    <span className="block text-[13px] text-muted">{isToday ? "Log it when you're back" : 'On your schedule'}</span>
                  </span>
                  {isToday && <Icon name="next" className="h-5 w-5 text-muted" />}
                </button>
              )}

              {(others.length > 0 || dayRuns.length > 0) && (
                <div className="card overflow-hidden divide-y divide-line">
                  {others.map(s => <SessionRow key={s.id} session={s} showDate={false} />)}
                  {dayRuns.map(r => <RunRow key={r.id} run={r} showDate={false} onOpen={() => openRun(r)} />)}
                </div>
              )}

              {!main && !runDue && others.length === 0 && dayRuns.length === 0 && (
                <div className="card p-5">
                  <h2 className="display text-2xl">{selected < today ? 'Nothing logged' : 'Nothing planned'}</h2>
                  {nextUp && selected >= today && (
                    <p className="mt-1.5 text-muted">Next up is {nextUp.name}, {prettyDate(nextUp.scheduled_date)}.</p>
                  )}
                  <button onClick={() => add(selected)} className="btn-primary h-14 w-full mt-5 text-[17px]">
                    {selected < today ? 'Log something' : isToday ? 'Start a workout' : 'Plan a workout'}
                  </button>
                </div>
              )}
            </section>

            {week === 0 && isToday && <Missed sessions={missed} onDone={load} />}

            {(weekSessions.length > 0 || weekRuns.length > 0) && (
              <section className="card p-5">
                <Figures items={[
                  { value: `${weekDone}/${weekSessions.length}`, label: 'workouts done' },
                  { value: String(weekRuns.length), label: weekRuns.length === 1 ? 'run' : 'runs' },
                  { value: km.toFixed(1), unit: 'km', label: 'distance' },
                ]} />
              </section>
            )}
          </>
        )}
      </Page>
    </>
  )
}

/** The one thing to do. Wears the workout's colour and says what is in it. */
function Hero({ session }: { session: WorkoutSession }) {
  const { plateFor } = useLibrary()
  const [full, setFull] = useState<WorkoutSession | null>(null)
  useEffect(() => { getSession(session.id).then(setFull).catch(() => {}) }, [session.id])

  const plate = plateFor(session)
  const live = session.status === 'in_progress'
  const later = session.scheduled_date > todayISO()
  const exercises = full?.session_exercises ?? []
  const sets = exercises.flatMap(e => e.session_sets ?? [])
  const done = sets.filter(s => s.completed).length
  // "Strength A - Gym" reads better as a title and where it happens.
  const [title, ...rest] = session.name.split(' - ')
  const own = exercises.filter(e => e.block !== 'warmup')
  const names = (own.length > 0 ? own : exercises).map(e => e.name)

  return (
    <article className={`plate-${plate.colour} relative overflow-hidden rounded-[28px] bg-plate text-on-plate p-5`}>
      {/* The card opens the workout to look at; only the button starts it. */}
      <Link to={`/session/${session.id}`} aria-label={`See ${session.name}`} className="absolute inset-0 z-10" />
      <PlateArt className="absolute -right-28 -top-28 h-64 w-64" />
      <div className="relative">
        <p className="text-sm font-bold opacity-90">
          {live ? 'In progress' : session.scheduled_date === todayISO() ? 'Ready when you are' : prettyDate(session.scheduled_date)}
        </p>
        <h2 className="display text-[34px] mt-1 max-w-[80%]">{title}</h2>
        {rest.length > 0 && <p className="text-lg font-semibold mt-0.5 max-w-[80%]">{rest.join(' - ')}</p>}
        <p className="mt-8 text-[15px] leading-snug font-medium min-h-[42px] line-clamp-3">
          {names.length > 0 ? names.join(', ') : ' '}
        </p>
        {live && sets.length > 0 && (
          <div className="mt-4 h-2 rounded-full bg-on-plate/25 overflow-hidden">
            <div className="h-full bg-on-plate rounded-full" style={{ width: `${(done / sets.length) * 100}%` }} />
          </div>
        )}
        <Link to={`/session/${session.id}${live || later ? '' : '?start=1'}`}
          className="relative z-20 mt-4 flex items-center justify-between h-14 rounded-2xl active:scale-[.98] transition bg-on-plate text-plate px-5 font-extrabold text-[17px]">
          {live ? 'Carry on' : later ? 'Look inside' : 'Start workout'}
          <span className="text-sm font-bold num">
            {sets.length > 0 && (live ? `${done} of ${sets.length} sets` : plural(exercises.length, 'exercise'))}
          </span>
        </Link>
      </div>
    </article>
  )
}
