import { useLibrary } from '../lib/plates'
import type { Program, WorkoutTemplate } from '../lib/types'
import { WEEKDAY_LABELS } from '../lib/format'
import { Plate, RUN_PLATE } from './Plate'

/** A program's repeating week. Tappable when there's something to change. */
export function WeekPlan({ program, workouts, onDay }: {
  program: Program; workouts: WorkoutTemplate[]; onDay?: (day: string) => void
}) {
  const { plateFor } = useLibrary()
  return (
    <div className="grid grid-cols-7">
      {WEEKDAY_LABELS.map(d => {
        const w = workouts.find(x => x.id === (program.schedule ?? {})[d.n])
        const run = (program.run_days ?? []).includes(Number(d.n))
        const what = w ? w.name : run ? 'Run' : 'Rest'
        const inner = (
          <>
            <span className="text-[13px] font-semibold text-muted">{d.label}</span>
            {w ? <Plate plate={plateFor({ id: w.id, name: w.name })} size={36} />
              : run ? <Plate plate={RUN_PLATE} size={36} />
              : <span className="h-9 w-9 grid place-items-center" aria-hidden="true"><span className={onDay ? 'h-9 w-9 rounded-full border-2 border-dashed border-line' : 'h-1.5 w-3 rounded-full bg-line'} /></span>}
          </>
        )
        const cls = 'flex flex-col items-center gap-1.5 py-1.5'
        return onDay
          ? <button key={d.n} type="button" onClick={() => onDay(d.n)} aria-label={`${d.label}: ${what}`} className={`${cls} active:scale-95 transition`}>{inner}</button>
          : <div key={d.n} className={cls} title={what}>{inner}</div>
      })}
    </div>
  )
}
