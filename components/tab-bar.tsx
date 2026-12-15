'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CalendarDays, Trophy, Users } from 'lucide-react'
import { cn } from '@/lib/utils'

const TABS = [
  { href: '/', label: 'Bracket', icon: Trophy },
  { href: '/events', label: 'Events', icon: CalendarDays },
  { href: '/teams', label: 'Teams', icon: Users },
]

// The app's bottom tabs, like a phone app's.
export function TabBar() {
  const path = usePathname()
  return (
    <nav aria-label="Tabs" className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-safe backdrop-blur">
      <div className="mx-auto grid max-w-lg grid-cols-3">
        {TABS.map(t => {
          const on = t.href === '/' ? path === '/' : path.startsWith(t.href)
          return (
            <Link key={t.href} href={t.href} aria-current={on ? 'page' : undefined}
              className={cn('flex flex-col items-center gap-0.5 pb-1 pt-2 text-[11px] font-semibold', on ? 'text-primary' : 'text-muted-foreground/70')}>
              <t.icon className="h-[22px] w-[22px]" strokeWidth={on ? 2.2 : 1.8} />
              {t.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
