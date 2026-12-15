export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getGolfers, isFailure, failureStatus } from '@/lib/ghin'

export async function GET(request: Request) {
  const ids = (new URL(request.url).searchParams.get('ghin') ?? '')
    .split(',')
    .map(s => Number(s.trim()))
    .filter(n => Number.isInteger(n) && n > 0)
    .slice(0, 10)

  if (ids.length === 0) return NextResponse.json({ golfers: [] })

  const result = await getGolfers(ids)
  if (isFailure(result)) {
    return NextResponse.json({ error: result.message, code: result.code }, { status: failureStatus[result.code] })
  }
  return NextResponse.json({ golfers: result })
}
