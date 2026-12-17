import { cn } from '@/lib/utils'

// Scorecard notation from The Wager: circle birdie, double circle eagle, box bogey, double box double, solid triple+.
export function ScoreMark({ gross, par, sm }: { gross: number; par: number | null; sm?: boolean }) {
  const diff = par === null ? 0 : gross - par
  const base = cn('grid place-items-center font-semibold leading-none', sm ? 'text-[12.5px]' : 'text-[14px]')
  const red = 'border-[#b3261e] text-[#b3261e]'
  if (par === null || diff === 0) return <span className={cn(base, sm ? 'h-[20px] w-[20px]' : 'h-[24px] w-[24px]')}>{gross}</span>
  if (diff <= -2) return <span className={cn(base, sm ? 'h-[22px] w-[22px]' : 'h-[26px] w-[26px]', 'rounded-full border p-[2px]', red)}><span className={cn(base, 'h-full w-full rounded-full border', sm ? 'text-[11px]' : 'text-[13px]', red)}>{gross}</span></span>
  if (diff === -1) return <span className={cn(base, sm ? 'h-[20px] w-[20px]' : 'h-[24px] w-[24px]', 'rounded-full border-[1.5px]', red)}>{gross}</span>
  if (diff === 1) return <span className={cn(base, sm ? 'h-[20px] w-[20px]' : 'h-[24px] w-[24px]', 'rounded-[4px] border-[1.5px] border-foreground')}>{gross}</span>
  if (diff === 2) return <span className={cn(base, sm ? 'h-[22px] w-[22px]' : 'h-[26px] w-[26px]', 'rounded-[5px] border border-foreground p-[2px]')}><span className={cn(base, 'h-full w-full rounded-[3px] border border-foreground', sm ? 'text-[11px]' : 'text-[13px]')}>{gross}</span></span>
  return <span className={cn(base, sm ? 'h-[20px] w-[20px]' : 'h-[24px] w-[24px]', 'rounded-[4px] bg-foreground text-card')}>{gross}</span>
}

// Gold dots for handicap strokes on a hole.
export function StrokeDots({ n }: { n: number }) {
  if (n <= 0) return null
  return (
    <span className="absolute right-0.5 top-0.5 flex gap-[2px]" aria-label={`${n} stroke${n > 1 ? 's' : ''}`}>
      {Array.from({ length: n }, (_, i) => <span key={i} className="h-[4px] w-[4px] rounded-full bg-gold" />)}
    </span>
  )
}
