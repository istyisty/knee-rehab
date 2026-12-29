import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Header, Page } from '../components/Header'
import { Spinner, Toggle } from '../components/ui'
import { Icon } from '../components/Icon'
import { useLibrary } from '../lib/plates'
import { Stepper } from '../components/Stepper'
import { ExercisePicker } from '../components/ExercisePicker'
import {
  addTemplateExercise, createTemplate, deleteTemplate, getProgram, getTemplate,
  getTemplateExercises, getTemplates, removeTemplateExercise, reorderTemplateExercises,
  updateTemplate, updateTemplateExercise,
} from '../lib/api'
import type { Program, TemplateExercise, WorkoutTemplate } from '../lib/types'
import { UNIT_LABEL, fmtRepTarget } from '../lib/format'

/** Create or edit one workout: its details and the exercises inside it. */
export default function WorkoutEdit() {
  const { id } = useParams<{ id: string }>()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const isNew = id === 'new'

  const [template, setTemplate] = useState<WorkoutTemplate | null>(null)
  const [program, setProgram] = useState<Program | null>(null)
  const [items, setItems] = useState<TemplateExercise[]>([])
  const [hasWarmup, setHasWarmup] = useState(false)
  const [loading, setLoading] = useState(true)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [openRow, setOpenRow] = useState<string | null>(null)
  const { plateFor, refresh } = useLibrary()

  const programId = params.get('program') ?? template?.program_id ?? null

  const load = useCallback(async () => {
    if (isNew) { setLoading(false); return }
    const t = await getTemplate(id!)
    setTemplate(t)
    if (t) {
      setItems(await getTemplateExercises(t.id))
      if (t.program_id) {
        const siblings = await getTemplates(t.program_id)
        setHasWarmup(siblings.some(s => s.kind === 'warmup' && s.id !== t.id))
      }
    }
    setLoading(false)
  }, [id, isNew])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (programId) getProgram(programId).then(setProgram).catch(() => {})
  }, [programId])

  // A brand new workout needs a row before exercises can hang off it.
  const create = async (kind: 'strength' | 'warmup') => {
    try {
      const newId = await createTemplate({
        name: kind === 'warmup' ? 'Warm Up' : 'New workout',
        kind,
        program_id: programId,
        include_warmup: kind === 'strength',
        sort_order: Date.now() % 100000,
      })
      void refresh()
      nav(`/workout/${newId}`, { replace: true })
    } catch (e: any) {
      setErr(e.message ?? 'Could not create that workout')
    }
  }

  const patch = (p: Partial<WorkoutTemplate>) => {
    setTemplate(prev => prev && { ...prev, ...p })
    if (template) updateTemplate(template.id, p)
  }

  const addExercise = async (exercise: any, sets: number, reps: number, repsMax: number | null) => {
    if (!template) return
    try {
      const row = await addTemplateExercise(template.id, exercise, sets, reps, repsMax, items.length)
      setItems(prev => [...prev, row])
    } catch (e: any) {
      setErr(e.message?.includes('duplicate')
        ? `${exercise.name} is already in this workout`
        : e.message)
    }
  }

  const move = async (index: number, delta: number) => {
    const next = [...items]
    const target = index + delta
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    setItems(next)
    await reorderTemplateExercises(next.map(i => i.id))
  }

  const remove = async (row: TemplateExercise) => {
    setItems(prev => prev.filter(i => i.id !== row.id))
    await removeTemplateExercise(row.id)
  }

  const destroy = async () => {
    if (!template) return
    if (!window.confirm(`Delete "${template.name}"? Workouts already logged from it are kept.`)) return
    await deleteTemplate(template.id)
    nav(programId ? `/program/${programId}` : '/programs', { replace: true })
  }

  if (loading) return <><Header title="Workout" back={() => nav(-1)} /><Spinner /></>

  if (isNew) {
    return (
      <>
        <Header title="New workout" subtitle={program ? `In ${program.name}` : undefined} back={() => nav(-1)} />
        <Page>
          <button onClick={() => create('strength')} className="card w-full p-5 text-left active:scale-[.99] transition">
            <span className="section block">Build a workout</span>
            <span className="block mt-1 text-sm text-muted leading-relaxed">Pick exercises from the library and set your targets.</span>
          </button>
          <button onClick={() => create('warmup')} className="card w-full p-5 text-left active:scale-[.99] transition">
            <span className="section block">Build a shared warm up</span>
            <span className="block mt-1 text-sm text-muted leading-relaxed">
              Added to the start of any workout in this program that asks for it, so you only keep it in one place.
            </span>
          </button>
          {err && <p className="text-sm text-bad">{err}</p>}
        </Page>
      </>
    )
  }

  if (!template) return (
    <><Header title="Workout" back={() => nav(-1)} />
      <Page><p className="card p-5 text-bad">That workout no longer exists.</p></Page>
    </>
  )

  const isWarmup = template.kind === 'warmup'
  const edit = (row: TemplateExercise, p: Partial<TemplateExercise>) => {
    setItems(prev => prev.map(x => x.id === row.id ? { ...x, ...p } : x))
    updateTemplateExercise(row.id, p as Record<string, unknown>)
  }

  return (
    <div className={`plate-${plateFor({ id: template.id, name: template.name }).colour}`}>
      <Header title={template.name} subtitle={program ? program.name : 'No program'} back={() => nav(-1)} />
      <Page>
        <section>
          <div className="flex items-center justify-between gap-3 mb-1">
            <h2 className="section">Exercises</h2>
            <button onClick={() => setPickerOpen(true)} aria-label="Add an exercise" className="h-11 inline-flex items-center gap-1.5 text-sm font-bold"><Icon name="plus" className="h-4 w-4" weight={3} />Add</button>
          </div>

          {items.length === 0 ? (
            <div className="card p-6 text-center">
              <p className="text-muted">Nothing in here yet.</p>
              <button onClick={() => setPickerOpen(true)} className="btn-primary mt-4 px-6 h-12">Pick from the library</button>
            </div>
          ) : (
            <div className="card overflow-hidden divide-y divide-line">
              {items.map((row, i) => {
                const open = openRow === row.id
                const unit = UNIT_LABEL[row.exercises?.unit ?? 'reps']
                const step = row.exercises?.unit === 'metres' ? 100 : 1
                return (
                  <div key={row.id}>
                    <button onClick={() => setOpenRow(open ? null : row.id)} aria-expanded={open}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left">
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">{row.exercises?.name}</span>
                        <span className="block text-[13px] text-muted">
                          {row.target_sets} × {fmtRepTarget(row.target_reps, row.target_reps_max)} {unit}
                          {row.exercises?.unilateral && ' each side'}
                          {!open && row.notes && ` · ${row.notes}`}
                        </span>
                      </span>
                      <Icon name="down" className={`h-5 w-5 text-muted shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>

                    {open && (
                      <div className="px-4 pb-4 space-y-3">
                        <div className="grid gap-2 grid-cols-2">
                          <div className={row.target_reps_max != null ? 'col-span-2' : ''}>
                            <span className="label">Sets</span>
                            <Stepper label="Sets" value={row.target_sets} min={1} onChange={v => edit(row, { target_sets: v ?? 1 })} />
                          </div>
                          <div>
                            <span className="label">{row.target_reps_max != null ? `From (${unit})` : unit[0].toUpperCase() + unit.slice(1)}</span>
                            <Stepper label={unit} value={row.target_reps} min={1} step={step} onChange={v => edit(row, { target_reps: v ?? 1 })} />
                          </div>
                          {row.target_reps_max != null && (
                            <div>
                              <span className="label">To</span>
                              <Stepper label={`Most ${unit}`} value={row.target_reps_max} min={row.target_reps} step={step}
                                onChange={v => edit(row, { target_reps_max: v ?? row.target_reps })} />
                            </div>
                          )}
                        </div>
                        <button onClick={() => edit(row, { target_reps_max: row.target_reps_max == null ? row.target_reps + 2 : null })}
                          className="h-9 text-sm font-bold">
                          {row.target_reps_max == null ? 'Make it a range' : 'Use a fixed target'}
                        </button>
                        <div>
                          <span className="label">How to do it</span>
                          <input className="field" value={row.notes ?? ''} aria-label={`Notes for ${row.exercises?.name ?? 'exercise'}`}
                            placeholder="Rest, tempo, band colour" onChange={e => edit(row, { notes: e.target.value || null })} />
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="btn-ghost h-11 w-14"><Icon name="up" className="h-5 w-5" /></button>
                          <button onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Move down" className="btn-ghost h-11 w-14"><Icon name="down" className="h-5 w-5" /></button>
                          <button onClick={() => remove(row)} className="btn-danger h-11 px-5 text-sm ml-auto">Remove</button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section>
          <h2 className="section mb-2">Details</h2>
          <div className="card p-4 space-y-4">
            <div>
              <label className="label" htmlFor="workout-name">Name</label>
              <input id="workout-name" className="field" value={template.name} onChange={e => patch({ name: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="workout-desc">Description (optional)</label>
              <input id="workout-desc" className="field" value={template.description ?? ''} placeholder="What this session is for"
                onChange={e => patch({ description: e.target.value || null })} />
            </div>
            {!isWarmup && hasWarmup && (
              <Toggle checked={template.include_warmup} onChange={v => patch({ include_warmup: v })}
                label="Start with the shared warm up" hint="Adds this program's warm up to every session" />
            )}
          </div>
        </section>

        {err && <p className="text-sm text-bad">{err}</p>}
        <div>
          <button onClick={destroy} className="btn-danger w-full h-12 text-sm">Delete this workout</button>
          <p className="mt-2 text-[13px] text-muted text-center">Sessions you've already logged from it are kept.</p>
        </div>
      </Page>

      <ExercisePicker open={pickerOpen} onClose={() => setPickerOpen(false)} onPick={addExercise}
        excludeIds={items.map(i => i.exercise_id)} />
    </div>
  )
}
