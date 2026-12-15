// Usage (from repo root):
//   node .claude/skills/course-lookup/scripts/course-lookup.mjs --name "Pine Needles" [--state NC]
//   node .claude/skills/course-lookup/scripts/course-lookup.mjs --course 12345 [--raw]
import { getClient, args, unwrap } from '../../ghin-lookup/scripts/ghin-client.mjs'

const a = args()
const ghin = getClient()

if (a.course) {
  const course = unwrap(await ghin.courses.getDetails({ course_id: Number(a.course), tee_set_status: 'Active' }), 'courses.getDetails')
  if (a.raw) {
    console.log(JSON.stringify(course, null, 2))
    process.exit(0)
  }
  console.log(`${course.Facility?.FacilityName ?? ''} · ${course.CourseName} (${course.CourseCity ?? ''} ${course.CourseState ?? ''})`)
  if (course.invalidTeeSets?.length) console.log(`! ${course.invalidTeeSets.length} tee set(s) failed validation and are hidden from the app`)
  for (const t of course.TeeSets) {
    const total = t.Ratings.find(r => r.RatingType === 'Total')
    const holes = [...t.Holes].sort((x, y) => x.Number - y.Number)
    const usable = total && holes.length === 18
    const layout = holes.every(h => h.Par && h.Allocation)
    console.log(`\n${t.TeeSetRatingName} (${t.Gender ?? '?'}) id=${t.TeeSetRatingId}  ${total ? `${total.CourseRating}/${total.SlopeRating}` : 'no total rating'}  par ${t.TotalPar ?? '?'}  ${t.TotalYardage ?? '?'} yd${usable ? '' : '  [skipped by app: not an 18-hole tee with a total rating]'}${usable && !layout ? '  [no per-hole layout]' : ''}`)
    if (usable) {
      console.log('  Hole ' + holes.map(h => String(h.Number).padStart(3)).join(''))
      console.log('  Par  ' + holes.map(h => String(h.Par ?? '-').padStart(3)).join(''))
      console.log('  Hcp  ' + holes.map(h => String(h.Allocation ?? '-').padStart(3)).join(''))
    }
  }
} else if (a.name) {
  const value = unwrap(await ghin.courses.search({ name: a.name, ...(a.state ? { state: `US-${a.state}` } : {}) }), 'courses.search')
  if (value.invalid?.length) console.log(`! ${value.invalid.length} row(s) failed validation`)
  for (const c of value.courses) {
    console.log(`${String(c.CourseID).padEnd(7)} ${c.FacilityName}${c.CourseName && c.CourseName !== c.FacilityName ? ` · ${c.CourseName}` : ''}  — ${c.City ?? ''}, ${c.State ?? ''}  [${c.CourseStatus}]`)
  }
  console.log(`\n${value.courses.length} course(s). Inspect tees with --course <id>.`)
} else {
  console.error('Pass --name "<course name>" [--state XX], or --course <id>')
  process.exit(2)
}
