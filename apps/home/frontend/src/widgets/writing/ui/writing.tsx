import { blogLocalePath } from '@stv/i18n'
import { type Post, postUrl } from '@/entities/post'
import { getCopy, LOCALE_META, type Locale } from '@/shared/i18n'
import { formatDay } from '@/shared/lib'
import { QuietLink, Section } from '@/shared/ui/section'

/** Localized headlines lead to the original articles. Indicate the language once when shared. */
export function Writing({ posts, locale }: { posts: Post[]; locale: Locale }) {
  const { writing } = getCopy(locale)
  const chinese = posts.length > 0 && posts.every(({ lang }) => lang === 'zh')
  return (
    <Section
      id="writing"
      title={writing.title}
      action={<QuietLink href={blogLocalePath(locale)}>{writing.all}</QuietLink>}
    >
      {chinese && locale !== 'zh' && (
        <p className="text-sm text-muted-foreground">{writing.original}</p>
      )}
      <ul>
        {posts.map((post) => (
          <li key={post.slug}>
            <a
              href={postUrl(post)}
              hrefLang={LOCALE_META[post.lang].htmlLang}
              className="list-row flex flex-col gap-1 min-[26rem]:flex-row min-[26rem]:items-baseline min-[26rem]:justify-between min-[26rem]:gap-6"
            >
              <span className="line-clamp-2 min-w-0 wrap-anywhere">
                {post.title[locale]}
                {!chinese && post.lang !== locale && (
                  <span
                    className="ml-2 text-sm text-muted-foreground"
                    lang={LOCALE_META[post.lang].htmlLang}
                  >
                    {LOCALE_META[post.lang].name}
                  </span>
                )}
              </span>
              <time
                dateTime={post.publishedAt.slice(0, 10)}
                className="shrink-0 text-sm text-faint tabular-nums"
              >
                {formatDay(post.publishedAt, locale)}
              </time>
            </a>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
        <QuietLink href={blogLocalePath(locale, '/archive/')}>{writing.archive}</QuietLink>
        <QuietLink href={blogLocalePath(locale, '/#topics')}>{writing.topics}</QuietLink>
      </div>
    </Section>
  )
}
