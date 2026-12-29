import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Header, Page } from '../components/Header'
import { StravaCard } from '../components/StravaCard'
import { Choice, SegmentedControl, Spinner } from '../components/ui'
import { Icon } from '../components/Icon'
import { getTheme, setTheme, type Theme } from '../lib/theme'
import { Unreachable } from '../components/Unreachable'
import { describe } from '../lib/health'
import { getPrograms, getSettings, saveSettings } from '../lib/api'
import type { AppSettings, Program } from '../lib/types'

export default function Settings() {
  const [programs, setPrograms] = useState<Program[]>([])
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [theme, pickTheme] = useState<Theme>(getTheme)

  useEffect(() => {
    Promise.all([getPrograms(), getSettings()])
      .then(([ps, st]) => { setPrograms(ps); setSettings(st) })
      .catch(e => setErr(describe(e)))
      .finally(() => setLoading(false))
  }, [])

  const patch = (p: Partial<AppSettings>) => {
    setSettings(prev => prev && { ...prev, ...p })
    saveSettings(p)
  }

  const anyRehab = programs.some(p => p.tracks_knee)

  return (
    <>
      <Header title="Settings" back="/" />
      <Page>
        <section>
          <h2 className="section mb-2">Appearance</h2>
          <SegmentedControl label="Appearance" value={theme}
            onChange={t => { setTheme(t); pickTheme(t) }}
            options={[{ value: 'auto', label: 'Match phone' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
        </section>

        {err ? <Unreachable onRetry={() => window.location.reload()} detail={err} />
          : loading || !settings ? <Spinner /> : (
          <>
            {/* Only relevant while something is actually rehabbing. */}
            {anyRehab && (
              <section>
                <h2 className="section mb-2">Your knee</h2>
                <div className="card p-4 space-y-4">
                  <div>
                    <span className="label">Which one was operated on?</span>
                    <div className="grid grid-cols-2 gap-2">
                      {(['left', 'right'] as const).map(side => (
                        <Choice key={side} on={settings.operated_side === side} onClick={() => patch({ operated_side: side })}>
                          {side === 'left' ? 'Left' : 'Right'}
                        </Choice>
                      ))}
                    </div>
                    <p className="mt-2 text-[13px] text-muted leading-relaxed">Lets Progress show how close it is to the other leg.</p>
                  </div>
                  <div>
                    <label className="label" htmlFor="surgery">Surgery date (optional)</label>
                    <input id="surgery" type="date" className="field" value={settings.surgery_date ?? ''}
                      onChange={e => patch({ surgery_date: e.target.value || null })} />
                  </div>
                  <Link to="/report" className="flex items-center gap-3 pt-3 border-t border-line min-h-[56px]">
                    <span className="flex-1">
                      <span className="block font-bold">Summary for your physio</span>
                      <span className="block text-[13px] text-muted">Load, pain, swelling and symmetry, ready to print</span>
                    </span>
                    <Icon name="next" className="h-5 w-5 text-muted" />
                  </Link>
                </div>
              </section>
            )}

            <section>
              <h2 className="section mb-2">Runs</h2>
              <StravaCard manage />
            </section>

            <section>
              <h2 className="section mb-2">On your home screen</h2>
              <p className="card p-4 text-sm text-muted leading-relaxed">
                On iPhone, tap Share, then <strong className="text-ink">Add to Home Screen</strong>. It opens full
                screen, keeps the display awake during a workout and works without signal.
              </p>
            </section>
          </>
        )}
      </Page>
    </>
  )
}
