import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AddSheet } from './AddSheet'
import { WorkoutSheet } from './WorkoutSheet'
import { RunSheet } from './RunSheet'
import { whenSettled } from '../lib/queue'
import type { Run, WorkoutTemplate } from '../lib/types'

/**
 * Starting a workout and logging a run are the two things this app is for, so
 * they open from anywhere rather than belonging to one page. Pages re-read
 * whenever `changed` moves.
 */
interface Actions {
  add: (date?: string) => void
  openWorkout: (template: WorkoutTemplate, date?: string) => void
  openRun: (run?: Run | null, date?: string) => void
  notify: (message: string) => void
  changed: number
}

const Ctx = createContext<Actions | null>(null)

export function useActions(): Actions {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useActions needs an ActionsProvider above it')
  return ctx
}

type Open =
  | { kind: 'add'; date?: string }
  | { kind: 'workout'; template: WorkoutTemplate; date?: string }
  | { kind: 'run'; run: Run | null; date?: string }
  | null

export function ActionsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open>(null)
  const [changed, setChanged] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const close = useCallback(() => setOpen(null), [])
  const notify = useCallback((message: string) => {
    setToast(message)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(null), 2600)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  const done = useCallback((message?: string) => {
    setOpen(null)
    void whenSettled().then(() => setChanged(n => n + 1))
    if (message) notify(message)
  }, [notify])

  const value = useMemo<Actions>(() => ({
    add: date => setOpen({ kind: 'add', date }),
    openWorkout: (template, date) => setOpen({ kind: 'workout', template, date }),
    openRun: (run = null, date) => setOpen({ kind: 'run', run, date }),
    notify, changed,
  }), [notify, changed])

  return (
    <Ctx.Provider value={value}>
      {children}
      {open?.kind === 'add' && <AddSheet date={open.date} onClose={close} />}
      {open?.kind === 'workout' && <WorkoutSheet template={open.template} date={open.date} onClose={close} onDone={done} />}
      <RunSheet open={open?.kind === 'run'} run={open?.kind === 'run' ? open.run : null}
        date={open?.kind === 'run' ? open.date : undefined} onClose={close} onSaved={() => done()} />
      <div role="status" className="fixed inset-x-0 bottom-36 z-[60] flex justify-center px-6 pointer-events-none">
        {toast && <p className="animate-slideup rounded-full bg-ink text-ground text-sm font-bold px-5 py-3">{toast}</p>}
      </div>
    </Ctx.Provider>
  )
}
