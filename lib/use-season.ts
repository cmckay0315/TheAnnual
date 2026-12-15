'use client'

import { useEffect, useState } from 'react'
import { api } from '@/lib/client'
import { cacheSeason, cachedSeason } from '@/lib/pending-holes'
import { resolveBracket } from '@/lib/bracket'
import type { Match, Season } from '@/lib/types'

export type SeasonData = { season: Season; matches: Match[] }

// The season and its matches: last copy straight away, then fresh from the server.
export function useSeason() {
  const [data, setData] = useState<SeasonData | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const c = cachedSeason<SeasonData>()
    if (c) setData(c)
    api.season().then(d => { cacheSeason(d); setData(d) }, e => { if (!c) setError(e.message) })
  }, [])
  const views = data ? resolveBracket(data.season, data.matches) : []
  return { data, error, views }
}
