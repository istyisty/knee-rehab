import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getTemplateExercises, planSession } from '../lib/api'
import { useLibrary } from '../lib/plates'
import type { TemplateExercise, WorkoutTemplate } from '../lib/types'
import { UNIT_LABEL, addDays, fmtRepTarget, fromISO, prettyDate, toISO, todayISO } from '../lib/format'
import { Icon } from './Icon'
import { Sheet, Spinner } from './ui'

/** What is in a workout, and the choice to do it now or put it on a day. */
export function WorkoutSheet({ template, date: initial, onClose, onDone }: {
  template: WorkoutTemplate; date?: string; onClose: () => void; onDone: (message?: string) => void
}) {
  const nav = useNavigate()
  const { templates, plateFor } = useLibrary()
  const [items, setItems] = useState<{ warmup: TemplateExercise[]; own: TemplateExercise[] } | null>(null)
  const today = todayISO()
  const [date, setDate] = useState(initial ?? today)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    const warm = template.include_warmup
      ? templates.find(t => t.kind === 'warmup' && t.program_id === template.program_id) : undefined
    Promise.all([warm ? getTemplateExercises(warm.id) : [], getTemplateExercises(template.id)])
      .then(([warmup, own]) => setItems({ warmup, own }))
      .catch(() => setItems({ warmup: [], own: [] }))
  }, [template, templates])

  const plan = async (start: boolean) => {
    setBusy(true); setErr(null)
    try {
      const id = await planSession(template.id, date)
      if (start) { onDone(); nav(`/session/${id}?start=1`) }
      else onDone(`Added to ${prettyDate(date)}`)
    } catch (e: any) {
      setErr(e.message ?? 'Could not plan that workout'); setBusy(false)
    }
  }

  const fortnight = Array.from({ length: 14 }, (_, i) => toISO(addDays(new Date(), i)))
  // Reached from a day outside the next fortnight: offer that day first.
  const days = initial && !fortnight.includes(initial) ? [initial, ...fortnight] : fortnight
  const isToday = date === today
  const past = date < today

  return (
    <Sheet open onClose={onClose} title={template.name} className={`plate-${plateFor({ id: template.id, name: template.name }).colour}`}
      footer={
        <>
          {err && <p className="text-sm text-bad mb-2">{err}</p>}
          <div className="flex gap-2">
            {isToday
              ? <>
                <button className="btn-ghost h-14 px-5" disabled={busy} onClick={() => plan(false)}>Save for later</button>
                <button className="btn-plate h-14 flex-1 text-[17px]" disabled={busy} onClick={() => plan(true)}>{busy ? 'Starting…' : 'Start now'}</button>
              </>
              : <button className="btn-plate h-14 flex-1 text-[17px]" disabled={busy} onClick={() => plan(past)}>
                {busy ? 'Adding…' : past ? `Log it for ${prettyDate(date)}` : `Add to ${prettyDate(date)}`}
              </button>}
          </div>
        </>
      }>
      <div className="space-y-5">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-5 px-5" role="group" aria-label="Day">
          {days.map(d => (
            <button key={d} onClick={() => setDate(d)} aria-pressed={d === date} aria-label={prettyDate(d)}
              className={`shrink-0 w-[52px] h-16 rounded-2xl text-center transition ${d === date ? 'bg-plate text-on-plate' : 'bg-raised'}`}>
              <span className="block text-xs font-semibold opacity-80">
                {d === today ? 'Today' : fromISO(d).toLocaleDateString(undefined, { weekday: 'short' })}
              </span>
              <span className="block text-lg font-extrabold num leading-tight">{Number(d.slice(8))}</span>
            </button>
          ))}
        </div>

        {!items ? <Spinner /> : (
          <>
            {items.warmup.length > 0 && <List title="Warm up" rows={items.warmup} />}
            <List title={items.warmup.length > 0 ? 'Then' : 'Exercises'} rows={items.own} />
            <Link to={`/workout/${template.id}`} onClick={onClose} className="inline-flex items-center gap-2 h-11 text-sm font-bold">
              <Icon name="edit" className="h-5 w-5" />Edit this workout
            </Link>
          </>
        )}
      </div>
    </Sheet>
  )
}

function List({ title, rows }: { title: string; rows: TemplateExercise[] }) {
  return (
    <section>
      <h3 className="label">{title}</h3>
      {rows.length === 0 ? <p className="text-sm text-muted">Nothing in here yet. Edit it to add exercises.</p> : (
        <ul>
          {rows.map(r => (
            <li key={r.id} className="flex items-baseline justify-between gap-3 py-1.5">
              <span className="font-semibold min-w-0">{r.exercises?.name}</span>
              <span className="text-sm text-muted num shrink-0">
                {r.target_sets} × {fmtRepTarget(r.target_reps, r.target_reps_max)}
                {r.exercises && r.exercises.unit !== 'reps' && ` ${UNIT_LABEL[r.exercises.unit]}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
