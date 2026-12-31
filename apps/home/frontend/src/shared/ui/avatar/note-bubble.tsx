'use client'

import { clsx } from 'clsx'

/**
 * A thought bubble over an avatar, the way a note sits over a profile photo
 * on Instagram: a raised bubble with two trailing dots that point back at
 * the photo. It pops in dot by dot, smallest first. Place it inside a
 * positioned box around the avatar; it rises from its lower-left corner.
 */
export function NoteBubble({
  text,
  label,
  className
}: {
  text: string
  /** Read before the text by assistive technology, e.g. "Note". */
  label: string
  className?: string
}) {
  return (
    <div className={clsx('pointer-events-none absolute', className)}>
      <span
        aria-hidden="true"
        className="home-note absolute -bottom-4 left-1 size-[7px] rounded-full note-face"
      />
      <span
        aria-hidden="true"
        className="home-note absolute -bottom-2 left-3 size-3 rounded-full note-face"
        style={{ animationDelay: '60ms' }}
      />
      <p
        className="home-note pointer-events-auto relative w-max max-w-[min(13.5rem,100vw-9rem)] origin-bottom-left rounded-[20px] note-face px-3.5 py-2 text-sm leading-snug text-pretty wrap-anywhere"
        style={{ animationDelay: '120ms' }}
      >
        <span className="visually-hidden">{label}: </span>
        <span className="line-clamp-3">{text}</span>
      </p>
    </div>
  )
}
