'use client'

import { useState } from 'react'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export interface GhinHit { ghinNumber: string; firstName: string; lastName: string; handicapIndex: number | null; club: string; state: string }

// Golfer lookup by name through The Wager's GHIN routes.
export function GhinSearch({ onPick }: { onPick: (g: GhinHit) => void }) {
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [state, setState] = useState('CA')
  const [hits, setHits] = useState<GhinHit[] | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true); setErr('')
    const q = new URLSearchParams({ lastName: last, ...(first ? { firstName: first } : {}), ...(state ? { state } : {}) })
    const res = await fetch(`/api/ghin/search?${q}`).catch(() => null)
    const body = await res?.json().catch(() => ({}))
    setBusy(false)
    if (!res?.ok) { setErr(body?.error ?? 'GHIN lookup failed'); setHits(null); return }
    setHits(body.golfers)
  }
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_1fr_64px] gap-2">
        <Input type="search" aria-label="First name" placeholder="First" value={first} onChange={e => setFirst(e.target.value)} />
        <Input type="search" aria-label="Last name" placeholder="Last" value={last} onChange={e => setLast(e.target.value)} onKeyDown={e => e.key === 'Enter' && last && go()} />
        <Input aria-label="State" maxLength={2} value={state} onChange={e => setState(e.target.value.toUpperCase())} />
      </div>
      <Button variant="outline" className="w-full" disabled={!last || busy} onClick={go}><Search className="mr-2 h-4 w-4" />{busy ? 'Searching…' : 'Search GHIN'}</Button>
      {err && <p className="text-sm text-destructive">{err}</p>}
      {hits && (hits.length === 0 ? <p className="text-sm text-muted-foreground">No golfers found.</p> : (
        <div className="max-h-72 divide-y overflow-y-auto rounded-xl border">
          {hits.map(g => (
            <button key={g.ghinNumber} onClick={() => { onPick(g); setHits(null); setFirst(''); setLast('') }} className="flex w-full items-center gap-2 px-3 py-2.5 text-left active:bg-secondary">
              <span className="min-w-0 flex-1"><span className="block font-medium">{g.firstName} {g.lastName}</span><span className="block truncate text-xs text-muted-foreground">{g.club} · {g.state} · #{g.ghinNumber}</span></span>
              <span className="font-display text-lg tabular">{g.handicapIndex ?? '–'}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}
