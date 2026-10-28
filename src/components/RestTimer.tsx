import { useState } from 'react'
import { startRest, stopRest, preferredRest, setPreferredRest } from '../lib/rest'
import { useRest } from '../lib/hooks'

export const REST_PRESETS = [45, 60, 90, 120, 180]

export const restLabel = (s: number) => (s < 60 ? `${s}s` : `${s / 60}m`)

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

const R = 20
const CIRC = 2 * Math.PI * R

/**
 * The whole rest timer, in one 48px button: tap to start, tap again to stop.
 * It does not start itself — ticking a set used to launch it whether or not
 * you were resting. The ring is the countdown, so resting costs no layout.
 */
export function RestButton() {
  const { running, remaining, duration } = useRest()
  const left = duration > 0 ? remaining / duration : 0

  return (
    <button
      onClick={() => (running ? stopRest() : startRest())}
      aria-label={running ? `Resting, ${remaining} seconds left. Stop the rest timer` : 'Start the rest timer'}
      className={`relative h-12 w-12 shrink-0 grid place-items-center rounded-full border transition active:scale-90 ${
        running ? 'bg-amber-500/10 border-amber-500/30' : 'bg-ink-850 border-ink-700'
      }`}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true" className="absolute inset-0 h-full w-full -rotate-90">
        <circle cx="24" cy="24" r={R} fill="none" strokeWidth="3" className="stroke-ink-800" />
        {running && (
          <circle
            cx="24" cy="24" r={R} fill="none" strokeWidth="3" strokeLinecap="round"
            className="stroke-amber-500 transition-[stroke-dashoffset] duration-200"
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC * (1 - left)}
          />
        )}
      </svg>
      {running ? (
        <span className="relative text-[11px] font-extrabold tabular-nums text-amber-400">
          {remaining < 60 ? remaining : mmss(remaining)}
        </span>
      ) : (
        <svg className="relative h-5 w-5 text-ink-500" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7.5V12l3 2" />
        </svg>
      )}
    </button>
  )
}

/** How long the button counts for. Lives in the workout's options sheet. */
export function RestPresets() {
  const [current, setCurrent] = useState(preferredRest)
  return (
    <div>
      <span className="label">Rest timer</span>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {REST_PRESETS.map(p => (
          <button
            key={p}
            onClick={() => { setPreferredRest(p); setCurrent(p) }}
            className={`shrink-0 rounded-lg px-3 h-11 text-xs font-semibold border transition active:scale-95 ${
              current === p
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                : 'bg-ink-850 border-ink-700 text-ink-500'
            }`}
          >{restLabel(p)}</button>
        ))}
      </div>
    </div>
  )
}
