import { useState } from 'react'
import { startRest, stopRest, preferredRest, setPreferredRest } from '../lib/rest'
import { useRest } from '../lib/hooks'
import { Icon } from './Icon'
import { Choice } from './ui'

export const REST_PRESETS = [45, 60, 90, 120, 180]
export const restLabel = (s: number) => (s < 60 ? `${s}s` : `${s / 60}m`)

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const R = 21
const CIRC = 2 * Math.PI * R

/**
 * The whole rest timer, in one button: tap to start, tap again to stop. It
 * never starts itself. The ring is the countdown, so resting costs no layout.
 * Sits on the workout's own colour, so it draws in that colour's text shade.
 */
export function RestButton() {
  const { running, remaining, duration } = useRest()
  const left = duration > 0 ? remaining / duration : 0

  return (
    <button
      onClick={() => (running ? stopRest() : startRest())}
      aria-label={running ? `Resting, ${remaining} seconds left. Stop the rest timer` : 'Start the rest timer'}
      className={`relative h-12 w-12 shrink-0 grid place-items-center rounded-full transition active:scale-90 ${
        running ? 'bg-on-plate text-plate' : 'bg-on-plate/15 text-on-plate'}`}
    >
      {running && (
        <svg viewBox="0 0 48 48" aria-hidden="true" className="absolute inset-0 h-full w-full -rotate-90">
          <circle cx="24" cy="24" r={R} fill="none" strokeWidth="4" stroke="currentColor" opacity=".2" />
          <circle cx="24" cy="24" r={R} fill="none" strokeWidth="4" strokeLinecap="round" stroke="currentColor"
            className="transition-[stroke-dashoffset] duration-200"
            strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - left)} />
        </svg>
      )}
      {running
        ? <span className="relative text-[13px] font-extrabold num" style={{ fontStretch: '88%' }}>{remaining < 60 ? remaining : mmss(remaining)}</span>
        : <Icon name="clock" />}
    </button>
  )
}

/** How long the button counts for. Lives in the workout's options sheet. */
export function RestPresets() {
  const [current, setCurrent] = useState(preferredRest)
  return (
    <div>
      <span className="label">Rest timer</span>
      <div className="grid grid-cols-5 gap-1.5">
        {REST_PRESETS.map(p => (
          <Choice key={p} on={current === p} onClick={() => { setPreferredRest(p); setCurrent(p) }}>{restLabel(p)}</Choice>
        ))}
      </div>
    </div>
  )
}
