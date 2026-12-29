import { chromium } from 'playwright'
import { makeDb, installMock, seedHistory } from './mock.mjs'

/** Readable, reachable and not overflowing, on small phones, in both themes. */
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const found = new Map()
const note = (k, where) => found.set(k, [...(found.get(k) ?? []), where])

for (const colorScheme of ['light', 'dark']) for (const width of [320, 375, 430]) {
  const db = makeDb(); seedHistory(db)
  db.workout_sessions.push({ ...db.workout_sessions[1], id: 'late', scheduled_date: '2026-01-02', status: 'planned' })
  const page = await (await browser.newContext({ viewport: { width, height: 740 }, isMobile: true, hasTouch: true, colorScheme })).newPage()
  await installMock(page, db)
  await page.route('**/api/strava/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"configured":true,"connected":true}' }))
  const check = async where => {
    await page.waitForTimeout(450)
    const issues = await page.evaluate(() => {
      const out = []
      const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      const rgba = v => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255] }
      const lum = ([r, g, b]) => { const f = x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b) }
      const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3]))
      const ground = el => { const stack = []; for (let e = el; e; e = e.parentElement) { const b = rgba(getComputedStyle(e).backgroundColor); if (b[3] > 0) stack.push(b); if (b[3] === 1) break } let base = [255, 255, 255]; for (const b of stack.reverse()) base = over(b, base); return base }
      if (document.documentElement.scrollWidth > innerWidth) out.push(`overflow ${document.documentElement.scrollWidth - innerWidth}px`)
      const root = document.querySelector('[role=dialog]') ?? document.body
      for (const el of root.querySelectorAll('*')) {
        const text = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
        const r = el.getBoundingClientRect()
        if (!r.width || el.closest('[disabled], [aria-hidden=true], .recharts-wrapper')) continue
        if (text) {
          const bg = ground(el), fg = over(rgba(getComputedStyle(el).color), bg)
          const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x)
          const ratio = (a + .05) / (b + .05), size = parseFloat(getComputedStyle(el).fontSize)
          if (ratio < (size >= 18.6 ? 3 : 4.5)) out.push(`contrast ${ratio.toFixed(1)} "${el.textContent.trim().slice(0, 24)}"`)
          if (size < 12) out.push(`tiny ${size}px "${el.textContent.trim().slice(0, 24)}"`)
        }
        if (el.matches('button, a, input') && (r.height < 36 || r.width < 22)) out.push(`small target ${Math.round(r.width)}x${Math.round(r.height)} "${(el.ariaLabel || el.textContent).trim().slice(0, 24)}"`)
      }
      return out
    })
    issues.forEach(i => note(i, `${where} ${width} ${colorScheme}`))
  }
  const go = async (path, where) => { await page.goto('http://localhost:4173' + path, { waitUntil: 'networkidle' }); await page.waitForTimeout(500); await check(where) }
  const tap = async (name, where) => { await page.getByRole('button', { name }).first().click(); await check(where) }

  await go('/', 'today'); await tap('Start a workout or log a run', 'add'); await tap(/^S[AB] ?Strength B|Strength B/, 'workout sheet')
  await go('/log', 'log'); await go('/runs', 'runs'); await tap(/^Easy morning/, 'run sheet')
  await go('/programs', 'workouts'); await go('/program/prog-rehab', 'program'); await tap(/^Wed/, 'day')
  await go('/workout/tpl-pa', 'editor'); await tap(/^Bench Press/, 'editor open'); await tap('Add an exercise', 'picker')
  await go('/progress', 'progress'); await tap(/^B Stance/, 'exercise')
  await go('/settings', 'settings'); await go('/report', 'report')
  await go('/session/s1', 'session'); await tap(/Leg Extension/, 'loaded'); await tap('Start the rest timer', 'resting'); await tap('Finish workout', 'finish')
  await go('/session/s1', 'session'); await tap('Workout options', 'options')
  await go('/session/s3', 'done')
}
console.log('issues:', found.size || 'none')
for (const [k, v] of found) console.log(' ', k, '—', v.slice(0, 3).join('; '), v.length > 3 ? `+${v.length - 3}` : '')
await browser.close()
