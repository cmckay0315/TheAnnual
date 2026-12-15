export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { isCommish } from '@/lib/auth'

// Checks the PIN the commissioner typed.
export async function POST(req: Request) {
  return NextResponse.json({ ok: isCommish(req) }, { status: isCommish(req) ? 200 : 403 })
}
