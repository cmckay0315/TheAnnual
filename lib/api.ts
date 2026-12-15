import { NextResponse } from 'next/server'
import { describeDbError } from '@/lib/firebase-admin'

export function fail(err: unknown) {
  return NextResponse.json({ error: describeDbError(err) }, { status: 500 })
}

export const denied = () => NextResponse.json({ error: 'Not allowed' }, { status: 403 })
export const notFound = () => NextResponse.json({ error: 'Not found' }, { status: 404 })
