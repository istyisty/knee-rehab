import { chromium } from 'playwright'
import { makeDb, installMock, seedHistory } from './mock.mjs'
import fs from 'node:fs'

/** Every screen, in light and dark, plus the checks a screenshot can't make. */
fs.mkdirSync('qa/shots', { recursive: true })
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const B = 'http://localhost:4173'
const problems = []

for (const scheme of (process.argv[2] ?? 'light,dark').split(',')) {
  const db = makeDb(); seedHistory(db)
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme })
  const page = await ctx.newPage()
  page.on('pageerror', e => problems.push(`${scheme}: ${e}`))
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('Failed to load resource')) problems.push(`${scheme}: ${m.text()}`) })
  await installMock(page, db)
  await page.route('**/api/strava/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ configured: true, connected: true, athlete_name: 'Test Runner', last_synced_at: new Date().toISOString() }) }))

  const shot = async (path, name, prep, full = false) => {
    if (path) await page.goto(B + path, { waitUntil: 'networkidle' })
    await page.waitForTimeout(700)
    if (prep) { await prep(); await page.waitForTimeout(600) }
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (wide > 0) problems.push(`${scheme} ${name}: ${wide}px of sideways scroll`)
    await page.screenshot({ path: `qa/shots/${scheme}-${name}.png`, fullPage: full })
  }
  const tap = name => page.getByRole('button', { name }).first().click()

  await shot('/', 'today')
  await shot('/', 'today-full', null, true)
  await shot(null, 'add', () => tap('Start a workout or log a run'))
  await shot(null, 'workout-sheet', () => page.getByRole('dialog').getByRole('button', { name: /Strength B/ }).click())
  await shot('/log', 'log')
  await shot('/runs', 'runs', null, true)
  await shot('/programs', 'workouts', null, true)
  await shot('/program/prog-rehab', 'program', null, true)
  await shot(null, 'program-day', () => tap(/^Wed/))
  await shot('/workout/tpl-a', 'workout-edit', () => tap(/^Leg Press/), true)
  await shot(null, 'picker', () => tap('Add an exercise'))
  await shot('/progress', 'progress', null, true)
  await shot(null, 'progress-exercise', () => tap(/^B Stance RDL/))
  await shot('/settings', 'settings', null, true)
  await shot('/report', 'report', null, true)
  await shot('/session/s1', 'session')
  await shot(null, 'session-loaded', () => tap(/^4\/8 Leg Extension/))
  await shot(null, 'finish', () => tap('Finish workout'))
  await shot('/session/s2', 'session-planned')
  await shot('/session/s3', 'session-done')
  await shot('/runs', 'run-sheet', () => tap(/^Easy morning/))
  await ctx.close()
}
console.log('problems:', problems.length ? problems : 'none')
await browser.close()
