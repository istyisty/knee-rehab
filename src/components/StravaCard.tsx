import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { stravaConnectUrl, stravaDisconnect, stravaStatus, stravaSync, type StravaStatus } from '../lib/strava'

/** Connect / sync panel. Degrades to a clear "not set up yet" state before the
 *  Strava API credentials are added to the Netlify environment. */
export function StravaCard({ onSynced, manage }: { onSynced?: () => void; manage?: boolean }) {
  const [status, setStatus] = useState<StravaStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [params, setParams] = useSearchParams()

  const refresh = () => stravaStatus().then(setStatus).catch(() => setStatus({ configured: false, connected: false }))

  useEffect(() => { refresh() }, [])

  // Bounced back from the OAuth callback
  useEffect(() => {
    const s = params.get('strava')
    if (!s) return
    const reason = params.get('reason')
    setMsg(
      s === 'connected' ? 'Strava connected.'
        : s === 'denied' ? 'Strava access was declined.'
        : `Strava connection failed${reason ? `: ${reason}` : '.'}`,
    )
    params.delete('strava'); params.delete('reason'); setParams(params, { replace: true })
    refresh()
    if (s === 'connected') sync()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const sync = async () => {
    setBusy(true); setMsg(null)
    try {
      const r = await stravaSync()
      setMsg(r.imported || r.updated
        ? `${r.imported} new, ${r.updated} updated.`
        : `Up to date — nothing new in your last ${r.scanned} activities.`)
      onSynced?.()
      refresh()
    } catch (e: any) { setMsg(e.message) }
    finally { setBusy(false) }
  }

  const disconnect = async () => {
    if (!window.confirm('Disconnect Strava? Runs already imported stay put.')) return
    setBusy(true)
    try { await stravaDisconnect(); setMsg('Disconnected.'); refresh() }
    catch (e: any) { setMsg(e.message) }
    finally { setBusy(false) }
  }

  if (!status) return null

  const ready = status.configured && !status.message

  return (
    <div className="card p-4">
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 shrink-0 rounded-full bg-[#fc4c02] grid place-items-center">
          <svg className="h-5 w-5 text-white" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M10.47 0 3.5 13.83h4.17L10.47 8.3l2.8 5.53h4.15L10.47 0Z" />
            <path d="M15.39 17.94 13.3 13.83h-3.07l5.16 10.17 5.15-10.17h-3.06l-2.09 4.11Z" opacity=".6" />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-bold">Strava</p>
          <p className="text-[13px] text-muted truncate">
            {!status.configured ? 'Not set up yet'
              : status.connected ? (status.last_synced_at ? `Synced ${new Date(status.last_synced_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Connected, not synced yet')
              : status.message ? 'Not ready' : 'Ready to connect'}
          </p>
        </div>
        {ready && (status.connected
          ? <button onClick={sync} disabled={busy} className="btn-primary px-5 h-11 text-sm">{busy ? 'Syncing…' : 'Sync'}</button>
          : <a href={stravaConnectUrl} className="btn-primary px-5 h-11 text-sm">Connect</a>)}
      </div>

      {!status.configured && (
        <p className="mt-3 text-[13px] text-muted leading-relaxed">
          Add <code className="font-bold text-ink break-all">STRAVA_CLIENT_ID</code> and <code className="font-bold text-ink break-all">STRAVA_CLIENT_SECRET</code>{' '}
          to your Netlify environment variables and redeploy. The Connect button then appears here.
        </p>
      )}
      {status.configured && status.message && (
        <p className="mt-3 rounded-xl bg-bad-tint text-bad text-[13px] leading-relaxed px-4 py-3">{status.message}</p>
      )}
      {msg && <p className="mt-3 text-sm font-semibold">{msg}</p>}

      {manage && status.connected && (
        <div className="mt-3 pt-1 border-t border-line flex items-center justify-between gap-3">
          <p className="text-[13px] text-muted truncate">{status.athlete_name ? `Connected as ${status.athlete_name}` : 'Connected'}</p>
          <button onClick={disconnect} className="h-11 text-sm font-bold shrink-0">Disconnect</button>
        </div>
      )}
    </div>
  )
}
