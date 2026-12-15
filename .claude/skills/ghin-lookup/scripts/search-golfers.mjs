// Usage (from repo root):
//   node .claude/skills/ghin-lookup/scripts/search-golfers.mjs --last McKay [--first Chris] [--state NC] [--raw]
//   node .claude/skills/ghin-lookup/scripts/search-golfers.mjs --ghin 1234567,7654321
import { getClient, args, unwrap } from './ghin-client.mjs'

const a = args()
const ghin = getClient()

let rows
if (a.ghin) {
  const numbers = String(a.ghin).split(',').map(Number)
  const value = unwrap(await ghin.golfers.getMany(numbers, { status: null }), 'golfers.getMany')
  if (value.missing.length) console.log(`Not found: ${value.missing.join(', ')}`)
  rows = value.golfers
} else if (a.last) {
  // Same request shapes, in the same order, as golferSearchAttempts in lib/ghin.ts.
  const name = { last_name: a.last, ...(a.first ? { first_name: a.first } : {}) }
  const paging = { per_page: 50, page: 1 }
  const st = s => (a.state ? { state: s, country: 'USA' } : {})
  const shapes = [
    ['golfers.json', { ...name, ...paging, ...st(a.state), from_ghin: true, status: 'Active', sorting_criteria: 'full_name', order: 'asc' }],
    ['golfers/search.json', { ...name, ...paging, ...st(a.state), status: 'Active' }],
    ['golfers/search.json', { ...name, ...paging, ...st(`US-${a.state}`), status: 'Active' }],
    ['golfers.json', { last_name: a.last, ...paging, ...st(a.state), from_ghin: true, status: 'Active', sorting_criteria: 'full_name', order: 'asc' }],
  ]
  rows = []
  for (const [endpoint, params] of shapes) {
    const result = endpoint === 'golfers.json' ? await ghin.golfers.globalSearch(params) : await ghin.golfers.search(params)
    const outcome = result.isErr() ? `error ${result.error.statusCode ?? ''} ${result.error.message}` : `${result.value.length} row(s)`
    console.log(`${endpoint.padEnd(20)} ${JSON.stringify(params)}\n  -> ${outcome}`)
    if (result.isOk() && result.value.length && !rows.length) rows = result.value
  }
  console.log('')
} else {
  console.error('Pass --last <name> [--first <name>] [--state XX], or --ghin <number[,number]>')
  process.exit(2)
}

if (a.raw) {
  console.log(JSON.stringify(rows, null, 2))
} else {
  console.log(`${rows.length} row(s)`)
  for (const g of rows) {
    console.log(`${String(g.ghin).padEnd(9)} ${`${g.first_name ?? ''} ${g.last_name}`.padEnd(28)} HI ${String(g.hi_display ?? g.handicap_index ?? 'NH').padEnd(6)} ${g.state ?? ''}  ${g.club_name ?? ''}${g.is_home_club ? ' (home)' : ''}`)
  }
}
