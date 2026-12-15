export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getSeason } from '@/lib/store'
import { describeDbError } from '@/lib/firebase-admin'

export async function GET() {
  const out: Record<string, unknown> = { store: process.env.LOCAL_STORE === '1' ? 'local file' : 'firestore', commissionerPin: !!process.env.COMMISSIONER_PIN, ghin: !!process.env.GHIN_EMAIL && !!process.env.GHIN_PASSWORD }
  try { await getSeason(); out.db = 'ok' } catch (e) { out.db = describeDbError(e) }
  return NextResponse.json(out)
}
