'use client'

import { useCallback, useRef, useState } from 'react'

const STORAGE_KEY = 'stories-seen'

function read(): Set<number> {
  if (typeof window === 'undefined') return new Set()
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (Array.isArray(stored)) return new Set(stored.filter(Number.isSafeInteger))
  } catch (error) {
    console.warn('Could not read watched stories.', error)
  }
  return new Set()
}

/** The loaded avatar has no stories during hydration. Storage is optional for watching. */
export function useSeenStories(liveIds: readonly number[]) {
  const [seen, setSeen] = useState<ReadonlySet<number>>(read)
  const current = useRef(seen)

  const markSeen = useCallback(
    (id: number) => {
      if (current.current.has(id)) return
      const next = new Set(liveIds.filter((value) => value === id || current.current.has(value)))
      current.current = next
      setSeen(next)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([...next]))
      } catch (error) {
        console.warn('Could not save watched stories.', error)
      }
    },
    [liveIds]
  )

  return { seen, markSeen }
}
