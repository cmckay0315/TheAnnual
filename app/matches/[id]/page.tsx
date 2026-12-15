import { SLOTS } from '@/lib/bracket'
import MatchPage from './view'

// One page per bracket match, built ahead of time so the site can be served as plain files.
export const dynamicParams = false
export function generateStaticParams() { return SLOTS.map(s => ({ id: s.id })) }

export default function Page({ params }: { params: { id: string } }) {
  return <MatchPage params={params} />
}
