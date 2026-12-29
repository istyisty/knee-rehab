import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { Header, Page } from '../components/Header'
import { Empty, SegmentedControl, Sheet, Spinner } from '../components/ui'
import { Icon } from '../components/Icon'
import { Unreachable } from '../components/Unreachable'
import { describe } from '../lib/health'
import {
  getExerciseHistory, getExerciseTrends, getPrograms, getRuns, getSessions, getSettings, getSymmetryHistory,
  type ExerciseHistoryPoint, type ExerciseTrend, type SymmetryPoint,
} from '../lib/api'
import type { AppSettings, Run, WorkoutSession } from '../lib/types'
import { fmtWeight, fromISO, plural, prettyDate, toISO } from '../lib/format'

const PLATE = 'rgb(var(--plate-ink))', FILL = 'rgb(var(--plate))', MUTED = 'rgb(var(--muted))', LINE = 'rgb(var(--line))', INK = 'rgb(var(--ink))', SURFACE = 'rgb(var(--surface))'
const shortDate = (iso: string) => fromISO(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

const xAxis = <XAxis dataKey="date" tickFormatter={shortDate} stroke={MUTED} fontSize={12} tickLine={false} axisLine={false} minTickGap={36} tickMargin={8} />
const yAxis = { stroke: MUTED, fontSize: 12, tickLine: false, axisLine: false, width: 34 } as const
const grid = <CartesianGrid stroke={LINE} vertical={false} />
const margin = { top: 10, right: 10, bottom: 0, left: -4 }
const cursor = { stroke: MUTED, strokeWidth: 1 }
const dot = (fill: string) => ({ r: 4, fill, stroke: SURFACE, strokeWidth: 2 })

export default function Progress() {
  const [sessions, setSessions] = useState<WorkoutSession[]>([])
  const [runs, setRuns] = useState<Run[]>([])
  const [trends, setTrends] = useState<ExerciseTrend[]>([])
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [symmetry, setSymmetry] = useState<SymmetryPoint[]>([])
  const [rehab, setRehab] = useState(false)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)
  const [chosen, setChosen] = useState<ExerciseTrend | null>(null)
  const [all, setAll] = useState(false)

  useEffect(() => {
    Promise.all([getSessions(200), getRuns(200), getSettings(), getPrograms(), getExerciseTrends()])
      .then(([s, r, st, ps, t]) => {
        setSessions(s); setRuns(r); setSettings(st); setTrends(t)
        setRehab(ps.some(p => p.tracks_knee))
        if (st.operated_side) getSymmetryHistory(st.operated_side).then(setSymmetry).catch(() => {})
      })
      .catch(e => setErr(describe(e)))
      .finally(() => setLoading(false))
  }, [])

  const done = useMemo(() => sessions.filter(s => s.status === 'completed'), [sessions])

  /** Knee pain across everything you've logged, sessions and runs together. */
  const pain = useMemo(() => {
    const byDate = new Map<string, number>()
    const note = (date: string, v: number | null) => { if (v != null) byDate.set(date, Math.max(byDate.get(date) ?? 0, v)) }
    done.forEach(s => note(s.scheduled_date, s.knee_pain))
    runs.forEach(r => note(r.date, r.knee_pain))
    return [...byDate.entries()].map(([date, v]) => ({ date, pain: v }))
      .sort((a, b) => a.date.localeCompare(b.date)).slice(-30)
  }, [done, runs])

  /** The last 12 weeks of running, empty weeks included: a gap is information. */
  const weekly = useMemo(() => {
    const weeks = new Map<string, number>()
    const monday = (d: Date) => { const m = new Date(d); m.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return m }
    for (let i = 11; i >= 0; i--) { const d = monday(new Date()); d.setDate(d.getDate() - i * 7); weeks.set(toISO(d), 0) }
    runs.forEach(r => {
      const key = toISO(monday(fromISO(r.date)))
      if (weeks.has(key)) weeks.set(key, weeks.get(key)! + (r.distance_m ?? 0) / 1000)
    })
    return [...weeks.entries()].map(([date, km]) => ({ date, km: Math.round(km * 10) / 10 }))
  }, [runs])

  if (loading) return <><Header title="Progress" /><Spinner /></>
  if (err) return <><Header title="Progress" /><Page><Unreachable onRetry={() => window.location.reload()} detail={err} /></Page></>

  const side = settings?.operated_side
  const sym = symmetry[symmetry.length - 1]
  const lastPain = pain[pain.length - 1]
  const shown = all ? trends : trends.slice(0, 6)

  return (
    <>
      <Header title="Progress" subtitle={`${plural(done.length, 'workout')} and ${plural(runs.length, 'run')} logged`} />
      <Page>
        {/* Symmetry: the number that matters after a meniscectomy */}
        {rehab && (
          <section>
            <h2 className="section mb-2">Your knee</h2>
            <div className="card p-5 plate-green">
              {!side ? (
                <p className="text-muted leading-relaxed">
                  Tell the app which knee was operated on in <Link to="/settings" className="font-bold text-ink underline">Settings</Link>{' '}
                  and it will show how close that leg is to the other one.
                </p>
              ) : !sym ? (
                <p className="text-muted leading-relaxed">Finish a workout with single-leg work logged on both sides and the comparison starts here.</p>
              ) : (
                <>
                  <p className="display text-[44px] num">{sym.pct}%</p>
                  <p className="text-sm text-muted mt-1">
                    How much your {side} leg did compared with your {side === 'left' ? 'right' : 'left'}, last time ({prettyDate(sym.date)})
                  </p>
                  {symmetry.length > 1 && (
                    <Chart height={150} label="Rehab leg as a percentage of the other leg over time">
                      <AreaChart data={symmetry} margin={{ ...margin, right: 46 }}>
                        {grid}{xAxis}
                        <YAxis {...yAxis} domain={[0, (max: number) => Math.max(120, Math.ceil(max / 20) * 20)]} ticks={[0, 50, 100]} />
                        <ReferenceLine y={100} stroke={MUTED} strokeWidth={1.5} strokeDasharray="6 4"
                          label={{ value: 'Even', position: 'right', fill: MUTED, fontSize: 12 }} />
                        <Tooltip content={<Tip suffix="%" />} cursor={cursor} />
                        <Area type="monotone" dataKey="pct" stroke={PLATE} strokeWidth={2} fill={PLATE} fillOpacity={0.1} activeDot={dot(PLATE)} />
                      </AreaChart>
                    </Chart>
                  )}
                </>
              )}

              {lastPain && (
                <div className="mt-5 pt-5 border-t border-line">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-bold">Knee pain</h3>
                    <p className="text-sm text-muted num"><b className="text-ink">{lastPain.pain}/10</b>, {prettyDate(lastPain.date)}</p>
                  </div>
                  {pain.length > 1 && (
                    <Chart height={130} label="Worst knee pain reported each day, out of 10">
                      <LineChart data={pain} margin={margin}>
                        {grid}{xAxis}
                        <YAxis {...yAxis} domain={[0, 10]} ticks={[0, 5, 10]} />
                        <Tooltip content={<Tip suffix="/10" />} cursor={cursor} />
                        <Line type="monotone" dataKey="pain" stroke={INK} strokeWidth={2} dot={false} activeDot={dot(INK)} />
                      </LineChart>
                    </Chart>
                  )}
                </div>
              )}
            </div>
            <Link to="/report" className="mt-2 h-12 flex items-center justify-between px-1 text-sm font-bold">
              Summary for your physio<Icon name="next" className="h-5 w-5" />
            </Link>
          </section>
        )}

        <section className="plate-blue">
          <h2 className="section mb-2">Strength</h2>
          {trends.length === 0 ? (
            <Empty title="No weights logged yet" body="Finish a workout with a weight against it and each exercise gets its own trend here." />
          ) : (
            <div className="card overflow-hidden divide-y divide-line">
              {shown.map(t => <TrendRow key={t.exerciseId} trend={t} onOpen={() => setChosen(t)} />)}
              {trends.length > shown.length && (
                <button onClick={() => setAll(true)} className="w-full h-12 text-sm font-bold">Show all {trends.length} exercises</button>
              )}
            </div>
          )}
        </section>

        <section className="plate-run">
          <div className="flex items-baseline justify-between gap-3 mb-2">
            <h2 className="section">Running</h2>
            <Link to="/runs" className="text-sm font-bold py-2">All runs</Link>
          </div>
          <div className="card p-5">
            {weekly.every(w => w.km === 0) ? (
              <p className="text-muted">No runs in the last 12 weeks.</p>
            ) : (
              <>
                <p className="display text-[32px] num">{weekly[weekly.length - 1].km}<span className="text-base ml-1">km this week</span></p>
                <Chart height={150} label="Kilometres run each week, last 12 weeks">
                  <BarChart data={weekly} margin={margin}>
                    {grid}{xAxis}
                    <YAxis {...yAxis} allowDecimals={false} />
                    <Tooltip content={<Tip suffix=" km" week />} cursor={{ fill: LINE, fillOpacity: 0.4 }} />
                    <Bar dataKey="km" fill={FILL} maxBarSize={20} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </Chart>
              </>
            )}
          </div>
        </section>
      </Page>

      {chosen && <ExerciseSheet trend={chosen} onClose={() => setChosen(null)} />}
    </>
  )
}

