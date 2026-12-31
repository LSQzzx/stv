'use client'

import { useEffect, useState } from 'react'
import type { Track } from '@/entities/playlist'
import { fetchTrack, listPlaylistEntries } from '../api/playlist'

/** Reuse resolved tracks, but let new or removed issues change the list. */
export function usePlaylist(enabled: boolean): Track[] {
  const [tracks, setTracks] = useState<Track[]>([])

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const { signal } = controller

    async function load() {
      const entries = await listPlaylistEntries()
      if (signal.aborted || entries.length === 0) return

      const resolved = await Promise.all(entries.map((entry) => fetchTrack(entry.videoId, signal)))
      if (signal.aborted) return
      const valid = resolved.filter((track): track is Track => track !== null)
      setTracks(valid)
    }

    load().catch((error: unknown) => {
      if (!signal.aborted) console.error('Could not load playlist.', error)
    })

    return () => controller.abort()
  }, [enabled])

  return tracks
}
