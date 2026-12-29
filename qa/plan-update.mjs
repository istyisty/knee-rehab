import { chromium } from 'playwright'
import { makeDb, installMock } from './mock.mjs'

/**
 * The shared block is now done three times a week, including before a run,
 * so it has to be plannable on its own as well as folded into a strength day.
 */
const db = makeDb()
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', e => errors.push(String(e)))
await installMock(page, db)
await page.route('**/api/strava/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"configured":false,"connected":false}' }))

const B = 'http://localhost:4173'

await page.goto(`${B}/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(700)
await page.getByRole('button', { name: 'Start a workout or log a run' }).click()
await page.waitForTimeout(600)
await page.screenshot({ path: 'qa/shots/v4-plan-sheet.png' })

const sheet = await page.locator('body').innerText()
console.log('shared block offered on its own:', sheet.includes('Warm Up'))
console.log('strength days still offered:', sheet.includes('Strength A') && sheet.includes('Strength B'))
console.log('flagged as standalone:', await page.getByText('On its own').count() > 0)

// Plan the shared block alone — it must not pull itself in twice.
const sheetRoot = () => page.getByRole('dialog')
await sheetRoot().getByRole('button', { name: /^Warm Up/ }).click()
await page.waitForTimeout(300)
await page.getByRole('button', { name: 'Start now' }).click()
await page.waitForTimeout(1500)
await page.screenshot({ path: 'qa/shots/v4-warmup-session.png', fullPage: true })
const sid = new URL(page.url()).pathname.split('/').pop()
const solo = db.session_exercises.filter(e => e.session_id === sid)
console.log('shared block alone →', solo.length, 'exercises:', solo.map(e => e.name).join(', '))

// A strength day must still carry the block plus its own work, with no plyos.
await page.goto(`${B}/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(600)
await page.getByRole('button', { name: 'Start a workout or log a run' }).click()
await page.waitForTimeout(500)
await sheetRoot().getByRole('button', { name: /^Strength A - Gym/ }).click()
await page.waitForTimeout(300)
await page.getByRole('button', { name: 'Start now' }).click()
await page.waitForTimeout(1500)
await page.screenshot({ path: 'qa/shots/v4-strength-a.png', fullPage: true })
const sid2 = new URL(page.url()).pathname.split('/').pop()
const full = db.session_exercises.filter(e => e.session_id === sid2)
console.log('Strength A →', full.length, 'exercises:', full.map(e => e.name).join(', '))
const dupes = full.map(e => e.name).filter((n, i, a) => a.indexOf(n) !== i)
console.log('duplicates:', dupes.length ? dupes : 'none')
console.log('plyos kept out of the strength day:', !full.some(e => ['Pogos', 'SL Pogos', 'Single Leg Jump'].includes(e.name)))

console.log('errors:', errors.length ? errors : 'none')
await browser.close()
