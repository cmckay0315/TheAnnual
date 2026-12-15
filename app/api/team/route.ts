export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getSeason } from '@/lib/store'
import { teamFromCode } from '@/lib/auth'
import { fail } from '@/lib/api'

// Which team a code belongs to (the phone remembers it for later matches).
export async function POST(req: Request) {
  try {
    const teamId = teamFromCode(req, await getSeason())
    return NextResponse.json({ teamId }, { status: teamId ? 200 : 403 })
  } catch (e) { return fail(e) }
}
