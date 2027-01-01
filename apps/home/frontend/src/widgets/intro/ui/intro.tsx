import { blogLocalePath } from '@stv/i18n'
import type { ReactNode } from 'react'
import { getCopy, type Locale } from '@/shared/i18n'
import { TextReveal } from '@/shared/ui/motion'
import { QuietLink } from '@/shared/ui/section'

export function Intro({ locale, avatar }: { locale: Locale; avatar: ReactNode }) {
  const { intro } = getCopy(locale)
  return (
    <div className="text-[1.0625rem] leading-relaxed">
      <div className="home-enter mb-6 -ml-[7px]">{avatar}</div>
      <h1 className="home-enter display-face text-[clamp(2rem,11vw,3rem)]">{intro.name}</h1>
      <TextReveal text={intro.bio} className="mt-5 text-pretty" />
      <QuietLink href={blogLocalePath(locale, '/about/')} className="mt-3">
        {intro.about}
      </QuietLink>
    </div>
  )
}
