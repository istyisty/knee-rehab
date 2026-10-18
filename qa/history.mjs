import { chromium } from 'playwright'
import { makeDb, installMock } from './mock.mjs'

/**
 * Each set row shows what the same set was last time, so you know what you
 * are trying to beat without leaving the workout. Exercises with no history
 * must not reserve the column and squeeze the inputs for nothing.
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
await page.goto(`${B}/session/s1`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1600)

const card = name => page.locator('div.card', { hasText: name }).first()

// A loaded exercise: both the reps and the weight of each set come back.
const legExt = card('Leg Extension - Single Leg')
await legExt.scrollIntoViewIfNeeded()
await page.waitForTimeout(400)
await legExt.screenshot({ path: 'qa/shots/v5-history-loaded.png' })
const rows = (await legExt.innerText()).split('\n').map(s => s.trim())
console.log('history column present:', rows.includes('LAST'))
console.log('per-set weights shown:', rows.filter(r => /^\d+(\.\d+)?kg$/.test(r)).join(', '))
console.log('they differ set to set:', new Set(rows.filter(r => /kg$/.test(r))).size > 1)

// Bodyweight work shows reps only — no stray "nullkg".
const iso = card('Split Squat Iso')
await iso.scrollIntoViewIfNeeded()
const isoText = await iso.innerText()
console.log('bodyweight rows carry reps, no weight:',
  isoText.includes('LAST') && !/kg/.test(isoText.split('SIDE')[1] ?? ''))

// The numbers must survive a reload, not just the first paint.
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(1600)
console.log('still there after a reload:', (await card('Leg Extension - Single Leg').innerText()).includes('LAST'))

// The inputs must still fit: 12.5 is the number that used to get clipped.
const box = await legExt.locator('input[type=number]').first().boundingBox()
console.log('reps input width:', Math.round(box.width), '\u2192 roomy enough:', box.width >= 40)

// An exercise nobody has done yet must not reserve the column.
db.session_sets.length = 0
await page.goto(`${B}/session/s2`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1600)
console.log('no column when there is no history:', !(await page.locator('body').innerText()).includes('LAST'))

console.log('errors:', errors.length ? errors : 'none')
await browser.close()
