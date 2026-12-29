import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Header, Page } from '../components/Header'
import { Sheet, Spinner, Toggle } from '../components/ui'
import { Icon } from '../components/Icon'
import { Plate, RUN_PLATE } from '../components/Plate'
import { WeekPlan } from '../components/WeekPlan'
import { useLibrary } from '../lib/plates'
import {
  createProgram, deleteProgram, ensureScheduledSessions, getProgram, getTemplates,
  updateProgram,
} from '../lib/api'
import type { Program, WorkoutTemplate } from '../lib/types'
import { plural } from '../lib/format'

/** Create or edit a program: what's in it, when it happens, what it tracks. */
export default function ProgramEdit() {
  const { id } = useParams<{ id: string }>()
  const nav = useNavigate()
  const isNew = id === 'new'

  const [program, setProgram] = useState<Program | null>(null)
  const [workouts, setWorkouts] = useState<WorkoutTemplate[]>([])
  const [loading, setLoading] = useState(!isNew)
  const [planned, setPlanned] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [day, setDay] = useState<string | null>(null)
  const { plateFor } = useLibrary()

  const load = useCallback(async () => {
    if (isNew) return
    const p = await getProgram(id!)
    setProgram(p)
    if (p) setWorkouts(await getTemplates(p.id))
    setLoading(false)
  }, [id, isNew])

  useEffect(() => { load() }, [load])

  const create = async () => {
    if (!name.trim()) return
    setBusy(true)
    try {
      const newId = await createProgram({ name: name.trim(), sort_order: Date.now() % 100000 })
      nav(`/program/${newId}`, { replace: true })
    } finally { setBusy(false) }
  }

  const patch = (p: Partial<Program>) => {
    setProgram(prev => prev && { ...prev, ...p })
    if (program) updateProgram(program.id, p)
  }

  const strength = workouts.filter(w => w.kind === 'strength')
  const warmup = workouts.find(w => w.kind === 'warmup')

  /** What happens on a weekday: a workout id, a run, or nothing. */
  const setDayTo = (weekday: string, what: string | 'run' | null) => {
    if (!program) return
    const schedule = { ...(program.schedule ?? {}) }
    delete schedule[weekday]
    const runDays = (program.run_days ?? []).filter(d => d !== Number(weekday))
    if (what === 'run') runDays.push(Number(weekday))
    else if (what) schedule[weekday] = what
    patch({ schedule, run_days: runDays })
    setDay(null)
  }

  const fillDiary = async () => {
    const n = await ensureScheduledSessions()
    setPlanned(n > 0
      ? `Added ${plural(n, 'workout')} to your calendar.`
      : 'The next two weeks are already planned.')
  }

  const destroy = async () => {
    if (!program) return
    if (!window.confirm(
      `Delete "${program.name}" and its workouts? Sessions you've already logged are kept in your history.`,
    )) return
    await deleteProgram(program.id)
    nav('/programs', { replace: true })
  }

  if (isNew) {
    return (
      <>
        <Header title="New program" back={() => nav('/programs')} />
        <Page>
          <div className="card p-5">
            <label className="label" htmlFor="program-name">What's it called?</label>
            <input id="program-name" className="field" autoFocus value={name} placeholder="Upper / lower split"
              onChange={e => setName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && create()} />
            <p className="mt-3 text-sm text-muted leading-relaxed">
              A program groups workouts together and can repeat every week. You'll add the workouts next.
            </p>
          </div>
          <button onClick={create} disabled={busy || !name.trim()} className="btn-primary w-full h-14 text-[17px]">
            {busy ? 'Creating…' : 'Create program'}
          </button>
        </Page>
      </>
    )
  }

  if (loading) return <><Header title="Program" back={() => nav('/programs')} /><Spinner /></>
  if (!program) return (
    <><Header title="Program" back={() => nav('/programs')} />
      <Page><p className="card p-5 text-bad">That program no longer exists.</p></Page>
    </>
  )

  const dayName = day != null
    ? new Date(2024, 0, 7 + Number(day)).toLocaleDateString(undefined, { weekday: 'long' }) : ''
  const dayNow = day == null ? null : (program.schedule ?? {})[day] ?? ((program.run_days ?? []).includes(Number(day)) ? 'run' : null)

  return (
    <>
      <Header title={program.name} subtitle={plural(strength.length, 'workout')} back={() => nav('/programs')} />
      <Page>
        <section>
          <h2 className="section mb-2">Every week</h2>
          <div className="card p-4">
            {strength.length === 0 ? (
              <p className="text-sm text-muted">Add a workout first, then choose which days it falls on.</p>
            ) : (
              <>
                <WeekPlan program={program} workouts={strength} onDay={setDay} />
                <p className="mt-3 text-[13px] text-muted leading-relaxed">
                  Tap a day to change it. Workouts go on your calendar two weeks ahead.
                </p>
                <button onClick={fillDiary} className="btn-ghost w-full h-12 mt-3 text-sm">Add the next two weeks now</button>
                {planned && <p className="mt-2.5 text-sm font-semibold text-good" role="status">{planned}</p>}
              </>
            )}
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between gap-3 mb-1">
            <h2 className="section">Workouts</h2>
            <Link to={`/workout/new?program=${program.id}`} className="h-11 inline-flex items-center gap-1.5 text-sm font-bold"><Icon name="plus" className="h-4 w-4" weight={3} />Add</Link>
          </div>

          {workouts.length === 0 ? (
            <div className="card p-6 text-center">
              <p className="text-muted">No workouts in this program yet.</p>
              <Link to={`/workout/new?program=${program.id}`} className="btn-primary mt-4 px-6 h-12">Build the first one</Link>
            </div>
          ) : (
            <div className="card overflow-hidden divide-y divide-line">
              {workouts.map(w => (
                <Link key={w.id} to={`/workout/${w.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-raised transition">
                  <Plate plate={plateFor({ id: w.id, name: w.name })} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold truncate">{w.name}</span>
                    <span className="block text-[13px] text-muted truncate">
                      {w.kind === 'warmup' ? 'Shared by the workouts below' : w.description || 'No description'}
                    </span>
                  </span>
                  <Icon name="next" className="h-5 w-5 text-muted shrink-0" />
                </Link>
              ))}
            </div>
          )}

          {!warmup && strength.length > 0 && (
            <p className="mt-2.5 text-[13px] text-muted leading-relaxed">
              Add a shared warm up and every workout here can include it automatically.
            </p>
          )}
        </section>

        <section>
          <h2 className="section mb-2">Details</h2>
          <div className="card p-4 space-y-4">
            <div>
              <label className="label" htmlFor="program-name">Name</label>
              <input id="program-name" className="field" value={program.name} onChange={e => patch({ name: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="program-desc">Description (optional)</label>
              <input id="program-desc" className="field" value={program.description ?? ''} placeholder="What this program is for"
                onChange={e => patch({ description: e.target.value || null })} />
            </div>
            <Toggle
              checked={program.tracks_knee}
              onChange={v => patch({ tracks_knee: v })}
              label="Track knee pain and swelling"
              hint="Asks about your knee when you finish, and compares left and right in Progress"
            />
          </div>
        </section>

        <div>
          <button onClick={destroy} className="btn-danger w-full h-12 text-sm">Delete this program</button>
          <p className="mt-2 text-[13px] text-muted text-center">Everything you've already logged is kept.</p>
        </div>
      </Page>

      <Sheet open={day != null} onClose={() => setDay(null)} title={dayName}>
        <div className="space-y-1">
          {strength.map(w => (
            <DayOption key={w.id} on={dayNow === w.id} onClick={() => setDayTo(day!, w.id)} label={w.name}
              badge={<Plate plate={plateFor({ id: w.id, name: w.name })} />} />
          ))}
          <DayOption on={dayNow === 'run'} onClick={() => setDayTo(day!, 'run')} label="Run" badge={<Plate plate={RUN_PLATE} />} />
          <DayOption on={dayNow == null} onClick={() => setDayTo(day!, null)} label="Rest"
            badge={<span className="h-11 w-11 rounded-full border-2 border-dashed border-faint" />} />
        </div>
      </Sheet>
    </>
  )
}

function DayOption({ on, onClick, label, badge }: { on: boolean; onClick: () => void; label: string; badge: ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={on} className={`w-full flex items-center gap-3 p-2 rounded-2xl text-left ${on ? 'bg-raised' : ''}`}>
      {badge}<span className="flex-1 font-bold">{label}</span>{on && <Icon name="check" className="h-5 w-5 mr-2" weight={3} />}
    </button>
  )
}
