/**
 * Whether the data layer is reachable, and whether what's on screen came from
 * the local cache rather than the server.
 *
 * The app used to fail silently here: a read would throw, the page would sit
 * on its spinner forever, and the only clue was a wall of console errors.
 */

export type Reach = 'ok' | 'offline' | 'unreachable'

export interface Health {
  reach: Reach
  /** Showing a cached copy because the server could not be reached. */
  stale: boolean
  lastError: string | null
  /** Consecutive failed reads — a run of them suggests the backend is down, not the wifi. */
  failures: number
}

const listeners = new Set<(h: Health) => void>()
let health: Health = { reach: 'ok', stale: false, lastError: null, failures: 0 }

function emit(patch: Partial<Health>) {
  health = { ...health, ...patch }
  listeners.forEach(fn => fn(health))
}

export function subscribeHealth(fn: (h: Health) => void): () => void {
  listeners.add(fn)
  fn(health)
  return () => { listeners.delete(fn) }
}

export const getHealth = (): Health => health

export function markReachable() {
  if (health.reach === 'ok' && !health.stale && health.failures === 0) return
  emit({ reach: 'ok', stale: false, lastError: null, failures: 0 })
}

export function markUnreachable(error: unknown, servedFromCache = false) {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  emit({
    reach: offline ? 'offline' : 'unreachable',
    stale: servedFromCache,
    lastError: describe(error),
    failures: health.failures + 1,
  })
}

/** Turn a supabase-js / fetch failure into something worth putting on screen. */
export function describe(error: unknown): string {
  const msg = (error as any)?.message ?? String(error ?? '')
  if (!msg || /failed to fetch|networkerror|load failed|typeerror/i.test(msg)) {
    return 'Could not reach the server.'
  }
  return msg
}

/**
 * After a couple of consecutive failures it stops looking like a blip. For this
 * app the usual cause is the Supabase project being paused for inactivity,
 * which is worth naming rather than leaving someone to guess.
 */
export const persistent = (h: Health): boolean => h.reach === 'unreachable' && h.failures >= 2
