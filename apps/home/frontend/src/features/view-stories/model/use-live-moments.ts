'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { type LiveMoments, selectLive } from '@/entities/moment'
import { listMoments } from '../api/moments'

/** A stale response, expiry timer or departed page must not replace a newer list. */
export function useLiveMoments() {
  const [moments, setMoments] = useState<LiveMoments | null>(null)
  const generation = useRef(0)
  const expiry = useRef<number | undefined>(undefined)

  const refreshIfStale = useCallback(async () => {
    const request = ++generation.current
    try {
      const list = await listMoments()
      if (generation.current !== request) return
      window.clearTimeout(expiry.current)
      const update = () => {
        const now = new Date()
        const live = selectLive(list, now)
        setMoments(live)
        const next = Math.min(
          ...list
            .map(({ expiresAt }) => Date.parse(expiresAt))
            .filter((date) => date > now.getTime())
        )
        if (Number.isFinite(next)) {
          expiry.current = window.setTimeout(update, Math.min(next - now.getTime(), 2_147_483_647))
        }
      }
      update()
    } catch (error) {
      if (generation.current === request) console.error('Could not load moments.', error)
    }
  }, [])

  useEffect(() => {
    void refreshIfStale()
    return () => {
      generation.current++
      window.clearTimeout(expiry.current)
    }
  }, [refreshIfStale])

  return { moments, refreshIfStale }
}
