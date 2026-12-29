import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Header, Page } from '../components/Header'
import { Choice, Figures, Rating, Scale10, Sheet, Spinner, Stars } from '../components/ui'
import { Icon } from '../components/Icon'
import { Plate } from '../components/Plate'
import { Stepper } from '../components/Stepper'
import { SyncPill } from '../components/SyncPill'
import { RestButton, RestPresets } from '../components/RestTimer'
import {
  addSet, cacheSession, completeSession, deleteSession, deleteSet, getExercises,
  getLastPerformance, getSession, getSettings, startSession, updateSession, updateSet,
} from '../lib/api'
import { useLibrary } from '../lib/plates'
import { useWakeLock } from '../lib/hooks'
import type {
  AppSettings, Exercise, LastPerformance, SessionExercise, SessionSet, Side, Swelling, WorkoutSession,
} from '../lib/types'
import {
  BLOCK_LABEL, UNIT_LABEL, fmtDuration, fmtRepTarget, fmtWeight, longDate, plural, prettyDate, sessionVolume,
} from '../lib/format'

const SIDE_NAME: Record<Side, string> = { both: '', left: 'left', right: 'right' }
const SIDE_LETTER: Record<Side, string> = { both: '', left: 'L', right: 'R' }

const setsOf = (e: SessionExercise) => e.session_sets ?? []
const isComplete = (e: SessionExercise) => setsOf(e).length > 0 && setsOf(e).every(s => s.completed)
const nextSet = (e?: SessionExercise) => e && setsOf(e).find(s => !s.completed)