function Chart({ height, label, children }: { height: number; label: string; children: React.ReactElement }) {
  return (
    <div style={{ height }} className="mt-4 -ml-1" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
    </div>
  )
}

function TrendRow({ trend, onOpen }: { trend: ExerciseTrend; onOpen: () => void }) {
  const first = trend.points[0], latest = trend.points[trend.points.length - 1]
  const delta = latest.weight - first.weight
  return (
    <button onClick={onOpen} className="w-full flex items-center gap-3 px-4 py-3 text-left active:bg-raised transition">
      <span className="min-w-0 flex-1">
        <span className="block font-bold truncate">{trend.name}</span>
        <span className="block text-[13px] text-muted truncate">
          {trend.points.length === 1 ? `Once, ${prettyDate(latest.date)}`
            : delta === 0 ? `Steady since ${shortDate(first.date)}`
            : `${delta > 0 ? 'Up' : 'Down'} ${fmtWeight(Math.abs(delta))} kg since ${shortDate(first.date)}`}
        </span>
      </span>
      {trend.points.length > 1 && <Spark values={trend.points.map(p => p.weight)} />}
      <span className="w-[68px] text-right font-extrabold num shrink-0">{fmtWeight(latest.weight)} kg</span>
    </button>
  )
}

function Spark({ values }: { values: number[] }) {
  const W = 60, H = 24, pad = 5
  const min = Math.min(...values), span = Math.max(...values) - min
  const pts = values.map((v, i) => [
    pad + (i / (values.length - 1)) * (W - pad * 2),
    span === 0 ? H / 2 : H - pad - ((v - min) / span) * (H - pad * 2),
  ])
  const end = pts[pts.length - 1]
  return (
    <svg width={W} height={H} aria-hidden="true" className="shrink-0">
      <polyline points={pts.map(p => p.join(',')).join(' ')} fill="none" stroke={PLATE} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={end[0]} cy={end[1]} r="4" fill={PLATE} />
    </svg>
  )
}

