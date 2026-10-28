import { chromium } from 'playwright'
import { makeDb, installMock } from './mock.mjs'

/**
 * The rest timer is one button in the pinned bar. It must not start itself
 * when a set is ticked, it must cost no layout while running, and it must
 * never end up under the finish dock the way the old bar did.
 */
const db = makeDb()
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', e => errors.push(String(e)))
await installMock(page, db)
await page.route('**/api/strava/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"configured":false,"connected":false}' }))

await page.goto('http://localhost:4173/session/s1', { waitUntil: 'networkidle' })
await page.waitForTimeout(900)

const idle = page.getByRole('button', { name: 'Start the rest timer' })
const running = page.getByRole('button', { name: /^Resting/ })

console.log('clock button in the pinned bar:', await idle.count() === 1)
console.log('no rest preset card:', !(await page.locator('body').innerText()).includes('Starts automatically'))

// Measure the page before anything starts, so we can prove the timer is free.
const heightBefore = await page.evaluate(() => document.body.scrollHeight)

// Ticking a set must NOT start it.
await page.getByRole('button', { name: 'Mark set complete' }).first().click()
await page.waitForTimeout(800)
console.log('ticking a set leaves it stopped:', await running.count() === 0)

// The button starts it.
await idle.click()
await page.waitForTimeout(1200)
console.log('tapping the clock starts it:', await running.count() === 1)
console.log('it counts down:', /Resting, (8[0-9]) seconds/.test(await running.getAttribute('aria-label')))
console.log('costs no layout:', await page.evaluate(() => document.body.scrollHeight) === heightBefore)

// It stays on screen when you scroll away from the top.
await page.evaluate(() => window.scrollTo(0, 1200))
await page.waitForTimeout(300)
const rb = await running.boundingBox()
console.log('still pinned after scrolling:', rb.y > 0 && rb.y < 200)
await page.screenshot({ path: 'qa/shots/v7-rest-running.png' })

// Nothing overlaps it, and the finish button is untouched.
const finish = page.getByRole('button', { name: 'Finish workout' })
const fb = await finish.boundingBox()
console.log('clear of the finish dock:', rb.y + rb.height < fb.y)
const hit = await page.evaluate(() => {
  const el = document.querySelector('button[aria-label^="Resting"]')
  const r = el.getBoundingClientRect()
  const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
  return el.contains(top) || top === el ? 'reachable' : `blocked by ${top?.className ?? top?.tagName}`
})
console.log('clock button:', hit)

// Tapping again stops it.
await running.click()
await page.waitForTimeout(400)
console.log('tapping again stops it:', await idle.count() === 1)

// The length lives in the workout options sheet now.
await page.getByRole('button', { name: 'Workout options' }).click()
await page.waitForTimeout(500)
const sheet = await page.locator('div.fixed.inset-0.z-50').innerText()
console.log('rest length set from the options sheet:', /rest timer/i.test(sheet) && sheet.includes('1.5m'))

console.log('errors:', errors.length ? errors : 'none')
await browser.close()
