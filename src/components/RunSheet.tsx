import { useEffect, useState } from 'react'
import { Sheet, Scale10, Stars } from './ui'
import { Stepper } from './Stepper'
import { deleteRun, saveRun } from '../lib/api'
import type { Run } from '../lib/types'
import { todayISO } from '../lib/format'

/** Manual run entry / editing. Distance in km and time in mm:ss, stored in SI. */
export function RunSheet({ open, onClose, onSaved, run, date: initialDate }: {
  open: boolean; onClose: () => void; onSaved?: () => void; run?: Run | null; date?: string
}) {
  const [date, setDate] = useState(todayISO())
  const [name, setName] = useState('')
  const [km, setKm] = useState<number | null>(null)
  const [mins, setMins] = useState<number | null>(null)
  const [secs, setSecs] = useState<number | null>(null)
  const [pain, setPain] = useState<number | null>(null)
  const [rating, setRating] = useState<number | null>(null)
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    if (run) {
      setDate(run.date)
      setName(run.name ?? '')
      setKm(run.distance_m == null ? null : Math.round((run.distance_m / 1000) * 100) / 100)
      const t = run.moving_time_s ?? 0
      setMins(t ? Math.floor(t / 60) : null)
      setSecs(t ? t % 60 : null)
      setPain(run.knee_pain)
      setRating(run.rating)
      setNotes(run.notes ?? '')
    } else {
      setDate(initialDate ?? todayISO()); setName(''); setKm(null); setMins(null); setSecs(null)
      setPain(null); setRating(null); setNotes('')
    }
    setErr(null)
  }, [open, run, initialDate])

  const totalSecs = (mins ?? 0) * 60 + (secs ?? 0)
  const pace = km && totalSecs
    ? (() => { const p = totalSecs / km; return `${Math.floor(p / 60)}:${String(Math.round(p % 60)).padStart(2, '0')} /km` })()
    : null

  const submit = async () => {
    setBusy(true); setErr(null)
    try {
      await saveRun({
        id: run?.id,
        date,
        source: run?.source ?? 'manual',
        name: name.trim() || null,
        distance_m: km == null ? null : Math.round(km * 1000),
        moving_time_s: totalSecs || null,
        knee_pain: pain,
        rating,
        notes: notes.trim() || null,
      })
      onSaved?.()
      onClose()
    } catch (e: any) {
      setErr(e.message ?? 'Could not save that run')
    } finally { setBusy(false) }
  }

  const remove = async () => {
    if (!run) return
    if (!window.confirm('Delete this run?')) return
    setBusy(true)
    try { await deleteRun(run.id); onSaved?.(); onClose() }
    catch (e: any) { setErr(e.message) }
    finally { setBusy(false) }
  }

  return (
    <Sheet open={open} onClose={onClose} title={run ? 'Edit run' : 'Log a run'} className="plate-run"
      footer={
        <>
          {err && <p className="text-sm text-bad mb-2">{err}</p>}
          <div className="flex gap-2">
            {run && <button onClick={remove} disabled={busy} className="btn-danger px-5 h-14">Delete</button>}
            <button onClick={submit} disabled={busy} className="btn-plate flex-1 h-14 text-[17px]">
              {busy ? 'Saving…' : run ? 'Save changes' : 'Log run'}
            </button>
          </div>
        </>
      }>
      <div className="space-y-6">
        {run?.source === 'strava' && (
          <p className="text-[13px] text-plate-ink bg-plate-tint rounded-xl px-4 py-3 leading-relaxed">
            Pulled from Strava. The next sync overwrites distance and time; knee pain, rating and notes stay as you leave them.
          </p>
        )}

        <div className="space-y-3">
          <div>
            <span className="label">Distance, km</span>
            <Stepper large label="Distance in km" value={km} onChange={setKm} step={0.5} placeholder="0" />
          </div>
          <div>
            <div className="flex items-baseline justify-between">
              <span className="label">Time</span>
              {pace && <span className="text-sm font-bold text-plate-ink num">{pace}</span>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Stepper large label="Minutes" value={mins} onChange={setMins} step={1} placeholder="min" />
              <Stepper large label="Seconds" value={secs} onChange={setSecs} step={5} min={0} max={59} placeholder="sec" />
            </div>
          </div>
        </div>

        <div>
          <span className="label">Knee pain, during or after</span>
          <Scale10 graded value={pain} onChange={setPain} words={['None', 'Worst']} />
        </div>

        <div>
          <span className="label">How did it feel?</span>
          <Stars value={rating} onChange={setRating} />
        </div>

        <div className="space-y-3">
          <div>
            <label className="label" htmlFor="run-date">Date</label>
            <input id="run-date" type="date" className="field" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="run-name">Name (optional)</label>
            <input id="run-name" className="field" placeholder="Easy loop round the park" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="run-notes">Notes</label>
            <textarea id="run-notes" className="field min-h-[88px]" placeholder="Surface, terrain, anything the physio should know"
              value={notes} onChange={e => setNotes(e.target.value)} />
          </div>
        </div>
      </div>
    </Sheet>
  )
}
