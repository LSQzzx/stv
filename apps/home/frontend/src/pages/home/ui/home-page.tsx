import type { ReactNode } from 'react'
import type { Post } from '@/entities/post'
import type { Talk } from '@/entities/talk'
import type { Locale } from '@/shared/i18n'
import { CoffeeChat } from '@/widgets/coffee-chat'
import { Elsewhere } from '@/widgets/elsewhere'
import { Intro } from '@/widgets/intro'
import { Projects } from '@/widgets/projects'
import { Talks } from '@/widgets/talks'
import { Work } from '@/widgets/work'
import { Writing } from '@/widgets/writing'

export interface HomePageProps {
  locale: Locale
  posts: Post[]
  talks: Talk[]
  /** Astro hydrates just these three islands, independently. */
  avatar?: ReactNode
  music?: ReactNode
  gallery?: ReactNode
}

export function HomePage({ locale, posts, talks, avatar, music, gallery }: HomePageProps) {
  return (
    <div className="home-content space-y-16">
      <div className="mx-auto w-full max-w-2xl space-y-16 px-5 pt-4 sm:px-6 sm:pt-12">
        <div>
          <Intro locale={locale} avatar={avatar} />
          {music}
        </div>
        <Work locale={locale} />
        <Projects locale={locale} />
        <Writing posts={posts} locale={locale} />
        {talks.length > 0 && <Talks talks={talks} locale={locale} />}
      </div>
      <div className="mx-auto w-full max-w-4xl px-5 sm:px-6">{gallery}</div>
      <div className="mx-auto w-full max-w-2xl space-y-16 px-5 sm:px-6">
        <CoffeeChat locale={locale} />
        <Elsewhere locale={locale} />
      </div>
    </div>
  )
}
