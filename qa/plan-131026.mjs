import { chromium } from 'playwright'
import { makeDb, installMock } from './mock.mjs'

/**
 * The 13 Oct plan splits the strength work into a gym day and a home day,
 * pulls the jumps out into their own selectable session, and attaches the
 * physio's prescription (2 RIR, 90s rest, 20s on/off) to each exercise.
 * Those notes have to survive the copy from template into session.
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
const sheetRoot = () => page.getByRole('dialog')

const openSheet = async () => {
  await page.goto(`${B}/`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  await page.getByRole('button', { name: 'Start a workout or log a run' }).click()
  await page.waitForTimeout(600)
}

await openSheet()
await page.screenshot({ path: 'qa/shots/v5-plan-sheet.png' })
const sheet = await sheetRoot().innerText()
for (const name of ['Warm Up', 'Strength A - Gym', 'Strength B - Home', 'Plyos']) {
  console.log(`offered: ${name} →`, sheet.includes(name))
}

const planAndRead = async (label) => {
  await openSheet()
  await sheetRoot().getByText(label, { exact: true }).click()
  await page.waitForTimeout(300)
  await page.getByRole('button', { name: 'Start now' }).click()
  await page.waitForTimeout(1500)
  const sid = new URL(page.url()).pathname.split('/').pop()
  return db.session_exercises.filter(e => e.session_id === sid).sort((a, b) => a.sort_order - b.sort_order)
}

const gym = await planAndRead('Strength A - Gym')
await page.screenshot({ path: 'qa/shots/v5-strength-a-gym.png', fullPage: true })
console.log('Strength A - Gym →', gym.map(e => e.name).join(', '))
console.log('  notes carried:', gym.every(e => !!e.notes))
console.log('  gym note sample:', JSON.stringify(gym.find(e => e.name === 'Leg Press')?.notes))
await page.getByRole('button', { name: /Split Squat Iso/ }).click()
await page.waitForTimeout(300)
console.log('  20s on/off reaches the warm up:', await page.getByText('20s on, 20s off', { exact: true }).isVisible())
await page.getByRole('button', { name: /Leg Press/ }).first().click()
await page.waitForTimeout(300)
console.log('  note visible on the card:', await page.getByText('2 RIR', { exact: true }).isVisible())

const home = await planAndRead('Strength B - Home')
console.log('Strength B - Home →', home.map(e => e.name).join(', '))
console.log('  no machine work at home:',
  !home.some(e => ['Leg Press', 'Leg Extension - Single Leg', 'Hamstring Curl - Single Leg'].includes(e.name)))

const plyos = await planAndRead('Plyos')
await page.screenshot({ path: 'qa/shots/v5-plyos.png', fullPage: true })
console.log('Plyos →', plyos.map(e => e.name).join(', '))
console.log('  single leg broad jump present:', plyos.some(e => e.name === 'Single Leg Jump'))

// The prescription has to be editable, not just importable.
await page.goto(`${B}/programs`, { waitUntil: 'networkidle' })
await page.waitForTimeout(600)
await page.getByRole('link', { name: 'Edit Knee Rehab' }).click()
await page.waitForTimeout(600)
await page.getByText('Strength A - Gym').first().click()
await page.waitForTimeout(800)
await page.getByRole('button', { name: /^Leg Press/ }).click()
const noteField = page.getByLabel('Notes for Leg Press')
console.log('notes editable in the builder:', await noteField.count() > 0)
console.log('  prefilled with the prescription:', await noteField.inputValue())
await noteField.fill('3 RIR \u00b7 2 min rest')
await page.waitForTimeout(1200)
await page.screenshot({ path: 'qa/shots/v5-builder-notes.png', fullPage: true })
const saved = db.template_exercises.find(t => t.template_id === 'tpl-a' && t.sort_order === 0)
console.log('  saved to the db:', JSON.stringify(saved?.notes))

console.log('errors:', errors.length ? errors : 'none')
await browser.close()
