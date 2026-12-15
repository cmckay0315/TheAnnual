// Shared by the ghin-lookup and course-lookup skill scripts. Run scripts from the repo root.
import { readFileSync, existsSync } from 'node:fs'
import { GhinClient } from '@spicygolf/ghin'

function loadEnvFile(path) {
  if (!existsSync(path)) return
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

export function getClient() {
  loadEnvFile('.env.local')
  loadEnvFile('.env')
  const username = process.env.GHIN_EMAIL ?? process.env.GHIN_USERNAME
  const password = process.env.GHIN_PASSWORD
  if (!username || !password) {
    console.error('Missing GHIN_EMAIL / GHIN_PASSWORD. Put them in .env.local or export them.')
    process.exit(2)
  }
  return new GhinClient({ username, password })
}

export function args() {
  const out = {}
  const argv = process.argv.slice(2)
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) out[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? true : argv[++i]
  }
  return out
}

export function unwrap(result, what) {
  if (result.isErr()) {
    const e = result.error
    console.error(`${what} failed: ${e.name} ${e.code ?? ''} ${e.statusCode ?? ''} — ${e.message}`)
    process.exit(1)
  }
  return result.value
}
