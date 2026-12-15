export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { getCourseTees, isFailure, failureStatus } from '@/lib/ghin'

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const courseId = Number(params.id)
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return NextResponse.json({ error: 'Invalid course' }, { status: 400 })
  }

  const result = await getCourseTees(courseId)
  if (isFailure(result)) {
    return NextResponse.json({ error: result.message, code: result.code }, { status: failureStatus[result.code] })
  }
  return NextResponse.json({ course: { id: courseId, ...result } })
}
