// Runs the game-engine checks in tests/engine (pure TypeScript, no server or browser).
import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const files = readdirSync('tests/engine').filter(f => f.endsWith('.ts')).sort()
let failed = 0
for (const f of files) {
  const r = spawnSync('npx', ['tsx', `tests/engine/${f}`], { encoding: 'utf8' })
  const ok = r.status === 0
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${f}${ok ? '' : `\n${r.stdout}${r.stderr}`}`)
}
console.log(`\n${files.length - failed}/${files.length} engine checks passed`)
process.exit(failed ? 1 : 0)
