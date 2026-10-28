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

// The summary opens into the full detail of last time, set by set.
const banner = legExt.getByRole('button', { expanded: false }).first()
console.log('summary is expandable:', await banner.count() > 0)
await banner.click()
await page.waitForTimeout(400)
await legExt.scrollIntoViewIfNeeded()
await page.waitForTimeout(300)
await legExt.screenshot({ path: 'qa/shots/v6-history-expanded.png' })
const table = legExt.locator('table').first()
const detail = (await table.innerText()).split('\n').map(r => r.trim()).filter(Boolean)
console.log('detail rows:', detail.length - 1, '|', detail.join(' | '))
console.log('every set accounted for:', detail.length - 1 === 4)
console.log('left and right split out:', /LEFT/.test(detail[0]) && /RIGHT/.test(detail[0]))
await legExt.getByRole('button', { expanded: true }).first().click()
await page.waitForTimeout(300)
console.log('collapses again:', await legExt.locator('table').count() === 0)

// A skipped set says so rather than being dropped from the numbering.
const skipped = db.session_sets.find(x => {
  const se = db.session_exercises.find(e => e.id === x.session_exercise_id)
  return se && se.session_id === 's4' && se.name === 'Calf Raise' && x.set_number === 2
})
if (skipped) skipped.completed = false
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(1600)
const calf = card('Calf Raise')
await calf.scrollIntoViewIfNeeded()
await calf.getByRole('button', { expanded: false }).first().click()
await page.waitForTimeout(400)
console.log('a missed set is named, not hidden:', (await calf.locator('table').innerText()).includes('skipped'))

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
