import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'

// The top of every screen: the silhouette and title, then the page's own name under the gold rule.
export function Banner({ back, right, small }: { back?: string; right?: React.ReactNode; small?: boolean }) {
  return (
    <div className="relative mx-auto max-w-lg px-5 pt-safe">
      <Link href="/" aria-label="Home"><img src={small ? '/annual-title.webp' : '/annual.webp'} alt="The Annual" className={small ? 'mx-auto box-content block h-[28px] w-auto pt-[16px]' : 'mx-auto block w-[88%] pt-3'} /></Link>
      {back && (
        <Link href={back} aria-label="Back" className="absolute left-4 top-[max(env(safe-area-inset-top),0.75rem)] grid h-9 w-9 place-items-center rounded-full bg-secondary/80 text-primary active:bg-border">
          <ChevronLeft className="h-5 w-5" />
        </Link>
      )}
      {right && <div className="absolute right-4 top-[max(env(safe-area-inset-top),0.75rem)]">{right}</div>}
      <div className={small ? 'mt-1.5' : 'mt-1'}><Rule /></div>
    </div>
  )
}

export function Header({ title, sub, back, right, small }: { title: string; sub?: string; back?: string; right?: React.ReactNode; small?: boolean }) {
  return (
    <header>
      <Banner back={back} right={right} small={small} />
      <div className="mx-auto max-w-lg px-5 pt-2 text-center">
        {sub && <p className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{sub}</p>}
        <h1 className={small ? 'font-display text-[17px] leading-tight text-primary' : 'font-display text-[20px] leading-tight text-primary'}>{title}</h1>
      </div>
    </header>
  )
}

export function Rule() {
  return (
    <div className="flex items-center gap-3 text-gold" aria-hidden>
      <span className="h-px flex-1 bg-gold/40" /><span className="text-[10px]">◆</span><span className="h-px flex-1 bg-gold/40" />
    </div>
  )
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{children}</h2>
}

export function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="space-y-1.5">
      <div className="flex items-end justify-between px-0.5">
        <SectionTitle>{title}</SectionTitle>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Spinner() {
  return <p className="py-10 text-center text-sm text-muted-foreground">Loading…</p>
}
