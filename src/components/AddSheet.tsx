import { Link } from 'react-router-dom'
import { useLibrary } from '../lib/plates'
import { prettyDate, todayISO } from '../lib/format'
import type { WorkoutTemplate } from '../lib/types'
import { useActions } from './Actions'
import { Icon } from './Icon'
import { Plate, RUN_PLATE } from './Plate'
import { Sheet } from './ui'

/** Step one of doing anything: which workout, or a run. */
export function AddSheet({ date, onClose }: { date?: string; onClose: () => void }) {
  const { programs, templates } = useLibrary()
  const { openRun } = useActions()
  const loose = templates.filter(t => !t.program_id)
  const future = date != null && date > todayISO()

  return (
    <Sheet open onClose={onClose} title={date && date !== todayISO() ? `Add to ${prettyDate(date)}` : 'What are you doing?'}>
      <div className="space-y-6">
        {!future && (
          <button onClick={() => openRun(null, date)} className="w-full flex items-center gap-3 min-h-[60px] text-left active:opacity-70">
            <Plate plate={RUN_PLATE} />
            <span className="flex-1 font-bold">Log a run</span>
            <Icon name="next" className="h-5 w-5 text-muted" />
          </button>
        )}

        {programs.map(p => {
          const items = templates.filter(t => t.program_id === p.id)
          return items.length > 0 && (
            <section key={p.id}>
              <h3 className="section mb-1">{p.name}</h3>
              <Options items={items} date={date} />
            </section>
          )
        })}
        {loose.length > 0 && (
          <section><h3 className="section mb-1">Not in a program</h3><Options items={loose} date={date} /></section>
        )}

        {templates.length === 0 && (
          <div className="text-center py-4">
            <p className="text-sm text-muted">You haven't built any workouts yet.</p>
            <Link to="/programs" onClick={onClose} className="btn-primary px-5 h-12 mt-4">Build one</Link>
          </div>
        )}
      </div>
    </Sheet>
  )
}

function Options({ items, date }: { items: WorkoutTemplate[]; date?: string }) {
  const { plateFor } = useLibrary()
  const { openWorkout } = useActions()
  // The shared warm up can be done alone, but it is rarely what you came for.
  const sorted = [...items].sort((a, b) => Number(a.kind === 'warmup') - Number(b.kind === 'warmup'))
  return (
    <div>
      {sorted.map(t => (
        <button key={t.id} onClick={() => openWorkout(t, date)}
          className="w-full flex items-center gap-3 min-h-[60px] py-2 text-left active:opacity-70">
          <Plate plate={plateFor({ id: t.id, name: t.name })} />
          <span className="min-w-0 flex-1">
            <span className="block font-bold truncate">{t.name}</span>
            <span className="block text-[13px] text-muted truncate">
              {t.kind === 'warmup' ? 'On its own' : t.description}
            </span>
          </span>
          <Icon name="next" className="h-5 w-5 text-muted" />
        </button>
      ))}
    </div>
  )
}
