import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Header, Page } from '../components/Header'
import { Empty, Spinner } from '../components/ui'
import { Icon } from '../components/Icon'
import { Plate } from '../components/Plate'
import { WeekPlan } from '../components/WeekPlan'
import { useActions } from '../components/Actions'
import { getPrograms, getTemplates } from '../lib/api'
import { useLibrary } from '../lib/plates'
import { Unreachable } from '../components/Unreachable'
import { describe } from '../lib/health'
import type { Program, WorkoutTemplate } from '../lib/types'

/** Every workout you can do, by program. Tap one to see it, start it or plan it. */
export default function Programs() {
  const [programs, setPrograms] = useState<Program[]>([])
  const [workouts, setWorkouts] = useState<WorkoutTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const { plateFor, refresh } = useLibrary()
  const { openWorkout } = useActions()

  const load = useCallback(async () => {
    setErr(null)
    try {
      const [ps, ts] = await Promise.all([getPrograms(), getTemplates()])
      setPrograms(ps); setWorkouts(ts)
      void refresh()
    } catch (e) { setErr(describe(e)) }
    finally { setLoading(false) }
  }, [refresh])

  useEffect(() => { load() }, [load])

  return (
    <>
      <Header title="Workouts" action={
        <Link to="/program/new" className="btn-ghost bg-surface h-11 px-4 text-sm" aria-label="New program">New program</Link>
      } />
      <Page>
        {loading ? <Spinner />
          : err ? <Unreachable onRetry={load} detail={err} />
          : programs.length === 0 ? (
          <Empty
            title="No programs yet"
            body="A program is a set of workouts you repeat: a rehab block, a strength split, whatever you're doing."
            action={<Link to="/program/new" className="btn-primary px-6 h-12">Create one</Link>}
          />
        ) : programs.map(p => {
          const items = workouts.filter(w => w.program_id === p.id)
            .sort((a, b) => Number(a.kind === 'warmup') - Number(b.kind === 'warmup') || a.sort_order - b.sort_order)
          const scheduled = Object.keys(p.schedule ?? {}).length > 0 || (p.run_days ?? []).length > 0
          return (
            <section key={p.id}>
              <div className="flex items-center gap-2 mb-1">
                <h2 className="section min-w-0 truncate">{p.name}</h2>
                {p.tracks_knee && <span className="chip bg-good-tint text-good">Rehab</span>}
                <Link to={`/program/${p.id}`} aria-label={`Edit ${p.name}`} className="ml-auto h-11 inline-flex items-center gap-1.5 text-sm font-bold shrink-0">
                  <Icon name="edit" className="h-4 w-4" />Edit
                </Link>
              </div>
              <div className="card overflow-hidden">
                {scheduled && <div className="p-3 border-b border-line"><WeekPlan program={p} workouts={items} /></div>}
                {items.length === 0 ? (
                  <Link to={`/program/${p.id}`} className="block px-4 py-5 text-sm font-bold">Add the first workout</Link>
                ) : (
                  <div className="divide-y divide-line">
                    {items.map(w => (
                      <button key={w.id} onClick={() => openWorkout(w)}
                        className="w-full flex items-center gap-3 px-4 py-3 text-left active:bg-raised transition">
                        <Plate plate={plateFor({ id: w.id, name: w.name })} />
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold truncate">{w.name}</span>
                          <span className="block text-[13px] text-muted truncate">
                            {w.description || (w.kind === 'warmup' ? 'Shared warm up' : 'Tap to see what is in it')}
                          </span>
                        </span>
                        <Icon name="next" className="h-5 w-5 text-muted shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )
        })}
      </Page>
    </>
  )
}
