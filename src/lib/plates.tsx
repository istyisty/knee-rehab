import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getPrograms, getTemplates } from './api'
import { cacheGet } from './cache'
import type { Program, WorkoutTemplate } from './types'

/**
 * Which colour and letters a workout wears. Derived from its place in the
 * library rather than stored, so nothing needs migrating and a new workout
 * gets a plate the moment it exists.
 */
const COLOURS = ['blue', 'yellow', 'green', 'violet', 'teal', 'magenta'] as const
export type PlateColour = typeof COLOURS[number] | 'steel' | 'run'

export interface PlateStyle { colour: PlateColour; mark: string }

/** "Strength A - Gym" -> SA, "Push (A) - Heavy Power" -> PA, "Plyos" -> PL. */
export function markFor(name: string): string {
  const head = name.split(/\s[-–]\s/)[0]
  const words = head.match(/[A-Za-z0-9]+/g) ?? []
  const mark = words.length > 1 ? words.slice(0, 2).map(w => w[0]).join('') : (words[0] ?? '?').slice(0, 2)
  return mark.toUpperCase()
}

interface Library {
  templates: WorkoutTemplate[]
  programs: Program[]
  plateFor: (w: { template_id?: string | null; id?: string; name: string }) => PlateStyle
  refresh: () => Promise<void>
}

const Ctx = createContext<Library | null>(null)

export function PlateProvider({ children }: { children: ReactNode }) {
  // Start from the last known library so colours never flash in late.
  const [templates, setTemplates] = useState<WorkoutTemplate[]>(() => cacheGet('templates') ?? [])
  const [programs, setPrograms] = useState<Program[]>(() => cacheGet('programs') ?? [])

  const refresh = useCallback(async () => {
    try {
      const [t, p] = await Promise.all([getTemplates(), getPrograms()])
      setTemplates(t); setPrograms(p)
    } catch { /* the page itself reports an unreachable server */ }
  }, [])
  useEffect(() => { void refresh() }, [refresh])

  const byId = useMemo(() => {
    const rank = new Map(programs.map((p, i) => [p.id, i]))
    const order = (t: WorkoutTemplate) => rank.get(t.program_id ?? '') ?? programs.length
    const map = new Map<string, PlateColour>()
    let n = 0
    ;[...templates]
      .sort((a, b) => order(a) - order(b) || a.sort_order - b.sort_order)
      .forEach(t => map.set(t.id, t.kind === 'warmup' ? 'steel' : COLOURS[n++ % COLOURS.length]))
    return map
  }, [templates, programs])

  /** Push (A) and Pull (A) would both be PA; add the letter that tells them apart. */
  const marks = useMemo(() => {
    const first = (n: string) => (n.match(/[A-Za-z0-9]+/) ?? [''])[0].toUpperCase()
    const out = new Map<string, string>()
    templates.forEach(t => {
      const mark = markFor(t.name)
      const rival = templates.find(o => markFor(o.name) === mark && first(o.name) !== first(t.name))
      if (!rival) return
      const mine = first(t.name), theirs = first(rival.name)
      const i = [...mine].findIndex((c, k) => c !== theirs[k])
      if (i > 0) out.set(t.name, mark[0] + mine[i] + mark.slice(1))
    })
    return out
  }, [templates])

  const plateFor = useCallback<Library['plateFor']>(w => {
    const known = byId.get(w.template_id ?? '') ?? (w.template_id === undefined ? byId.get(w.id ?? '') : undefined)
    // A workout whose template was deleted still needs a steady colour.
    const hash = [...w.name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
    return { colour: known ?? COLOURS[hash % COLOURS.length], mark: marks.get(w.name) ?? markFor(w.name) }
  }, [byId, marks])

  const value = useMemo(() => ({ templates, programs, plateFor, refresh }), [templates, programs, plateFor, refresh])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useLibrary(): Library {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useLibrary needs a PlateProvider above it')
  return ctx
}
