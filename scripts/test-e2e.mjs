// Runs the browser tests in tests/e2e against a production build on port 3100. Each test mocks
// GHIN and use a local file store (LOCAL_STORE=1, wiped each run), so no Firebase or GHIN access is needed. Needs Playwright with Chromium installed.
// Screenshots land in tests/.shots. Pass test names to run just those: npm run test:e2e -- e2e wolf-order
import { readdirSync, mkdirSync, existsSync, rmSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'

const PORT = 3100
const only = process.argv.slice(2)
const files = readdirSync('tests/e2e').filter(f => f.endsWith('.js') && (!only.length || only.includes(f.replace(/\.js$/, '')))).sort()
mkdirSync('tests/.shots', { recursive: true })

// Always build first, so the tests never run against an old build.
if (!process.env.SKIP_BUILD) {
  console.log('Building…')
  const b = spawnSync('npx', ['next', 'build'], { stdio: 'inherit' })
  if (b.status !== 0) process.exit(1)
}

rmSync('.data', { recursive: true, force: true })
const server = spawn('npx', ['next', 'start', '-p', String(PORT)], { stdio: 'ignore', detached: true, env: { ...process.env, LOCAL_STORE: '1', COMMISSIONER_PIN: '2468' } })
const stop = () => { try { process.kill(-server.pid) } catch {} }
process.on('exit', stop)

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`http://localhost:${PORT}/`)).ok) return } catch {}
    await new Promise(r => setTimeout(r, 500))
  }
  throw new Error('server did not start')
}

await waitForServer()
let failed = 0
for (const f of files) {
  const r = spawnSync('node', [`tests/e2e/${f}`, 'tests/.shots'], { encoding: 'utf8', timeout: 180_000 })
  const ok = r.status === 0
  if (!ok) failed++
  const last = `${r.stdout}${r.stderr}`.trim().split('\n').filter(l => !/^\s+at /.test(l)).slice(-12).join('\n    ')
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${f}${ok ? '' : `\n    ${last}`}`)
}
console.log(`\n${files.length - failed}/${files.length} browser tests passed`)
stop()
process.exit(failed ? 1 : 0)
