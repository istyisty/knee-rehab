import { Icon } from './Icon'
import type { PlateStyle } from '../lib/plates'

/** A workout's badge: its colour and letters, drawn as a bumper plate. */
export function Plate({ plate, size = 44, state = 'solid' }: {
  plate: PlateStyle; size?: number
  /** solid = done or selectable, outline = planned but not done yet */
  state?: 'solid' | 'outline'
}) {
  const solid = state === 'solid'
  return (
    <span
      aria-hidden="true"
      className={`plate-${plate.colour} relative grid place-items-center rounded-full shrink-0 ${
        solid ? 'bg-plate text-on-plate' : 'bg-surface text-plate-ink'
      }`}
      style={{
        width: size, height: size,
        boxShadow: solid
          ? `inset 0 0 0 ${size * 0.07}px rgb(var(--plate)), inset 0 0 0 ${size * 0.1}px rgb(var(--on-plate) / .28)`
          : 'inset 0 0 0 2.5px rgb(var(--ring))',
      }}
    >
      {plate.colour === 'run'
        ? <Icon name="run" className="h-[56%] w-[56%]" />
        : <span className="font-extrabold leading-none" style={{ fontSize: size * (plate.mark.length > 2 ? 0.27 : 0.34), fontStretch: '112%' }}>{plate.mark}</span>}
    </span>
  )
}

export const RUN_PLATE: PlateStyle = { colour: 'run', mark: '' }

/** Oversized plate, cropped by its card. Decoration for the hero only. */
export function PlateArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className={`pointer-events-none ${className}`}>
      <g fill="none" stroke="rgb(var(--on-plate))">
        <circle cx="100" cy="100" r="96" strokeWidth="3" opacity=".35" />
        <circle cx="100" cy="100" r="84" strokeWidth="1.5" opacity=".3" />
        <circle cx="100" cy="100" r="38" strokeWidth="3" opacity=".35" />
      </g>
      <circle cx="100" cy="100" r="16" fill="rgb(var(--on-plate))" opacity=".3" />
    </svg>
  )
}
