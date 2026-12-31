import { splitTextUnits } from '@/shared/lib'

/** Keep the original word-by-word rise in CSS, with a bounded stagger even for CJK. */
export function TextReveal({ text, className }: { text: string; className?: string }) {
  const words = splitTextUnits(text)
  const step = Math.min(20, 120 / Math.max(words.length, 1))
  return (
    <p className={className}>
      {words.map((word, index) => (
        <span
          className="home-enter inline-block whitespace-pre"
          key={index}
          style={{ animationDelay: `${Math.round(index * step)}ms` }}
        >
          {word}
        </span>
      ))}
    </p>
  )
}
