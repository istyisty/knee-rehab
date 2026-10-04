import { chromium } from 'playwright'
import { makeDb, installMock } from './mock.mjs'

/**
 * The failure that sent Ivan to me: the database was paused, every read threw,
 * and the app sat on a spinner showing nothing but console errors. These
 * assert that it now explains itself, quickly, and recovers when the server
 * comes back.
 */
const db = makeDb()
let down = true

const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', e => errors.push(String(e)))

await installMock(page, db)
// Registered last so it runs first: kills every read while `down`.
await page.route('**/rest/v1/**', async (route, request) => {
  if (down && request.method() === 'GET') return route.abort('connectionrefused')
  return route.fallback()
})
await page.route('**/api/strava/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"configured":false,"connected":false}' }))

const B = 'http://localhost:4173'

// --- 1. Cold start, backend down, nothing cached ---
const t0 = Date.now()
await page.goto(B + '/', { waitUntil: 'domcontentloaded' })
await page.getByText("Can't reach your data").waitFor({ timeout: 20000 })
const secs = (Date.now() - t0) / 1000
console.log(`explains the problem after ${secs.toFixed(1)}s (was an endless spinner)`)
console.log('under the 10s cap:', secs < 10)
console.log('offers a retry:', await page.getByRole('button', { name: /Try again/ }).count() > 0)
console.log('no spinner left running:', (await page.locator('.animate-spin').count()) === 0)
await page.screenshot({ path: 'qa/shots/v5-unreachable.png' })

// --- 2. Repeated failure names the likely cause ---
console.log('names the paused-project cause:',
  /pauses itself after about a week/.test(await page.locator('body').innerText()))

// --- 3. Retry recovers once the server is back ---
down = false
await page.getByRole('button', { name: /Try again/ }).click()
await page.waitForTimeout(2500)
const recovered = await page.locator('body').innerText()
console.log('recovers on retry:', recovered.includes('Plan workout') && !/Can't reach your data/.test(recovered))
await page.screenshot({ path: 'qa/shots/v5-recovered.png' })

// --- 4. With a cached copy: show the data, flag that it may be stale ---
down = true
await page.goto(B + '/', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(11000)
const cached = await page.locator('body').innerText()
console.log('cached copy still rendered:', cached.includes('Plan workout'))
console.log('stale banner shown:', /showing your last saved copy/i.test(cached))
await page.screenshot({ path: 'qa/shots/v5-stale.png' })

console.log('page errors:', errors.length ? errors : 'none')
await browser.close()
