// Commissioner sets 16 players into 8 teams, sets up opening-day Match 1, a team scores it with its
// code, the match ends and the winner moves on in the bracket. Real API on the local file store.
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

  // Commissioner sign-in (wrong PIN first)
  await page.goto(`${BASE}/commish`)
  await page.getByLabel('Commissioner PIN').fill('1111')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByText('Wrong PIN.').waitFor()
  await page.getByLabel('Commissioner PIN').fill('2468')
  await page.getByRole('button', { name: 'Sign in' }).click()

  // One player by hand through the form, the rest straight through the API.
  await page.getByLabel('Player name').fill('Chris Mack')
  await page.getByLabel('Handicap index').fill('8.4')
  await page.getByRole('button', { name: 'Add player' }).click()
  await page.getByText('Added Chris Mack.').waitFor()
  await page.evaluate(async () => {
    const h = { 'Content-Type': 'application/json', 'x-commish-pin': '2468' }
    const { season } = await (await fetch('/api/season', { headers: h })).json()
    const names = ['Pat Jones', 'Sam Lee', 'Ray Diaz', 'Al Bundy', 'Bo Duke', 'Cy Young', 'Di Prince', 'Ed Ames', 'Fi Lane', 'Gus Grit', 'Hal Hope', 'Ike Ito', 'Jo March', 'Kip Kay', 'Lu Lowe']
    const players = [...season.players, ...names.map((n, i) => ({ id: `p${i}`, name: n, handicapIndex: (i * 1.7) % 22 }))]
    const teams = Array.from({ length: 8 }, (_, i) => ({ id: `t${i + 1}`, name: '', playerIds: [players[2 * i].id, players[2 * i + 1].id], seed: i + 1 }))
    await fetch('/api/season', { method: 'PUT', headers: h, body: JSON.stringify({ players, teams }) })
  })
  await page.reload()
  await page.getByText('Match 1: Mack / Jones vs Kay / Lowe').waitFor()
  const code8 = (await page.getByLabel('Seed 8 code').textContent()).trim()
  const code2 = (await page.getByLabel('Seed 2 code').textContent()).trim()
  await page.screenshot({ path: `${shots}/commish.png`, fullPage: true })

  // Match 1: venue defaults to The Plantation; course by hand (hole 2 a par 3)
  await page.getByText('Match 1: Mack / Jones vs Kay / Lowe').click()
  await page.waitForURL(/\/commish\/matches\/W1A/)
  assert.equal(await page.getByLabel('Venue').inputValue(), 'The Plantation, Indio')
  await page.getByLabel('Match date').fill('2027-01-16')
  await page.getByLabel('Venue').click()
  await page.getByRole('button', { name: 'Enter course by hand' }).click()
  await page.getByLabel('Manual course name').fill('The Plantation')
  await page.getByLabel('Tee').fill('Blue')
  await page.getByLabel('Par 2', { exact: true }).fill('3')
  await page.getByRole('button', { name: 'Use this course' }).click()
  await page.getByText('Strokes (frozen)').waitFor()
  // Par 71 vs rating 72 adds one. Chris 8.4 → 9 → 7 at 80%; the low man (Pat, Kip: 1) → Chris gets 6.
  await page.waitForFunction(() => document.querySelector('input[aria-label="Chris Mack strokes"]')?.value === '6')
  assert.equal(await page.getByLabel('Pat Jones strokes').inputValue(), '0')
  await page.screenshot({ path: `${shots}/match-setup.png`, fullPage: true })

  // Home: bracket with the hero image
  const phone = await browser.newContext({ ...devices['iPhone 14'] })
  const p2 = await phone.newPage()
  p2.on('pageerror', e => errors.push(e.message))
  await p2.goto(BASE)
  await p2.getByText('Winners bracket').waitFor()
  await p2.getByText('The Final', { exact: true }).waitFor()
  await p2.screenshot({ path: `${shots}/home.png`, fullPage: true })

  // Seed 2's code can't score Match 1; seed 8's can.
  await p2.getByRole('link', { name: /^Match 1:/ }).first().click()
  await p2.getByLabel('Team code').fill(code2)
  await p2.getByRole('button', { name: 'Start scoring' }).click()
  await p2.getByText('isn’t for either team').waitFor()
  await p2.getByLabel('Team code').fill(code8)
  await p2.getByRole('button', { name: 'Start scoring' }).click()
  await p2.getByRole('button', { name: 'Score hole 1' }).last().click()
  // Mack / Jones win every hole: both make par, Kay/Lowe make double (one stroke can't save them).
  const pros = ['Chris Mack', 'Pat Jones'], them = ['Kip Kay', 'Lu Lowe']
  const pars = [4, 3, 4, 4, 4, 4, 4, 4, 4, 4]
  for (let h = 1; h <= 10; h++) {
    await p2.getByText(new RegExp(`^Par ${pars[h - 1]} · Hcp`)).waitFor()
    for (const n of pros) await p2.locator(`input[aria-label="${n} score"]`).fill(String(pars[h - 1]))
    for (const n of them) await p2.locator(`input[aria-label="${n} score"]`).fill(String(pars[h - 1] + 3))
    await p2.getByRole('button', { name: `Save hole ${h}` }).click()
    if (h === 4) {
      await p2.getByRole('button', { name: 'Close' }).click()
      await p2.waitForTimeout(400)
      assert.match(await p2.getByLabel('Match status').textContent(), /Mack \/ Jones4 up · Thru 4/)
      await p2.screenshot({ path: `${shots}/match-live.png`, fullPage: true })
      await p2.getByRole('button', { name: 'Score hole 5' }).last().click()
    }
  }
  // 10 up with 8 left → over at 10: "10 & 8"
  await p2.waitForFunction(() => document.querySelector('[aria-label="Match status"]')?.textContent.includes('10 & 8'))
  await p2.getByText('Match decided').waitFor()

  // Winner into Match 5, loser into Match 7 (losers bracket)
  await p2.waitForTimeout(500)
  await p2.goto(BASE)
  await p2.getByRole('link', { name: /^Match 5: Mack \/ Jones vs TBD/ }).first().waitFor()
  await p2.getByRole('tab', { name: 'Losers bracket' }).click()
  await p2.getByRole('link', { name: /^Match 7: Kay \/ Lowe vs TBD/ }).first().waitFor()
  await p2.getByRole('link', { name: 'Events' }).click()
  await p2.getByRole('article', { name: 'Opening Day' }).getByRole('link', { name: /^Match 1: Mack \/ Jones vs Kay \/ Lowe/ }).waitFor()

  // Commissioner forfeit: seed 5 (Ames / Lane) beats seed 4 in Match 2 → Match 5 is The Pros v seed 5
  await page.goto(`${BASE}/commish/matches/W1B`)
  await page.getByRole('button', { name: 'Ames / Lane won' }).click()
  await page.getByRole('button', { name: '✓ Ames / Lane won' }).waitFor()
  await p2.goto(BASE)
  await p2.getByRole('link', { name: /^Match 5: Mack \/ Jones vs Ames \/ Lane/ }).first().waitFor()
  await p2.screenshot({ path: `${shots}/events-after.png`, fullPage: true })
  await p2.getByRole('link', { name: 'Teams' }).click()
  await p2.getByText('Chris Mack').waitFor()

  // Commissioner sets a max index and writes up the finale; Events shows both
  await page.goto(`${BASE}/commish`)
  await page.getByLabel('Max index').fill('18')
  await page.getByLabel('Max index').blur()
  await page.getByText('Max index 18.0.').waitFor()
  await page.getByLabel('The Finale about').fill('Thirty-six holes at Pine Valley.')
  await page.getByLabel('The Finale about').blur()
  await page.getByText('The Finale saved.').waitFor()
  await p2.goto(`${BASE}/events`)
  const fin = p2.getByRole('article', { name: 'The Finale' })
  await fin.getByText('Thirty-six holes at Pine Valley.').waitFor()
  assert.match(await fin.textContent(), /Max index18\.0/)

  assert.deepEqual(errors, [])
  await browser.close()
  console.log('bracket flow ok')
})().catch(e => { console.error(e); process.exit(1) })
