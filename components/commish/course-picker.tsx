'use client'

import { useState } from 'react'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { CourseHole, EventCourse } from '@/lib/types'

interface Tee { id: number; name: string; gender: string; rating: number; slope: number; par: number; yards: number | null; holes: CourseHole[] }

const DEFAULT_SI = [1, 10, 3, 12, 5, 14, 7, 16, 9, 2, 11, 4, 13, 6, 15, 8, 17, 18]

// Course and tee from GHIN (The Wager's course routes), or typed in by hand.
export function CoursePicker({ value, onSave }: { value: EventCourse | null; onSave: (c: EventCourse) => void }) {
  const [q, setQ] = useState('')
  const [state, setState] = useState('CA')
  const [courses, setCourses] = useState<{ id: number; name: string; city: string; state: string }[] | null>(null)
  const [picked, setPicked] = useState<{ id: number; name: string; tees: Tee[] } | null>(null)
  const [err, setErr] = useState('')
  const [manual, setManual] = useState(false)

  const search = async () => {
    setErr('')
    const res = await fetch(`/api/courses/search?${new URLSearchParams({ q, state })}`).catch(() => null)
    const body = await res?.json().catch(() => ({}))
    if (!res?.ok) return setErr(body?.error ?? 'Course search failed. Enter it by hand below.')
    setCourses(body.courses)
  }
  const pick = async (id: number) => {
    const res = await fetch(`/api/courses/${id}`)
    const body = await res.json().catch(() => ({}))
    if (!res.ok) return setErr(body.error ?? 'Could not load tees')
    setPicked(body.course); setCourses(null)
  }

  return (
    <div className="space-y-3">
      {value && <p className="text-sm"><span className="font-semibold">{value.name}</span> · {value.tee} · {value.rating}/{value.slope} · par {value.par}</p>}
      {!picked && (
        <>
          <div className="grid grid-cols-[1fr_64px] gap-2">
            <Input type="search" aria-label="Course name" placeholder="Search courses" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && q.length >= 3 && search()} />
            <Input aria-label="Course state" maxLength={2} value={state} onChange={e => setState(e.target.value.toUpperCase())} />
          </div>
          <Button variant="outline" className="w-full" disabled={q.length < 3} onClick={search}><Search className="mr-2 h-4 w-4" />Find course</Button>
        </>
      )}
      {err && <p className="text-sm text-destructive">{err}</p>}
      {courses && (courses.length === 0 ? <p className="text-sm text-muted-foreground">No courses found.</p> : (
        <div className="max-h-64 divide-y overflow-y-auto rounded-xl border">
          {courses.map(c => <button key={c.id} onClick={() => pick(c.id)} className="block w-full px-3 py-2.5 text-left active:bg-secondary"><span className="block font-medium">{c.name}</span><span className="text-xs text-muted-foreground">{c.city}, {c.state}</span></button>)}
        </div>
      ))}
      {picked && (
        <div className="space-y-2">
          <p className="font-semibold">{picked.name}: pick the tee</p>
          <div className="divide-y rounded-xl border">
            {picked.tees.map(t => (
              <button key={t.id} onClick={() => { onSave({ ghinCourseId: picked.id, name: picked.name, tee: `${t.name}${t.gender === 'Female' ? ' (W)' : ''}`, rating: t.rating, slope: t.slope, par: t.par, yards: t.yards, holes: t.holes }); setPicked(null) }}
                className="flex w-full items-center justify-between px-3 py-2.5 text-left active:bg-secondary">
                <span className="font-medium">{t.name}{t.gender === 'Female' ? ' (W)' : ''}</span>
                <span className="text-sm text-muted-foreground tabular">{t.yards ? `${t.yards} yds · ` : ''}{t.rating}/{t.slope}</span>
              </button>
            ))}
          </div>
          <button className="text-sm text-muted-foreground underline" onClick={() => setPicked(null)}>Different course</button>
        </div>
      )}
      <button className="text-sm font-semibold text-primary" onClick={() => setManual(m => !m)}>{manual ? 'Hide' : 'Enter course by hand'}</button>
      {manual && <ManualCourse value={value} onSave={c => { onSave(c); setManual(false) }} />}
    </div>
  )
}

function ManualCourse({ value, onSave }: { value: EventCourse | null; onSave: (c: EventCourse) => void }) {
  const [name, setName] = useState(value?.name ?? '')
  const [tee, setTee] = useState(value?.tee ?? '')
  const [rating, setRating] = useState(String(value?.rating ?? 72))
  const [slope, setSlope] = useState(String(value?.slope ?? 113))
  const [pars, setPars] = useState(value?.holes.map(h => h.par) ?? Array(18).fill(4))
  const [sis, setSis] = useState(value?.holes.map(h => h.strokeIndex) ?? DEFAULT_SI)
  const valid = new Set(sis).size === 18 && sis.every(s => s >= 1 && s <= 18) && pars.every(p => p >= 3 && p <= 6)
  const grid = (label: string, vals: number[], set: (v: number[]) => void) => (
    <div className="grid grid-cols-9 gap-1">
      {vals.map((v, i) => <Input key={i} aria-label={`${label} ${i + 1}`} inputMode="numeric" className="h-9 px-0 text-center text-sm" value={v || ''} onChange={e => { const n = [...vals]; n[i] = Number(e.target.value) || 0; set(n) }} />)}
    </div>
  )
  return (
    <div className="space-y-2 rounded-xl border p-3">
      <div className="grid grid-cols-2 gap-2">
        <Input aria-label="Manual course name" placeholder="Course" value={name} onChange={e => setName(e.target.value)} />
        <Input aria-label="Tee" placeholder="Tee" value={tee} onChange={e => setTee(e.target.value)} />
        <Input aria-label="Rating" inputMode="decimal" placeholder="Rating" value={rating} onChange={e => setRating(e.target.value)} />
        <Input aria-label="Slope" inputMode="numeric" placeholder="Slope" value={slope} onChange={e => setSlope(e.target.value)} />
      </div>
      <p className="text-xs font-semibold text-muted-foreground">Pars, holes 1–18</p>{grid('Par', pars, setPars)}
      <p className="text-xs font-semibold text-muted-foreground">Stroke index, holes 1–18</p>{grid('SI', sis, setSis)}
      {!valid && <p className="text-xs text-destructive">Pars 3–6, and each stroke index 1–18 once.</p>}
      <Button className="w-full" disabled={!valid || !name} onClick={() => onSave({ name, tee, rating: Number(rating), slope: Number(slope), par: pars.reduce((a, b) => a + b, 0), holes: pars.map((p, i) => ({ number: i + 1, par: p, strokeIndex: sis[i] })) })}>Use this course</Button>
    </div>
  )
}
