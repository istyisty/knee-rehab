import { chromium } from 'playwright'
import { makeDb, installMock } from './mock.mjs'

/**
 * Last time's numbers, in the three places you need them: beside the set you
 * are on, down the list for the ones to come, and in full behind a tap.
 */
const db = makeDb()
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', e => errors.push(String(e)))
// One set of calf raises was missed last time.
const calfLast = db.session_exercises.find(e => e.session_id === 's4' && e.name === 'Calf Raise')
db.session_sets.find(s => s.session_exercise_id === calfLast.id && s.set_number === 2).completed = false
await installMock(page, db)
await page.route('**/api/strava/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"configured":false,"connected":false}' }))

await page.goto('http://localhost:4173/session/s1', { waitUntil: 'networkidle' })
await page.waitForTimeout(900)
const card = name => page.locator(`article[data-exercise="${name}"]`)
const open = async name => { await card(name).getByRole('button', { expanded: false }).first().click(); await page.waitForTimeout(500) }

await open('Leg Extension - Single Leg')
const ext = card('Leg Extension - Single Leg')
console.log('last time beside the current set:', (await ext.innerText()).includes('Last time 8 × 17.5 kg'))
await ext.getByRole('button', { name: /^Last time/ }).click()
await page.waitForTimeout(200)
const rows = (await ext.locator('table').innerText()).split('\n')
console.log('every set, left and right:', rows.length === 5 && /Left\s+Right/.test(rows[0]), '|', rows.slice(1).join(' | ').replace(/\t/g, ' '))
await ext.getByRole('button', { name: /^Last time/ }).click()
console.log('collapses again:', await ext.locator('table').count() === 0)

await open('Calf Raise')
const calf = card('Calf Raise')
console.log('upcoming sets show theirs:', /last 8 × 20 kg/.test(await calf.innerText()))
await calf.getByRole('button', { name: /^Last time/ }).click()
console.log('a missed set is named, not hidden:', (await calf.locator('table').innerText()).includes('skipped'))

await open('Split Squat Iso')
console.log('bodyweight work never mentions kg:', !/kg/.test(await card('Split Squat Iso').innerText()))

// 102.5 is the widest number that turns up; it must not be clipped.
await open('Leg Press')
const w = card('Leg Press').getByLabel('Weight in kg', { exact: true })
await w.fill('102.5')
const fits = await w.evaluate(el => el.scrollWidth <= el.clientWidth)
console.log('102.5 fits in the box:', fits)

console.log('errors:', errors.length ? errors : 'none')
await browser.close()
