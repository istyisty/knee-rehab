import { useSyncStatus } from '../lib/hooks'
import { drain } from '../lib/queue'

/**
 * Only the states worth interrupting for. A write in flight is not one of
 * them — it flickered on every keystroke — but a dead connection still has to
 * say so, or a whole session logged into nothing looks identical to one saved.
 */
export function SyncPill() {
  const { state, pending, lastError, stuck } = useSyncStatus()
  // A write on its way is not news. One that has already bounced is.
  if (state === 'synced' || (state === 'pending' && !stuck)) return null

  const map = {
    pending: {
      text: pending > 1 ? `Not saved · ${pending} queued` : 'Not saved',
      tone: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    },
    offline: { text: pending ? `Offline · ${pending} queued` : 'Offline', tone: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
    error: { text: 'Save failed', tone: 'bg-rose-500/15 text-rose-400 border-rose-500/30' },
    synced: { text: '', tone: '' },
  }[state]

  return (
    <button
      onClick={() => void drain()}
      title={lastError ?? undefined}
      className={`chip border ${map.tone} shrink-0`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${state === 'error' ? 'bg-rose-400' : 'bg-amber-400'}`} />
      {map.text}
    </button>
  )
}