export default function SessionPage() {
  const { id } = useParams<{ id: string }>()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const { plateFor } = useLibrary()
  const [session, setSession] = useState<WorkoutSession | null>(null)
  const [cues, setCues] = useState<Record<string, string>>({})
  const [last, setLast] = useState<Record<string, LastPerformance>>({})
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [finishOpen, setFinishOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  /** undefined until loaded, then the open exercise, or null for none */
  const [openId, setOpenId] = useState<string | null | undefined>(undefined)
  /** a set picked by hand; otherwise the first one not done yet is up */
  const [pickedSet, setPickedSet] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!id) return
    try { setSession(await getSession(id)) }
    catch (e: any) { setErr(e.message ?? 'Could not load that workout') }
    finally { setLoading(false) }
  }, [id])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    getExercises()
      .then((list: Exercise[]) =>
        setCues(Object.fromEntries(list.filter(e => e.cue).map(e => [e.id, e.cue!]))))
      .catch(() => {})
    getSettings().then(setSettings).catch(() => {})
  }, [])

  // What you did last time, so today's numbers have something to beat.
  useEffect(() => {
    if (!session) return
    const ids = (session.session_exercises ?? [])
      .map(e => e.exercise_id).filter(Boolean) as string[]
    getLastPerformance(ids, session.scheduled_date, session.id).then(setLast).catch(() => {})
  }, [session?.id])

  useEffect(() => { if (session) cacheSession(session) }, [session])

  const inProgress = session?.status === 'in_progress'
  useWakeLock(Boolean(inProgress))

  // ?start=1 arrives from "Start workout" on Today and "Start now" in a sheet.
  useEffect(() => {
    if (!session || params.get('start') !== '1') return
    params.delete('start'); setParams(params, { replace: true })
    if (session.status === 'planned') begin()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id])

  /** In the order they are shown, so "next" always means the one below. */
  const grouped = useMemo(() => {
    const all = session?.session_exercises ?? []
    return (['warmup', 'plyo', 'main', 'cooldown'] as const)
      .map(block => ({ block, items: all.filter(e => e.block === block) }))
      .filter(g => g.items.length > 0)
  }, [session])
  const exercises = useMemo(() => grouped.flatMap(g => g.items), [grouped])

  // Open at the first thing left to do, once, when the workout is under way.
  useEffect(() => {
    if (openId === undefined && inProgress) setOpenId(exercises.find(e => !isComplete(e))?.id ?? null)
  }, [inProgress, exercises, openId])

  /* ---- writes ----
     Edits are held briefly per set and merged, so typing "12.5" is one write
     and changing reps then weight in quick succession keeps both. */
  const held = useRef(new Map<string, { patch: Record<string, unknown>; timer: ReturnType<typeof setTimeout> }>())
  const flush = useCallback((setId: string) => {
    const h = held.current.get(setId)
    if (!h) return
    clearTimeout(h.timer); held.current.delete(setId)
    updateSet(setId, h.patch)
  }, [])
  useEffect(() => {
    const all = () => [...held.current.keys()].forEach(flush)
    window.addEventListener('pagehide', all)
    return () => { window.removeEventListener('pagehide', all); all() }
  }, [flush])

  const patchLocal = (setId: string, patch: Partial<SessionSet>) => {
    setSession(prev => prev && ({
      ...prev,
      session_exercises: prev.session_exercises!.map(ex => ({
        ...ex, session_sets: setsOf(ex).map(s => (s.id === setId ? { ...s, ...patch } : s)),
      })),
    }))
  }

  const editSet = (setId: string, patch: Partial<SessionSet>) => {
    patchLocal(setId, patch)
    const h = held.current.get(setId)
    if (h) clearTimeout(h.timer)
    held.current.set(setId, { patch: { ...h?.patch, ...patch }, timer: setTimeout(() => flush(setId), 400) })
  }

  const tickSet = (set: SessionSet) => {
    const next = !set.completed
    editSet(set.id, {
      completed: next,
      completed_at: next ? new Date().toISOString() : null,
      reps: next && set.reps == null ? set.target_reps : set.reps,
      weight: set.weight,
    })
    flush(set.id)
    setPickedSet(null)
    if (next && navigator.vibrate) navigator.vibrate(12)
  }

  const changeSets = (exId: string, fn: (sets: SessionSet[]) => SessionSet[]) =>
    setSession(prev => prev && ({
      ...prev,
      session_exercises: prev.session_exercises!.map(e => e.id === exId ? { ...e, session_sets: fn(setsOf(e)) } : e),
    }))

  const begin = async () => {
    if (!id) return
    await startSession(id)
    setSession(prev => prev && { ...prev, status: 'in_progress', started_at: new Date().toISOString() })
  }

  const removeWorkout = async () => {
    if (!id || !window.confirm('Delete this workout and everything logged in it?')) return
    await deleteSession(id)
    nav('/log', { replace: true })
  }

  const open = (exId: string | null) => {
    setOpenId(exId); setPickedSet(null)
    if (exId) requestAnimationFrame(() =>
      document.getElementById(`ex-${exId}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
  }

  if (loading) return <><Header title="Workout" back={() => nav('/')} /><Spinner /></>
  if (err || !session) return (
    <><Header title="Workout" back={() => nav('/')} />
      <Page><p className="card p-5 text-bad">{err ?? 'That workout no longer exists.'}</p></Page>
    </>
  )

  const isDone = session.status === 'completed'
  const locked = session.status === 'planned' || session.status === 'skipped'
  const allSets = exercises.flatMap(setsOf)
  const doneSets = allSets.filter(s => s.completed).length

  const current = exercises.find(e => e.id === openId)
  const active = !locked && current
    ? setsOf(current).find(s => s.id === pickedSet) ?? (isDone ? undefined : nextSet(current)) : undefined
  const after = current ? exercises.slice(exercises.indexOf(current) + 1) : exercises
  const upNext = after.find(e => !isComplete(e)) ?? exercises.find(e => !isComplete(e) && e.id !== current?.id)

  return (
    <div className={`plate-${plateFor(session).colour}`}>
      <header className="sticky top-0 z-30 bg-plate text-on-plate pt-safe">
        <div className="mx-auto max-w-md pl-1.5 pr-2 h-[68px] flex items-center gap-1">
          <button onClick={() => (window.history.state?.idx > 0 ? nav(-1) : nav('/'))} aria-label="Back" className="icon-btn text-on-plate"><Icon name="back" /></button>
          <div className="min-w-0 flex-1">
            <h1 className="display text-xl truncate">{session.name}</h1>
            <p className="text-[13px] font-medium opacity-90 truncate">
              {inProgress ? `${doneSets} of ${allSets.length} sets done` : longDate(session.scheduled_date)}
            </p>
          </div>
          <SyncPill />
          {inProgress && <RestButton />}
          <button onClick={() => setEditOpen(true)} aria-label="Workout options" className="icon-btn text-on-plate"><Icon name="more" /></button>
        </div>
        {/* One segment per exercise: how far through, and what is left. */}
        {!locked && (
          <div className="mx-auto max-w-md px-4 pb-3 flex gap-1" aria-hidden="true">
            {exercises.map(e => (
              <span key={e.id} className="h-1.5 flex-1 rounded-full bg-on-plate/25 overflow-hidden">
                <span className="block h-full bg-on-plate rounded-full transition-all duration-300"
                  style={{ width: `${(setsOf(e).filter(s => s.completed).length / (setsOf(e).length || 1)) * 100}%` }} />
              </span>
            ))}
          </div>
        )}
      </header>

      <div className="mx-auto max-w-md px-4 pt-5 space-y-6 pb-48">
        {isDone && <CompletedSummary session={session} onEdit={() => setFinishOpen(true)} />}

        {grouped.map(({ block, items }) => (
          <section key={block}>
            <h2 className="section mb-2">{BLOCK_LABEL[block]}</h2>
            <div className="space-y-2">
              {items.map(ex => (
                <ExerciseCard
                  key={ex.id}
                  exercise={ex}
                  open={openId === ex.id}
                  onToggle={() => openId === ex.id ? open(null) : open(ex.id)}
                  active={openId === ex.id ? active : undefined}
                  cue={ex.exercise_id ? cues[ex.exercise_id] : undefined}
                  last={ex.exercise_id ? last[ex.exercise_id] : undefined}
                  operatedSide={session.tracks_knee ? (settings?.operated_side ?? null) : null}
                  locked={locked}
                  onPick={s => setPickedSet(s.id)}
                  onEdit={editSet}
                  onTick={tickSet}
                  onSets={fn => changeSets(ex.id, fn)}
                />
              ))}
            </div>
          </section>
        ))}

        {exercises.length === 0 && (
          <p className="card p-6 text-muted text-center">This workout has no exercises.</p>
        )}
      </div>

      {/* The button under your thumb is always the next thing to do. */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-surface shadow-dock pb-dock">
        <div className="mx-auto max-w-md px-4 pt-3 pb-2 flex gap-2">
          {locked ? (
            <button onClick={begin} className="btn-plate flex-1 h-14 text-[17px]">Start workout</button>
          ) : isDone ? (
            <button onClick={() => setFinishOpen(true)} className="btn-ghost flex-1 h-14">Edit rating and notes</button>
          ) : (
            <>
              {(active || upNext) && (
                <button onClick={() => setFinishOpen(true)} aria-label="Finish workout" className="btn-ghost h-14 px-5">Finish</button>
              )}
              {active ? (
                <button onClick={() => tickSet(active)} className="btn-plate flex-1 h-14 text-[17px]">
                  <Icon name="check" weight={3} />
                  {active.completed ? 'Undo' : 'Log'} set {active.set_number}{active.side !== 'both' && `, ${SIDE_NAME[active.side]}`}
                </button>
              ) : upNext ? (
                <button onClick={() => open(upNext.id)} className="btn-plate flex-1 h-14 text-[17px] min-w-0 px-4">
                  <span className="truncate">Next: {upNext.name}</span>
                </button>
              ) : (
                <button onClick={() => setFinishOpen(true)} className="btn-plate flex-1 h-14 text-[17px]">Finish workout</button>
              )}
            </>
          )}
        </div>
      </div>

      <FinishSheet
        open={finishOpen}
        onClose={() => setFinishOpen(false)}
        session={session}
        left={allSets.length - doneSets}
        onSaved={s => {
          setSession(prev => prev && { ...prev, ...s }); setFinishOpen(false)
          if (!isDone) { setOpenId(null); window.scrollTo({ top: 0 }) }
        }}
      />

      <EditSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        session={session}
        onSaved={s => { setSession(prev => prev && { ...prev, ...s }); setEditOpen(false) }}
        onDelete={removeWorkout}
      />
    </div>
  )
}

/* ---------------- Exercise card ---------------- */

/** "8 × 12.5 kg", or what it will be if it's ticked untouched. */
function setText(s: { reps: number | null; weight: number | null }, loadable: boolean, unit: string, fallback?: string) {
  const reps = s.reps ?? fallback ?? '–'
  if (loadable) return `${reps} × ${s.weight == null ? '–' : fmtWeight(s.weight)} kg`
  return unit === 'reps' ? String(reps) : `${reps} ${unit}`
}

function ExerciseCard({
  exercise, open, onToggle, active, cue, last, operatedSide, locked, onPick, onEdit, onTick, onSets,
}: {
  exercise: SessionExercise
  open: boolean
  onToggle: () => void
  active?: SessionSet
  cue?: string
  last?: LastPerformance
  operatedSide: 'left' | 'right' | null
  locked: boolean
  onPick: (set: SessionSet) => void
  onEdit: (setId: string, patch: Partial<SessionSet>) => void
  onTick: (set: SessionSet) => void
  onSets: (fn: (sets: SessionSet[]) => SessionSet[]) => void
}) {
  const sets = setsOf(exercise)
  const done = sets.filter(s => s.completed)
  const complete = isComplete(exercise)
  const unit = UNIT_LABEL[exercise.unit] ?? 'reps'
  const target = fmtRepTarget(exercise.target_reps, exercise.target_reps_max)
  const sides: Side[] = exercise.unilateral ? ['left', 'right'] : ['both']
  // Group by set number so a single-leg set shows left and right together.
  const numbers = [...new Set(sets.map(s => s.set_number))].sort((a, b) => a - b)
  // Last session's numbers, set by set, so each one shows what it has to beat.
  const prev = new Map((last?.sets ?? []).filter(p => p.completed).map(p => [`${p.set_number}.${p.side}`, p]))
  const hasLast = Boolean(last?.sides.some(s => s.setsCompleted > 0))

  const best = done.reduce<SessionSet | null>((b, s) => !b || (s.weight ?? 0) > (b.weight ?? 0) ? s : b, null)
  const summary = done.length > 0 && best
    ? `${plural(done.length, 'set')}${exercise.loadable && best.weight != null ? `, top ${setText(best, true, unit)}` : ''}`
    : `${exercise.target_sets} × ${target} ${unit}${exercise.unilateral ? ' each side' : ''}`

  const addAnother = () => {
    const next = (numbers[numbers.length - 1] ?? 0) + 1
    const rows = sides.map(side => {
      const before = sets.filter(s => s.side === side).slice(-1)[0]
      const row = addSet(exercise.id, next, exercise.target_reps, before?.weight ?? null, side)
      return { ...row, reps: null, completed_at: null, notes: null } as SessionSet
    })
    onSets(all => [...all, ...rows])
  }

  const dropLast = () => {
    const n = numbers[numbers.length - 1]
    if (n == null || numbers.length <= 1) return
    sets.filter(s => s.set_number === n).forEach(s => deleteSet(s.id))
    onSets(all => all.filter(s => s.set_number !== n))
  }

  return (
    <article id={`ex-${exercise.id}`} className="card overflow-hidden scroll-mt-28" data-exercise={exercise.name}>
      <button type="button" onClick={onToggle} aria-expanded={open}
        className="w-full flex items-center gap-3 px-4 py-3.5 text-left min-h-[68px]">
        <span className={`grid place-items-center h-9 w-9 rounded-full shrink-0 num text-[13px] font-extrabold ${
          complete ? 'bg-plate text-on-plate' : done.length > 0 ? 'bg-plate-tint text-plate-ink' : 'bg-raised text-muted'}`}>
          {complete ? <Icon name="check" className="h-5 w-5" weight={3} /> : `${done.length}/${sets.length}`}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block font-extrabold leading-tight ${open ? 'text-xl' : 'text-[17px] truncate'}`}>{exercise.name}</span>
          {!open && <span className="block text-[13px] text-muted truncate mt-0.5">{summary}</span>}
        </span>
        <Icon name="down" className={`h-5 w-5 text-muted shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="px-4 pb-4">
          <div className="flex flex-wrap gap-1.5">
            <span className="chip bg-plate-tint text-plate-ink text-[13px]">
              {exercise.target_sets} × {target} {unit}{exercise.unilateral && ' each side'}
            </span>
            {(exercise.notes ?? '').split(' · ').filter(Boolean).map(n => (
              <span key={n} className="chip bg-raised text-ink text-[13px]">{n}</span>
            ))}
          </div>
          {cue && <p className="text-sm text-muted mt-2.5 leading-snug">{cue}</p>}

          {/* Only worth showing if something was actually logged. */}
          {last && hasLast && <LastTime last={last} loadable={exercise.loadable} unit={unit} />}

          <div className="mt-4 space-y-1.5">
            {numbers.map(n => {
              const row = sides.map(side => sets.find(s => s.set_number === n && s.side === side)).filter(Boolean) as SessionSet[]
              const current = row.find(s => s.id === active?.id)
              return (
                <div key={n}>
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 shrink-0 text-sm font-extrabold num text-muted">{n}</span>
                    {row.map(s => (
                      <SetChip key={s.id} set={s} active={s.id === active?.id} locked={locked}
                        text={setText(s, exercise.loadable, unit, target)}
                        before={!exercise.unilateral ? prev.get(`${n}.${s.side}`) : undefined}
                        beforeText={p => setText(p, exercise.loadable, unit)}
                        onPick={() => onPick(s)} onTick={() => onTick(s)} />
                    ))}
                  </div>
                  {current && (
                    <SetEditor key={current.id} set={current} loadable={exercise.loadable} unit={unit} target={target}
                      rehab={operatedSide != null && operatedSide === current.side}
                      before={prev.get(`${n}.${current.side}`)}
                      onEdit={patch => onEdit(current.id, patch)} />
                  )}
                </div>
              )
            })}
          </div>

          {!locked && (
            <div className="flex gap-5 mt-1 pl-6">
              <button onClick={addAnother} className="h-11 text-sm font-bold">Add a set</button>
              {numbers.length > 1 && <button onClick={dropLast} className="h-11 text-sm font-bold text-muted">Remove last set</button>}
            </div>
          )}
        </div>
      )}
    </article>
  )
}

/** One set at a glance. Tap the numbers to change them, the circle to tick it. */
function SetChip({ set, active, locked, text, before, beforeText, onPick, onTick }: {
  set: SessionSet; active: boolean; locked: boolean; text: string
  before?: { reps: number | null; weight: number | null }
  beforeText: (p: { reps: number | null; weight: number | null }) => string
  onPick: () => void; onTick: () => void
}) {
  const where = `set ${set.set_number}${set.side !== 'both' ? ` ${SIDE_NAME[set.side]}` : ''}`
  return (
    <div className={`flex-1 min-w-0 flex items-center rounded-2xl transition ${
      set.completed ? 'bg-plate-tint' : active ? 'bg-raised' : ''} ${active ? 'ring-2 ring-plate' : ''}`}>
      <button type="button" onClick={onPick} disabled={locked} aria-label={`Change ${where}`} aria-pressed={active}
        className="flex-1 min-w-0 h-12 pl-3 flex items-center gap-2 text-left whitespace-nowrap">
        {set.side !== 'both' && <span className="text-[13px] font-extrabold text-muted">{SIDE_LETTER[set.side]}</span>}
        <span className={`num font-bold text-[15px] ${set.completed ? 'text-ink' : 'text-muted'}`} style={{ fontStretch: '92%' }}>{text}</span>
        {before && !set.completed && !active && <span className="ml-auto text-[13px] text-muted num">last {beforeText(before)}</span>}
      </button>
      {!locked && (
        <button type="button" onClick={onTick} aria-label={set.completed ? 'Mark set incomplete' : 'Mark set complete'}
          className="h-12 w-11 shrink-0 grid place-items-center active:scale-90 transition">
          <span className={`h-7 w-7 rounded-full grid place-items-center ${set.completed ? 'bg-plate text-on-plate' : 'border-2 border-faint'}`}>
            {set.completed && <Icon name="check" className="h-4 w-4" weight={3.5} />}
          </span>
        </button>
      )}
    </div>
  )
}

/** The set you're on, big enough to read and hit between reps. */
function SetEditor({ set, loadable, unit, target, rehab, before, onEdit }: {
  set: SessionSet; loadable: boolean; unit: string; target: string; rehab: boolean
  before?: { reps: number | null; weight: number | null }
  onEdit: (patch: Partial<SessionSet>) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [])
  return (
    <div ref={ref} className="my-1.5 rounded-2xl bg-raised p-3 scroll-mt-32 scroll-mb-40">
      <div className="flex items-baseline justify-between gap-3 px-1 mb-2 text-sm">
        <span className="font-extrabold">
          Set {set.set_number}{set.side !== 'both' && `, ${SIDE_NAME[set.side]} leg`}
          {rehab && <span className="font-semibold text-muted"> (rehab side)</span>}
        </span>
        {before && <span className="text-muted num shrink-0">Last time <b className="text-ink">{setText(before, loadable, unit)}</b></span>}
      </div>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${loadable ? 2 : 1}, minmax(0, 1fr))` }}>
        <div>
          <Stepper large label={unit} value={set.reps} onChange={reps => onEdit({ reps })} placeholder={target} />
          <p className="text-center text-[13px] text-muted mt-1">{unit}</p>
        </div>
        {loadable && (
          <div>
            <Stepper large label="Weight in kg" value={set.weight} onChange={weight => onEdit({ weight })} step={2.5} placeholder="0" />
            <p className="text-center text-[13px] text-muted mt-1">kg</p>
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * Last session's numbers for this exercise — the basis for today's decision.
 * Collapsed it is the one-line summary; opened it is every set you logged,
 * because "3×9 @ 12kg" hides which set was the one that fell short.
 */
function LastTime({ last, loadable, unit }: { last: LastPerformance; loadable: boolean; unit: string }) {
  const [open, setOpen] = useState(false)

  const parts = last.sides.filter(s => s.setsCompleted > 0).map(s => {
    const load = loadable && s.topWeight != null ? ` @ ${fmtWeight(s.topWeight)} kg` : ''
    return `${SIDE_LETTER[s.side]} ${s.setsCompleted}×${Math.round(s.totalReps / s.setsCompleted)}${load}`.trim()
  })

  // Columns follow how it was actually logged, not how it is prescribed now:
  // an exercise can have changed from two-legged to single-leg since.
  const sides = (['both', 'left', 'right'] as Side[]).filter(side => last.sets.some(s => s.side === side))
  const numbers = [...new Set(last.sets.map(s => s.set_number))].sort((a, b) => a - b)
  const bySet = new Map(last.sets.map(s => [`${s.set_number}.${s.side}`, s]))

  return (
    <div className="mt-3 rounded-2xl border border-line overflow-hidden">
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
        className="w-full text-left px-3.5 py-2.5 flex items-center gap-2 min-h-[48px]">
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-bold">
            Last time, {prettyDate(last.date)}
            {last.knee_pain != null && <span className="font-medium text-muted"> (knee {last.knee_pain}/10)</span>}
          </span>
          {!open && <span className="block text-[13px] text-muted num mt-0.5">{parts.join(', ')}</span>}
          {last.hitAllTargets && (
            <span className="block text-[13px] font-semibold text-good mt-0.5">You hit every target. Consider a step up.</span>
          )}
        </span>
        <Icon name="down" className={`h-5 w-5 text-muted shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <table className="w-full text-sm num border-t border-line">
          <thead>
            <tr className="text-[13px] text-muted">
              <th className="text-left font-semibold w-14 pl-3.5 py-1.5">Set</th>
              {sides.map(side => (
                <th key={side} className="text-left font-semibold py-1.5">
                  {side === 'both' ? unit : side === 'left' ? 'Left' : 'Right'}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {numbers.map(n => (
              <tr key={n} className="border-t border-line">
                <td className="pl-3.5 py-2 font-extrabold text-muted">{n}</td>
                {sides.map(side => {
                  const s = bySet.get(`${n}.${side}`)
                  return (
                    <td key={side} className={`py-2 ${s?.completed ? 'font-bold' : 'text-muted'}`}>
                      {!s ? '–' : s.completed ? setText(s, loadable && s.weight != null, unit) : 'skipped'}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

/* ---------------- Completed summary ---------------- */

function CompletedSummary({ session, onEdit }: { session: WorkoutSession; onEdit: () => void }) {
  const { plateFor } = useLibrary()
  const sets = (session.session_exercises ?? []).flatMap(setsOf)
  const volume = Math.round(sessionVolume(sets))
  const secs = session.started_at && session.completed_at
    ? (Date.parse(session.completed_at) - Date.parse(session.started_at)) / 1000 : 0
  const bits = [
    session.difficulty != null && `Effort ${session.difficulty}/10`,
    session.knee_pain != null && `Knee pain ${session.knee_pain}/10`,
    session.swelling && (session.swelling === 'none' ? 'No swelling' : `${session.swelling[0].toUpperCase()}${session.swelling.slice(1)} swelling`),
  ].filter(Boolean)

  return (
    <div className="card p-5">
      <div className="flex items-center gap-3">
        <span className="animate-load"><Plate plate={plateFor(session)} size={56} /></span>
        <div className="min-w-0 flex-1">
          <p className="display text-xl">Workout done</p>
          <p className="text-[13px] text-muted">{bits.length > 0 ? bits.join(' · ') : 'Not rated yet'}</p>
        </div>
        {session.rating != null ? <Rating value={session.rating} /> : <button onClick={onEdit} className="btn-ghost px-4 h-11 text-sm">Rate it</button>}
      </div>
      <div className="mt-5">
        <Figures items={[
          { value: `${sets.filter(s => s.completed).length}/${sets.length}`, label: 'sets' },
          ...(volume > 0 ? [{ value: volume.toLocaleString(), unit: 'kg', label: 'lifted' }] : []),
          // Longer than four hours means it was left running, not trained through.
          ...(secs > 60 && secs < 4 * 3600 ? [{ value: fmtDuration(secs), label: 'time' }] : []),
        ]} />
      </div>
      {session.notes && <p className="mt-4 pt-4 border-t border-line leading-relaxed">{session.notes}</p>}
    </div>
  )
}

/* ---------------- Finish sheet ---------------- */

const SWELLING: { value: Swelling; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'mild', label: 'Mild' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'severe', label: 'Severe' },
]

function FinishSheet({ open, onClose, session, left, onSaved }: {
  left: number; open: boolean; onClose: () => void; session: WorkoutSession; onSaved: (patch: Partial<WorkoutSession>) => void
}) {
  const [rating, setRating] = useState<number | null>(session.rating)
  const [difficulty, setDifficulty] = useState<number | null>(session.difficulty)
  const [pain, setPain] = useState<number | null>(session.knee_pain)
  const [swelling, setSwelling] = useState<Swelling | null>(session.swelling)
  const [notes, setNotes] = useState(session.notes ?? '')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setRating(session.rating); setDifficulty(session.difficulty)
    setPain(session.knee_pain); setSwelling(session.swelling); setNotes(session.notes ?? '')
  }, [open, session])

  const already = session.status === 'completed'

  const save = async () => {
    setBusy(true)
    const patch = { rating, difficulty, knee_pain: pain, swelling, notes: notes.trim() || null }
    try {
      if (already) { await updateSession(session.id, patch); onSaved(patch) }
      else {
        await completeSession(session.id, patch)
        onSaved({ ...patch, status: 'completed', completed_at: new Date().toISOString() })
      }
    } finally { setBusy(false) }
  }

  return (
    <Sheet open={open} onClose={onClose} title={already ? 'Edit workout' : 'How did it go?'}
      footer={
        <button onClick={save} disabled={busy} className="btn-plate w-full h-14 text-[17px]">
          {busy ? 'Saving…' : already ? 'Save changes' : 'Mark complete'}
        </button>
      }>
      <div className="space-y-6">
        {!already && left > 0 && (
          <p className="text-sm rounded-xl bg-raised px-4 py-3">{plural(left, 'set')} not ticked. You can still finish; they'll show as skipped.</p>
        )}
        <Stars value={rating} onChange={setRating} />

        {session.tracks_knee && (
          <>
            <div>
              <span className="label">Knee pain</span>
              <Scale10 graded value={pain} onChange={setPain} words={['None', 'Worst']} />
            </div>
            <div>
              <span className="label">Swelling afterwards</span>
              <div className="grid grid-cols-4 gap-1.5">
                {SWELLING.map(s => (
                  <Choice key={s.value} on={swelling === s.value} className="text-[13px] px-0"
                    onClick={() => setSwelling(swelling === s.value ? null : s.value)}>{s.label}</Choice>
                ))}
              </div>
            </div>
          </>
        )}

        <div>
          <span className="label">Effort</span>
          <Scale10 from={1} value={difficulty} onChange={setDifficulty} words={['Easy', 'Nothing left']} />
        </div>

        <div>
          <label className="label" htmlFor="notes">{session.tracks_knee ? 'Notes for the physio' : 'Notes'}</label>
          <textarea id="notes" className="field min-h-[88px]" placeholder="What felt good, what didn't, anything you changed"
            value={notes} onChange={e => setNotes(e.target.value)} />
        </div>
      </div>
    </Sheet>
  )
}

/* ---------------- Options sheet ---------------- */

function EditSheet({ open, onClose, session, onSaved, onDelete }: {
  open: boolean; onClose: () => void; session: WorkoutSession
  onSaved: (patch: Partial<WorkoutSession>) => void; onDelete: () => void
}) {
  const [date, setDate] = useState(session.scheduled_date)
  const [name, setName] = useState(session.name)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setDate(session.scheduled_date); setName(session.name)
  }, [open, session])

  const save = async () => {
    setBusy(true)
    const patch = { scheduled_date: date, name: name.trim() || session.name }
    try { await updateSession(session.id, patch); onSaved(patch) }
    finally { setBusy(false) }
  }

  const setStatus = async (status: WorkoutSession['status']) => {
    setBusy(true)
    const patch: Partial<WorkoutSession> = status === 'planned'
      ? { status, started_at: null, completed_at: null }
      : { status }
    try { await updateSession(session.id, patch); onSaved(patch) }
    finally { setBusy(false) }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Workout options">
      <div className="space-y-5">
        <RestPresets />
        <div>
          <label className="label" htmlFor="session-name">Name</label>
          <input id="session-name" className="field" value={name} onChange={e => setName(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="session-date">Date</label>
          <input id="session-date" type="date" className="field" value={date} onChange={e => setDate(e.target.value)} />
        </div>
        <button onClick={save} disabled={busy} className="btn-plate w-full h-14">Save changes</button>

        <div className="pt-5 border-t border-line grid grid-cols-2 gap-2">
          {session.status !== 'planned' && (
            <button onClick={() => setStatus('planned')} disabled={busy} className="btn-ghost h-12 text-sm">Reset to planned</button>
          )}
          {session.status !== 'skipped' && (
            <button onClick={() => setStatus('skipped')} disabled={busy} className="btn-ghost h-12 text-sm">Mark as skipped</button>
          )}
          <button onClick={onDelete} className="btn-danger h-12 text-sm col-span-2">Delete workout</button>
        </div>
      </div>
    </Sheet>
  )
}
