export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { searchGolfers, isFailure, failureStatus, type SearchAttempt } from '@/lib/ghin'

// Add &debug=1 to see each request shape tried against GHIN and what came back.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const firstName = searchParams.get('firstName')?.trim() || undefined
  const lastName = searchParams.get('lastName')?.trim()
  const state = searchParams.get('state')?.trim().toUpperCase() || undefined
  const debug = searchParams.get('debug') === '1'

  if (!lastName) {
    return NextResponse.json({ error: 'Enter a last name' }, { status: 400 })
  }
  if (state && !/^[A-Z]{2}$/.test(state)) {
    return NextResponse.json({ error: 'Invalid state' }, { status: 400 })
  }

  const attempts: SearchAttempt[] = []
  const result = await searchGolfers({ firstName, lastName, state }, attempts)
  const extra = debug ? { attempts } : {}
  if (isFailure(result)) {
    return NextResponse.json({ error: result.message, code: result.code, ...extra }, { status: failureStatus[result.code] })
  }
  return NextResponse.json({ golfers: result, ...extra })
}
