'use client'

import { useRef } from 'react'
import { ChevronUp } from 'lucide-react'

// The score sheet, closed: a slim bar at the bottom for the next hole to play. Tap it or swipe it
// up to open the sheet on that hole.
export function PeekBar({ hole, par, si, onOpen }: { hole: number; par: number | null; si: number; onOpen: () => void }) {
  const startY = useRef<number | null>(null)
  return (
    <button
      type="button"
      onClick={onOpen}
      onTouchStart={e => { startY.current = e.touches[0].clientY }}
      onTouchEnd={e => { if (startY.current !== null && startY.current - e.changedTouches[0].clientY > 30) onOpen(); startY.current = null }}
      aria-label={`Score hole ${hole}`}
      className="fixed inset-x-0 bottom-0 z-30 mx-auto block w-full max-w-lg touch-none rounded-t-2xl border-t bg-card/95 px-4 pb-safe pt-1.5 text-left shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur active:bg-secondary"
    >
      <span className="mx-auto mb-1.5 block h-1 w-9 rounded-full bg-muted-foreground/25" />
      <span className="flex items-center gap-2 pb-2.5">
        <span className="min-w-0 flex-1 truncate text-[15px]">
          <span className="font-display text-[18px] text-primary">Hole {hole}</span>
          <span className="tabular text-muted-foreground"> · {par ? `Par ${par} · ` : ''}Hcp {si}</span>
        </span>
        <span className="flex shrink-0 items-center gap-0.5 text-[14px] font-semibold text-primary">Score <ChevronUp className="h-4 w-4" /></span>
      </span>
    </button>
  )
}
