/** Clean block entrance without per-character CJK jitter. */
export function TextReveal({ text, className }: { text: string; className?: string }) {
  return <p className={className}>{text}</p>
}
