export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { searchCourses, isFailure, failureStatus } from '@/lib/ghin'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const q = searchParams.get('q')?.trim()
  const state = searchParams.get('state')?.trim().toUpperCase() || undefined

  if (!q || q.length < 3) return NextResponse.json({ courses: [] })
  if (state && !/^[A-Z]{2}$/.test(state)) {
    return NextResponse.json({ error: 'Invalid state' }, { status: 400 })
  }

  const result = await searchCourses({ name: q, state })
  if (isFailure(result)) {
    return NextResponse.json({ error: result.message, code: result.code }, { status: failureStatus[result.code] })
  }
  return NextResponse.json({ courses: result })
}
