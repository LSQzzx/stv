import type { PlaylistEntry, Track } from '@/entities/playlist'
import { loadOwnerIssues } from '@/shared/api'

interface TrackEnvelope {
  success?: boolean
  data?: { track?: Track }
}

const trackCache = new Map<string, Track>()

/**
 * The owner's open `music` issues, newest first, sharing the single GitHub
 * request with moments (`view-stories`).
 */
export async function listPlaylistEntries(): Promise<PlaylistEntry[]> {
  const { playlist } = await loadOwnerIssues()
  return playlist
}

/**
 * Resolves a YouTube video id into a `Track` (title, artist, duration, cover,
 * synced lyrics) via the site's Worker endpoint `/api/music/<id>`.
 */
export async function fetchTrack(videoId: string, signal?: AbortSignal): Promise<Track | null> {
  if (signal?.aborted) return null
  const cached = trackCache.get(videoId)
  if (cached) return cached

  try {
    const response = await fetch(`/api/music/${encodeURIComponent(videoId)}/`, {
      headers: { Accept: 'application/json' },
      signal
    })
    if (!response.ok) return null
    const envelope = (await response.json()) as TrackEnvelope
    const track = envelope.success && envelope.data?.track ? envelope.data.track : null
    if (signal?.aborted || !track || track.id !== videoId) return null
    trackCache.set(videoId, track)
    return track
  } catch (error) {
    if (!signal?.aborted) console.error('Could not load playlist track.', error)
    return null
  }
}
