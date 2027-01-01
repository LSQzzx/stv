import type { Talk } from '@/entities/talk'
import { getCopy, LOCALE_META, type Locale } from '@/shared/i18n'
import { formatDay } from '@/shared/lib'
import { Section } from '@/shared/ui/section'

/** Every talk, newest first; each row opens its deck. */
export function Talks({ talks, locale }: { talks: Talk[]; locale: Locale }) {
  const copy = getCopy(locale)
  return (
    <Section id="talks" title={copy.talks.title}>
      <ul>
        {talks.map((talk) => (
          <li key={talk.href}>
            <a
              href={talk.href}
              hrefLang={LOCALE_META[talk.lang].htmlLang}
              className="list-row flex flex-col gap-1 min-[26rem]:flex-row min-[26rem]:items-baseline min-[26rem]:justify-between min-[26rem]:gap-6"
            >
              <span className="min-w-0">
                <span className="line-clamp-2 wrap-anywhere">{talk.title[locale]}</span>
                <span className="block text-sm text-muted-foreground">{talk.event}</span>
              </span>
              <time
                dateTime={talk.givenAt.slice(0, 10)}
                className="shrink-0 text-sm text-faint tabular-nums"
              >
                {formatDay(talk.givenAt, locale)}
              </time>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  )
}
