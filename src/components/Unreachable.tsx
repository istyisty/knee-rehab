import { useEffect, useState } from 'react'
import { persistent, subscribeHealth, type Health } from '../lib/health'

export function useHealth(): Health {
  const [h, setH] = useState<Health>({ reach: 'ok', stale: false, lastError: null, failures: 0 })
  useEffect(() => subscribeHealth(setH), [])
  return h
}

/**
 * Shown in place of a page when a read failed and there was no cached copy to
 * fall back on. Says what went wrong, what it probably is, and offers the one
 * action that helps.
 */
export function Unreachable({ onRetry, detail }: { onRetry: () => void; detail?: string | null }) {
  const health = useHealth()
  const [busy, setBusy] = useState(false)

  const offline = health.reach === 'offline'
  const likelyPaused = persistent(health)

  const retry = async () => {
    setBusy(true)
    try { await onRetry() } finally { setBusy(false) }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="card p-6 text-center">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-500/15 text-amber-400 grid place-items-center">
          <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3v10M12 17.5h.01" />
            <circle cx="12" cy="12" r="9.5" />
          </svg>
        </div>

        <h2 className="mt-4 font-bold text-lg">
          {offline ? "You're offline" : "Can't reach your data"}
        </h2>

        <p className="mt-2 text-sm text-ink-500 leading-relaxed">
          {offline
            ? 'Your workouts are stored online. Anything you log while offline is saved on this device and syncs when you reconnect.'
            : 'The app loaded, but the database behind it did not answer.'}
        </p>

        {likelyPaused && (
          <div className="mt-4 rounded-xl bg-ink-850 border border-ink-700 px-3 py-3 text-left">
            <p className="text-xs text-slate-300 leading-relaxed">
              <strong className="text-slate-200">Most likely cause:</strong> the Supabase project
              pauses itself after about a week of inactivity. Open it at{' '}
              <span className="text-mint-400">supabase.com/dashboard</span> and hit Restore —
              it takes a couple of minutes, and nothing is lost.
            </p>
          </div>
        )}

        <button onClick={retry} disabled={busy} className="btn-primary w-full py-3 mt-5">
          {busy ? 'Trying…' : 'Try again'}
        </button>

        {detail && (
          <p className="mt-3 text-[11px] text-ink-600 break-words">{detail}</p>
        )}
      </div>
    </div>
  )
}

/**
 * Thin strip for the case where a read failed but a cached copy existed, so
 * there is something on screen — it just might be out of date.
 */
export function StaleBanner() {
  const health = useHealth()
  if (!health.stale) return null
  return (
    <div className="bg-amber-500/10 border-b border-amber-500/25">
      <div className="mx-auto max-w-md px-4 py-2 flex items-center gap-2">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
        <p className="text-[11px] text-amber-400/90 leading-snug">
          {health.reach === 'offline'
            ? "Offline — showing your last saved copy."
            : "Can't reach your data — showing your last saved copy."}
        </p>
      </div>
    </div>
  )
}
