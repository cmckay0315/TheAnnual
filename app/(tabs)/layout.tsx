import Link from 'next/link'
import { Settings } from 'lucide-react'
import { Banner } from '@/components/shell'
import { TabBar } from '@/components/tab-bar'

// Bracket, Events and Teams share the silhouette header and the bottom tabs.
export default function TabsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header>
        <Banner right={<Link href="/commish" aria-label="Commissioner" className="grid h-9 w-9 place-items-center rounded-full bg-secondary/80 text-primary active:bg-border"><Settings className="h-[18px] w-[18px]" /></Link>} />
      </header>
      <main className="mx-auto max-w-lg px-5 pb-28 pt-4">{children}</main>
      <TabBar />
    </>
  )
}
