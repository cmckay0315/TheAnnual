// Commissioner sets up a season and an event, a group scores with its team code, the event goes
// final and the standings update. Real API against the local file store; GHIN isn't touched.
const { chromium, devices } = require('playwright')
const assert = require('node:assert/strict')
const BASE = 'http://localhost:3100'
const shots = process.argv[2] || 'tests/.shots'

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ ...devices['iPhone 14'] })
  const page = await ctx.newPage()
  page.on('dialog', d => d.accept())
  const errors = []
  page.on('pageerror', e => errors.push(e.message))

  // Commissioner sign-in
  await page.goto(`${BASE}/commish`)
  await page.getByLabel('Commissioner PIN').fill('1111')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByText('Wrong PIN.').waitFor()
  await page.getByLabel('Commissioner PIN').fill('2468')
  await page.getByRole('button', { name: 'Sign in' }).click()

  // Four players by hand
  for (const [n, i] of [['Chris Mack', '8.4'], ['Pat Jones', '14.1'], ['Sam Lee', '3.2'], ['Ray Diaz', '20.6']]) {
    await page.getByLabel('Player name').fill(n)
    await page.getByLabel('Handicap index').fill(i)
    await page.getByRole('button', { name: 'Add player' }).click()
    await page.getByText(n, { exact: true }).waitFor()
  }
  await page.screenshot({ path: `${shots}/commish.png`, fullPage: true })

  // New event
  await page.getByLabel('Event name').fill('Spring Opener')
  await page.getByLabel('Event date').fill('2026-04-12')
  await page.getByRole('button', { name: 'Add event' }).click()
  await page.waitForURL(/\/commish\/events\//)
  const eventId = page.url().split('/').pop()

  // Course by hand: all par 4 but hole 2 (par 3), default stroke indexes, rating 72, slope 113
  await page.getByRole('button', { name: 'Enter course by hand' }).click()
  await page.getByLabel('Manual course name').fill('Test Links')
  await page.getByLabel('Tee').fill('White')
  await page.getByLabel('Par 2', { exact: true }).fill('3')
  await page.getByRole('button', { name: 'Use this course' }).click()
  await page.getByText('Test Links', { exact: false }).first().waitFor()

  // Two teams: Chris + Pat, Sam + Ray
  await page.getByRole('button', { name: 'Add team' }).click()
  await page.getByLabel('Add player to Team 1').selectOption({ label: 'Chris Mack' })
  await page.getByText('Chris Mack').first().waitFor()
  await page.getByLabel('Add player to Team 1').selectOption({ label: 'Pat Jones' })
  await page.getByRole('button', { name: 'Add team' }).click()
  await page.getByLabel('Add player to Team 2').selectOption({ label: 'Sam Lee' })
  await page.getByText('(3)').waitFor() // Sam 3.2 + 1 → course 4 → plays 3 at 85%
  await page.getByLabel('Add player to Team 2').selectOption({ label: 'Ray Diaz' })
  await page.getByRole('table').getByText('Ray Diaz').waitFor()
  // Par 71 (one par 3) vs rating 72 adds a stroke. Ray: 20.6 + 1 = 21.6 → course 22 → plays 19 at 85% (18.7)
  assert.equal(await page.getByLabel('Ray Diaz plays off').inputValue(), '19')
  const code1 = (await page.getByLabel('Team 1 code').textContent()).trim()
  assert.match(code1, /^\d{4}$/)
  await page.screenshot({ path: `${shots}/event-setup.png`, fullPage: true })

  // A group scores on a fresh phone (no PIN)
  const phone = await browser.newContext({ ...devices['iPhone 14'] })
  const p2 = await phone.newPage()
  await p2.goto(`${BASE}/events/${eventId}`)
  await p2.getByRole('tab', { name: 'Our card' }).click()
  await p2.getByRole('button', { name: /^Team 1/ }).click()
  await p2.getByLabel('Team code').fill(code1 === '0000' ? '1111' : '0000')
  await p2.getByRole('button', { name: 'Start scoring' }).click()
  await p2.getByText('doesn’t match').waitFor()
  await p2.getByLabel('Team code').fill(code1)
  await p2.getByRole('button', { name: 'Start scoring' }).click()
  await p2.getByRole('button', { name: 'Score hole 1' }).last().click()
  // Hole 1 par 4 SI 1: Chris 5 (plays 8, stroke → net 4), Pat 4 (plays 13, stroke → net 3)
  await p2.locator('input[aria-label="Chris Mack score"]').fill('5')
  await p2.locator('input[aria-label="Pat Jones score"]').fill('4')
  await p2.getByRole('button', { name: 'Save hole 1' }).click()
  // Sheet moves to hole 2; par 3 there
  await p2.getByText('Par 3 · Hcp 10').waitFor()
  await p2.locator('input[aria-label="Chris Mack score"]').fill('3')
  await p2.locator('input[aria-label="Pat Jones score"]').fill('4')
  await p2.getByRole('button', { name: 'Save hole 2' }).click()
  await p2.getByRole('button', { name: 'Close' }).click()
  await p2.waitForTimeout(400)
  await p2.screenshot({ path: `${shots}/our-card.png`, fullPage: true })

  // Leaderboard: Team 1 is −1 thru 2 (net 3 on the 4, net 3 on the 3)
  await p2.getByRole('tab', { name: 'Leaderboard' }).click()
  await p2.waitForFunction(() => document.querySelector('[aria-label="Leaderboard"]')?.textContent.includes('thru 2'))
  const lb = await p2.getByLabel('Leaderboard').textContent()
  assert.match(lb, /Team 1.*-1.*thru 2/)
  await p2.screenshot({ path: `${shots}/leaderboard.png`, fullPage: true })

  // Commissioner makes it final; standings give Chris and Pat 100 each
  await page.goto(`${BASE}/commish/events/${eventId}`)
  await page.getByRole('button', { name: 'Final' }).click()
  await page.waitForTimeout(500)
  await page.goto(BASE)
  const table = page.getByLabel('Season standings')
  await table.waitFor()
  const rows = await table.locator('tbody tr').allTextContents()
  assert.match(rows[0], /Chris Mack|Pat Jones/)
  assert.match(rows[0], /100$/)
  assert.match(rows[2], /0$/)
  await page.screenshot({ path: `${shots}/home.png`, fullPage: true })

  // A final event refuses group scoring
  const res = await p2.evaluate(async ({ id, code }) => (await fetch(`/api/events/${id}/scores`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-team-code': code }, body: JSON.stringify({ teamId: 't', hole: 3, scores: {} }) })).status, { id: eventId, code: code1 })
  assert.ok(res === 403 || res === 409)

  assert.deepEqual(errors, [])
  await browser.close()
  console.log('season flow ok')
})().catch(e => { console.error(e); process.exit(1) })