type Measure = 'top' | 'volume'

/** One exercise's whole history: the trend, then the numbers behind it. */
function ExerciseSheet({ trend, onClose }: { trend: ExerciseTrend; onClose: () => void }) {
  const [history, setHistory] = useState<ExerciseHistoryPoint[] | null>(null)
  const [measure, setMeasure] = useState<Measure>('top')
  useEffect(() => { getExerciseHistory(trend.exerciseId).then(setHistory).catch(() => setHistory([])) }, [trend])

  const rows = (history ?? []).filter(h => h.totalReps > 0)
  const split = rows.some(h => h.left || h.right)
  const pick = (v: { topWeight: number | null; volume: number } | null) => v == null ? null : measure === 'top' ? v.topWeight : v.volume
  const data = rows.map(h => ({ date: h.date, both: pick(h), left: pick(h.left), right: pick(h.right) }))
  const unit = measure === 'top' ? ' kg' : ' kg lifted'

  return (
    <Sheet open onClose={onClose} title={trend.name} className="plate-blue">
      {!history ? <Spinner /> : (
        <div className="space-y-5">
          <SegmentedControl label="Measure" value={measure} onChange={setMeasure}
            options={[{ value: 'top', label: 'Heaviest set' }, { value: 'volume', label: 'Total lifted' }]} />
          {data.length > 1 ? (
            <div>
              {split && (
                <p className="flex gap-4 text-[13px] text-muted">
                  <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-plate-ink" />Left</span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-ink" />Right</span>
                </p>
              )}
              <Chart height={200} label={`${trend.name}, ${measure === 'top' ? 'heaviest set' : 'total lifted'} per workout in kg`}>
                <LineChart data={data} margin={margin}>
                  {grid}{xAxis}
                  <YAxis {...yAxis} width={42} domain={measure === 'top' ? ['auto', 'auto'] : [0, 'auto']} />
                  <Tooltip content={<Tip suffix={unit} />} cursor={cursor} />
                  {split
                    ? [
                      <Line key="l" type="monotone" dataKey="left" name="Left" stroke={PLATE} strokeWidth={2} dot={dot(PLATE)} connectNulls />,
                      <Line key="r" type="monotone" dataKey="right" name="Right" stroke={INK} strokeWidth={2} dot={dot(INK)} connectNulls />,
                    ]
                    : <Line type="monotone" dataKey="both" stroke={PLATE} strokeWidth={2} dot={dot(PLATE)} connectNulls />}
                </LineChart>
              </Chart>
            </div>
          ) : <p className="text-muted">Logged once so far. The trend appears after the next one.</p>}

          <table className="w-full text-sm num">
            <thead><tr className="text-[13px] text-muted text-left">
              <th className="font-semibold py-1.5">Date</th>
              {split ? <><th className="font-semibold">Left</th><th className="font-semibold">Right</th></> : <th className="font-semibold">{measure === 'top' ? 'Heaviest' : 'Lifted'}</th>}
            </tr></thead>
            <tbody>
              {[...data].reverse().map(d => (
                <tr key={d.date} className="border-t border-line">
                  <td className="py-2.5 font-semibold">{prettyDate(d.date)}</td>
                  {(split ? [d.left, d.right] : [d.both]).map((v, i) => (
                    <td key={i} className="font-bold">{v == null ? '–' : `${measure === 'top' ? fmtWeight(v) : Math.round(v).toLocaleString()} kg`}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Sheet>
  )
}

function Tip({ active, payload, label, suffix, week }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl bg-ink text-ground px-3 py-2">
      <p className="text-xs opacity-80">{week && 'Week of '}{shortDate(label)}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} className="text-sm font-bold num">
          {payload.length > 1 && `${p.name} `}{p.value?.toLocaleString?.() ?? p.value}{suffix}
        </p>
      ))}
    </div>
  )
}
