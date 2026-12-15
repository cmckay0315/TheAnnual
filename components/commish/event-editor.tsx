'use client'

import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { CoursePicker } from '@/components/commish/course-picker'
import type { SeasonEvent } from '@/lib/types'

// One event's details: name, when, where, the course from GHIN, and the write-up shown on Events.
export function EventEditor({ event, onSave }: { event: SeasonEvent; onSave: (e: SeasonEvent) => void }) {
  const [about, setAbout] = useState(event.about)
  const field = (key: 'name' | 'when' | 'venue', label: string, placeholder: string) => (
    <label className="block text-sm font-medium">{label}
      <Input className="mt-1" aria-label={`${event.name} ${label.toLowerCase()}`} placeholder={placeholder} defaultValue={event[key]}
        onBlur={e => e.target.value !== event[key] && onSave({ ...event, [key]: e.target.value })} />
    </label>
  )
  return (
    <Card className="space-y-3 p-4">
      <p className="font-display text-[20px] leading-tight text-primary">{event.name}</p>
      {field('name', 'Name', 'Opening Day')}
      <div className="grid grid-cols-2 gap-2">
        {field('when', 'When', 'Sat, Jan 16')}
        {field('venue', 'Where', 'The Plantation, Indio')}
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium">Course and tees</p>
        <CoursePicker value={event.course} onSave={course => onSave({ ...event, course })} />
      </div>
      <label className="block text-sm font-medium">About the event
        <textarea aria-label={`${event.name} about`} rows={6} value={about} onChange={e => setAbout(e.target.value)}
          onBlur={() => about !== event.about && onSave({ ...event, about })}
          className="mt-1 block w-full rounded-xl border bg-card px-3 py-2 text-[15px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring" />
        <span className="text-xs font-normal text-muted-foreground">History, the course, side bets, dinner plans. A blank line starts a new paragraph.</span>
      </label>
    </Card>
  )
}
