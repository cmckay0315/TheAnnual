export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { isCommish } from '@/lib/auth'

// Checks the PIN the commissioner typed. Says so when the server has no PIN at all.
export async function POST(req: Request) {
  const ok = isCommish(req)
  const noPin = !process.env.COMMISSIONER_PIN?.trim() && process.env.LOCAL_STORE !== '1'
  return NextResponse.json({ ok, noPin }, { status: ok ? 200 : 403 })
}
