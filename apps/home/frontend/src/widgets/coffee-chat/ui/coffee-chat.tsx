import { site } from '@/shared/config'
import { getCopy, type Locale } from '@/shared/i18n'
import { QuietLink, Section } from '@/shared/ui/section'

/** The inline scheduler uses two columns from 576px, a taller single column below. */
export function CoffeeChat({ locale }: { locale: Locale }) {
  const { coffeeChat } = getCopy(locale)
  const { href, embedUrl } = site.coffeeChat
  return (
    <Section
      id="coffee-chat"
      title={coffeeChat.title}
      action={
        <QuietLink href={href} newTab>
          {coffeeChat.openInNewTab}
        </QuietLink>
      }
    >
      <p className="mb-4 text-pretty">{coffeeChat.note}</p>
      <div className="@container overflow-hidden rounded-continuous-xl border border-border bg-embed-surface">
        <iframe
          title={coffeeChat.title}
          loading="lazy"
          src={embedUrl}
          className="h-[880px] w-full border-0 @min-[36rem]:h-[800px]"
        />
      </div>
    </Section>
  )
}
