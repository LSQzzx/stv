import type { Locale, Localized } from '@/shared/i18n'

/** Serializable article data passed from Astro to the writing list. */
export interface Post {
  slug: string
  lang: Locale
  title: Localized<string>
  publishedAt: string
}
