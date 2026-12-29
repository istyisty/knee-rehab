import { chromium } from 'playwright'
import { makeDb, installMock } from './mock.mjs'

/**
 * A whole workout using only the button under your thumb, on a slow
 * connection, with edits landing while earlier writes are still in flight.
 */
const db = makeDb()
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', e => errors.push(String(e)))
await installMock(page, db)
let lag = 1200   // long enough that the correction overlaps the first save
await page.route('**/rest/v1/**', async route => {
  if (route.request().method() === 'PATCH') await new Promise(r => setTimeout(r, lag))
  return route.fallback()
})
await page.route('**/api/strava/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"configured":false,"connected":false}' }))
const B = 'http://localhost:4173'
const settle = () => page.waitForFunction(() => JSON.parse(localStorage.getItem('kr.queue.v1') ?? '[]').length === 0, null, { timeout: 60000 })

// Start from Today: move to the planned day, look inside, start it there.
await page.goto(`${B}/session/s2`, { waitUntil: 'networkidle' })
await page.waitForTimeout(700)
console.log('nothing can be ticked before starting:', await page.getByRole('button', { name: 'Mark set complete' }).count() === 0)
await page.getByRole('button', { name: 'Start workout' }).click()
await page.waitForTimeout(500)
const mine = () => db.session_exercises.filter(e => e.session_id === 's2')
const sets = () => { const ids = new Set(mine().map(e => e.id)); return db.session_sets.filter(s => ids.has(s.session_exercise_id)) }
console.log('opens on the first exercise:', await page.locator('article button[aria-expanded="true"]').first().innerText().then(t => t.includes('Inner Range Quads')))

// Tick, then immediately correct the same set while the tick is on the wire.
await page.getByRole('button', { name: 'Log set 1, left' }).click()
await page.getByRole('button', { name: 'Change set 1 left' }).click()
await page.getByLabel('reps', { exact: true }).fill('9')
await page.waitForTimeout(450)
await page.getByLabel('reps', { exact: true }).fill('10')
await page.getByRole('button', { name: 'Change set 1 right' }).click()
await settle()
await page.waitForTimeout(500); await settle()
const first = mine().find(e => e.name === 'Inner Range Quads')
const s1 = sets().find(s => s.session_exercise_id === first.id && s.set_number === 1 && s.side === 'left')
console.log('a correction made mid-save is kept:', s1.completed === true && s1.reps === 10, `(${s1.reps})`)

lag = 150

// Now only ever press the main button.
const main = page.locator('.btn-plate')
let taps = 0
const seen = []
for (; taps < 120; taps++) {
  const label = (await main.innerText()).trim()
  if (label === 'Finish workout') break
  if (label.startsWith('Next')) seen.push(label.slice(6))
  await main.click()
  await page.waitForTimeout(60)
}
console.log('main button walks the whole workout:', taps, 'taps | then on to:', seen.join(', '))
await settle()
console.log('every set saved:', sets().every(s => s.completed), `(${sets().length})`)

await main.click()
await page.waitForTimeout(400)
await page.getByRole('button', { name: '4 stars' }).click()
await page.getByRole('dialog').getByRole('button', { name: '2', exact: true }).first().click()
await page.getByRole('button', { name: 'Mark complete' }).click()
await settle(); await page.waitForTimeout(500)
const done = db.workout_sessions.find(s => s.id === 's2')
console.log('finished and rated:', done.status, done.rating, done.knee_pain, '| summary shown:', await page.getByText('Workout done').count() === 1)

// Missed workouts: skipping one takes it off the list without a reload.
db.workout_sessions.push({ ...done, id: 'old', status: 'planned', scheduled_date: '2020-01-01', rating: null, knee_pain: null })
await page.goto(B, { waitUntil: 'networkidle' }); await page.waitForTimeout(700)
console.log('missed workout offered:', await page.getByRole('heading', { name: 'Missed' }).count() === 1)
await page.getByRole('button', { name: 'Skip', exact: true }).click()
await page.waitForTimeout(1500)
console.log('gone once skipped:', await page.getByRole('heading', { name: 'Missed' }).count() === 0)

// A run logged from the + button appears straight away.
await page.getByRole('button', { name: 'Start a workout or log a run' }).click()
await page.getByRole('button', { name: 'Log a run', exact: true }).click()
await page.getByLabel('Distance in km', { exact: true }).fill('6.5')
await page.getByLabel('Minutes', { exact: true }).fill('36')
await page.getByRole('button', { name: 'Log run' }).click()
await page.waitForTimeout(1500)
console.log('run shows on Today:', (await page.locator('main').innerText()).includes('6.50 km'))

console.log('errors:', errors.length ? errors : 'none')
await browser.close()
