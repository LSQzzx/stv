import { blogLocalePath } from '@stv/i18n'
import type { ReactNode } from 'react'
import { getCopy, type Locale } from '@/shared/i18n'
import { QuietLink } from '@/shared/ui/section'

/** Emphasize the leading phrase in ink while keeping the rest quiet. */
function BioLine({ text, className }: { text: string; className?: string }) {
  const separator = text.indexOf(' | ')
  if (separator === -1) return <p className={className}>{text}</p>
  return (
    <p className={className}>
      <span className="text-foreground">{text.slice(0, separator)}</span>
      {text.slice(separator)}
    </p>
  )
}

export function Intro({ locale, avatar }: { locale: Locale; avatar: ReactNode }) {
  const { intro } = getCopy(locale)
  return (
    <div className="text-[1.0625rem] leading-relaxed">
      <div className="home-enter mb-6 -ml-[7px]">{avatar}</div>
      <h1 className="home-enter display-face text-[clamp(2rem,11vw,3rem)]" lang="en">
        {intro.name}
      </h1>
      <BioLine
        text={intro.bio}
        className="home-enter mt-5 text-pretty text-muted-foreground"
      />
      <QuietLink href={blogLocalePath(locale, '/about/')} className="mt-3">
        {intro.about}
      </QuietLink>
    </div>
  )
}
