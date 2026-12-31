'use client'

import { getMusicPlayerStore, type MusicPlayerSnapshot } from '@stv/music/player-store'
import {
  ArrowUpRight,
  ChevronDown,
  ListMusic,
  Pause,
  Play,
  SkipBack,
  SkipForward
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore
} from 'react'
import { clock, hasTranslation, showsTranslation, type Track } from '@/entities/playlist'
import { getCopy, localePath, type Locale } from '@/shared/i18n'
import { YouTubeMusicIcon } from '@/shared/ui/brand'
import { usePlaylist } from '../model/use-playlist'

/** Where the sung line sits in the lyrics viewport, as a share of its height. */
const LYRICS_FOCUS = 0.38
const HOME_SOURCE_ID = 'home'

const EXTERNAL_LINK = { target: '_blank', rel: 'noopener noreferrer' } as const

function subscribe(listener: () => void) {
  return getMusicPlayerStore().subscribe(listener)
}

function homeSnapshot() {
  const snapshot = getMusicPlayerStore().getSnapshot()
  return snapshot.source?.id === HOME_SOURCE_ID ? snapshot : null
}

/** Return to the persistent queue even when the GitHub issues have changed. */
export function HomeMusicPlayer({ locale }: { locale: Locale }) {
  const snapshot = useSyncExternalStore(subscribe, homeSnapshot, () => null)
  const playlist = usePlaylist(snapshot === null)
  const tracks = snapshot?.tracks ?? playlist
  const track = tracks[snapshot?.index ?? 0]
  if (!track) return null
  return <PlaylistCard tracks={tracks} track={track} locale={locale} snapshot={snapshot} />
}

interface PlaylistCardProps {
  tracks: readonly Track[]
  track: Track
  locale: Locale
  snapshot: MusicPlayerSnapshot | null
}

