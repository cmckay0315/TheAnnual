import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'

// The green header band used on every screen.
export function Header({ title, sub, back, right }: { title: string; sub?: string; back?: string; right?: React.ReactNode }) {
  return (
    <header className="fairway pt-safe text-primary-foreground">
      <div className="mx-auto flex max-w-lg items-center gap-2 px-4 pb-4 pt-3">
        {back && (
          <Link href={back} aria-label="Back" className="-ml-1 grid h-10 w-10 place-items-center rounded-full active:bg-white/10">
            <ChevronLeft className="h-5 w-5" />
          </Link>
        )}
        <div className="min-w-0 flex-1">
          {sub && <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-soft/80">{sub}</p>}
          <h1 className="truncate font-display text-[26px] leading-tight">{title}</h1>
        </div>
        {right}
      </div>
    </header>
  )
}

export function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-end justify-between px-1">
        <h2 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-muted-foreground"><span className="text-gold">◆</span>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Spinner() {
  return <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
}