function PlaylistCard({ tracks, track, locale, snapshot }: PlaylistCardProps) {
  const copy = getCopy(locale).music
  const titleId = useId()
  const playlistId = useId()
  const store = getMusicPlayerStore()
  const [playlistOpen, setPlaylistOpen] = useState(false)
  const { index = 0, started, playing, error, activeLyric = -1 } = snapshot ?? {}
  const isHomeActive = snapshot !== null

  const hasMultiple = tracks.length > 1
  const lyrics = track.lyrics
  const lyricLang = lyrics && lyrics.lang !== 'und' ? lyrics.lang : undefined
  const showTranslation =
    lyrics?.translationLang && hasTranslation(lyrics)
      ? showsTranslation(lyrics.lang, lyrics.translationLang, locale)
      : false

  const cardRef = useRef<HTMLElement>(null)
  const sliderRef = useRef<HTMLInputElement>(null)
  const elapsedRef = useRef<HTMLSpanElement>(null)
  const lyricsViewportRef = useRef<HTMLDivElement>(null)
  const selectTrack = (nextIndex: number, autoPlay: boolean) => {
    store.playSource(tracks, nextIndex, { id: HOME_SOURCE_ID, href: localePath(locale) }, autoPlay)
  }
  const togglePlay = () => {
    if (homeSnapshot()) store.togglePlay()
    else selectTrack(index, true)
  }

  const seek = useCallback(
    (seconds: number) => {
      store.seek(seconds, {
        tracks,
        index,
        source: { id: HOME_SOURCE_ID, href: localePath(locale) }
      })
    },
    [store, tracks, index, locale]
  )

  // Native change commits once on release. React onChange would seek on every
  // pointer move. Playback position is painted at the precision of the slider.
  useEffect(() => {
    const slider = sliderRef.current
    const elapsed = elapsedRef.current
    if (!slider || !elapsed) return
    let editing = false
    let lastTick = -1
    const update = (time: number) => {
      const tick = Math.round(time * 10)
      if (tick === lastTick) return
      lastTick = tick
      if (!editing) slider.value = String(time)
      slider.style.setProperty(
        '--value',
        String(track.duration ? Math.min(time / track.duration, 1) : 0)
      )
      const label = clock(time)
      if (elapsed.textContent !== label) {
        elapsed.textContent = label
        slider.setAttribute('aria-valuetext', label)
      }
    }
    const preview = () => {
      editing = true
      update(slider.valueAsNumber)
    }
    const commit = () => {
      editing = false
      seek(slider.valueAsNumber)
    }
    const restore = () => {
      editing = false
      update(homeSnapshot()?.currentTime ?? 0)
    }
    restore()
    slider.addEventListener('input', preview)
    slider.addEventListener('change', commit)
    slider.addEventListener('pointercancel', restore)
    const unsubscribe = isHomeActive
      ? store.subscribeTime((time) => {
          if (!editing && homeSnapshot()?.track === track) update(time)
        })
      : undefined
    return () => {
      unsubscribe?.()
      slider.removeEventListener('input', preview)
      slider.removeEventListener('change', commit)
      slider.removeEventListener('pointercancel', restore)
    }
  }, [isHomeActive, store, track, seek])

  // Register the card without creating a YouTube iframe before interaction.
  useEffect(() => {
    const card = cardRef.current
    if (!card) return
    const handleReturn = () => {
      card.scrollIntoView({
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        block: 'center'
      })
      card
        .querySelector<HTMLButtonElement>('[data-home-music-play]')
        ?.focus({ preventScroll: true })
    }
    let active = true
    const visibility = new IntersectionObserver(([entry]) => {
      if (!active || !entry) return
      store.setCardVisibility(HOME_SOURCE_ID, track.id, entry.isIntersecting, handleReturn)
    })
    visibility.observe(card)
    return () => {
      active = false
      visibility.disconnect()
      store.clearCard(HOME_SOURCE_ID)
    }
  }, [store, track.id])

  // Read the committed DOM. This also works immediately after a track change,
  // without retaining an array of references to the previous song's lines.
  const placeLyrics = useCallback(() => {
    const viewport = lyricsViewportRef.current
    if (!viewport) return
    const line =
      viewport.querySelector<HTMLElement>('[aria-current]') ??
      viewport.querySelector<HTMLElement>('button')
    if (!line) return
    const offset = viewport.clientHeight * LYRICS_FOCUS - (line.offsetTop + line.offsetHeight / 2)
    viewport.style.setProperty('--offset', `${offset}px`)
  }, [])

  useLayoutEffect(placeLyrics, [activeLyric, started, track, placeLyrics])
  useEffect(() => {
    const viewport = lyricsViewportRef.current
    if (!viewport || !started) return
    const observer = new ResizeObserver(placeLyrics)
    observer.observe(viewport)
    if (viewport.firstElementChild) observer.observe(viewport.firstElementChild)
    return () => observer.disconnect()
  }, [started, track, placeLyrics])

  return (
    <section
      ref={cardRef}
      className="home-player mt-8 material-panel"
      data-material="raised"
      data-started={started ? '' : undefined}
      data-playing={playing ? '' : undefined}
      data-error={error ? '' : undefined}
      aria-labelledby={titleId}
    >
      <div className="home-player-head">
        <div className="home-player-art">
          {track.artwork && (
            <img
              src={track.artwork.src}
              width={track.artwork.width}
              height={track.artwork.height}
              alt=""
              decoding="async"
            />
          )}
        </div>

        <div className="home-player-info">
          <a id={titleId} className="home-player-title" href={track.url} {...EXTERNAL_LINK}>
            <span className="home-player-title-text">{track.title}</span>
            <YouTubeMusicIcon className="home-player-brand" />
          </a>
          <p className="home-player-artist">{track.artist}</p>
        </div>

        <div className="home-player-controls">
          {hasMultiple && (
            <button
              type="button"
              className="home-player-skip"
              aria-label={copy.previous}
              onClick={() => selectTrack(index - 1, Boolean(playing || started))}
            >
              <SkipBack className="size-4 fill-current" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            className="home-player-play"
            data-home-music-play
            aria-label={playing ? copy.pause : copy.play}
            onClick={togglePlay}
          >
            <Play className="icon-play size-[18px] fill-current" aria-hidden="true" />
            <Pause className="icon-pause size-[18px] fill-current" aria-hidden="true" />
          </button>

          {hasMultiple && (
            <button
              type="button"
              className="home-player-skip"
              aria-label={copy.next}
              onClick={() => selectTrack(index + 1, Boolean(playing || started))}
            >
              <SkipForward className="size-4 fill-current" aria-hidden="true" />
            </button>
          )}

          <a className="home-player-listen pressable" href={track.url} {...EXTERNAL_LINK}>
            {copy.listen}
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="home-player-progress">
        <span className="home-player-time tabular-nums" ref={elapsedRef}>
          {clock(0)}
        </span>
        <input
          ref={sliderRef}
          className="home-player-slider"
          type="range"
          min={0}
          max={track.duration}
          step={0.1}
          defaultValue={0}
          aria-label={copy.seek}
          aria-valuetext={clock(0)}
        />
        <span className="home-player-time tabular-nums">{clock(track.duration)}</span>
      </div>

      <p className="home-player-unavailable">{copy.unavailable}</p>

      {lyrics && (
        <div className="home-player-lyrics-fold" inert={!started}>
          <div className="home-player-fold-inner">
            <div
              ref={lyricsViewportRef}
              className="home-player-lyrics"
              role="region"
              aria-label={copy.lyrics}
            >
              <ol className="home-player-lines">
                {started &&
                  lyrics.lines.map((line, lineIndex) => (
                    <li key={`${track.id}-${lineIndex}-${line.time}`}>
                      <button
                        type="button"
                        className={line.text ? 'home-player-line' : 'home-player-line gap'}
                        tabIndex={-1}
                        aria-current={activeLyric === lineIndex ? 'true' : undefined}
                        onClick={() => seek(line.time)}
                      >
                        {line.text ? (
                          <>
                            <span className="home-player-line-text" lang={lyricLang}>
                              {line.text}
                            </span>
                            {showTranslation && line.translation && (
                              <span
                                className="home-player-line-translation"
                                lang={lyrics.translationLang}
                              >
                                {line.translation}
                              </span>
                            )}
                          </>
                        ) : (
                          <span aria-hidden="true">···</span>
                        )}
                      </button>
                    </li>
                  ))}
              </ol>
            </div>
          </div>
        </div>
      )}

      {hasMultiple && (
        <div className="home-player-playlist" data-open={playlistOpen ? '' : undefined}>
          <button
            type="button"
            className="home-player-playlist-toggle"
            aria-expanded={playlistOpen}
            aria-controls={playlistId}
            aria-label={playlistOpen ? copy.hidePlaylist : copy.showPlaylist}
            onClick={() => setPlaylistOpen((open) => !open)}
          >
            <span className="flex items-center gap-2">
              <ListMusic className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span className="text-xs font-medium text-muted-foreground">{copy.playlist}</span>
            </span>
            <span className="flex items-center gap-1.5 text-xs text-faint tabular-nums">
              <span>
                {index + 1} / {tracks.length}
              </span>
              <ChevronDown className="home-player-playlist-chevron size-3.5" aria-hidden="true" />
            </span>
          </button>

          <div id={playlistId} className="home-player-playlist-fold" inert={!playlistOpen}>
            <div className="home-player-fold-inner">
              <ol className="home-player-playlist-list">
                {tracks.map((item, itemIndex) => {
                  const isCurrent = itemIndex === index
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className="home-player-playlist-item list-row"
                        aria-current={isCurrent ? 'true' : undefined}
                        onClick={() => {
                          if (isCurrent) togglePlay()
                          else selectTrack(itemIndex, true)
                        }}
                      >
                        <span className="home-player-playlist-index tabular-nums">
                          {itemIndex + 1}
                        </span>
                        <span className="home-player-playlist-thumb">
                          {item.artwork && (
                            <img
                              loading="lazy"
                              src={item.artwork.src}
                              width={32}
                              height={32}
                              alt=""
                              decoding="async"
                            />
                          )}
                        </span>
                        <span className="min-w-0 flex-1 text-start">
                          <span className="home-player-playlist-title">{item.title}</span>
                          <span className="home-player-playlist-artist">{item.artist}</span>
                        </span>
                        <span className="shrink-0 text-xs text-faint tabular-nums">
                          {clock(item.duration)}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
