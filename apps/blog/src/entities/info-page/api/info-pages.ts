import { defaultLocale, type Locale } from '@shared/i18n';
import { getCollection, type CollectionEntry } from 'astro:content';

export type InfoPage = CollectionEntry<'pages'>;

export const infoPagePath = (id: string) => `/${id}/`;

/** Standalone pages (about, projects, friends) in navigation order. */
export async function getInfoPages(locale: Locale = defaultLocale): Promise<InfoPage[]> {
  const pages = (await getCollection('pages')).sort((a, b) => a.data.order - b.data.order);
  const translations = new Map((await getCollection('pageEditions')).map((entry) => [entry.id, entry]));
  return pages.map((page) => {
    if (page.data.lang === locale) return page;
    const edition = translations.get(`${locale}/${page.id}`);
    if (!edition?.rendered) throw new Error(`Missing ${locale} translation for ${page.id}`);
    return {
      ...page,
      data: { ...page.data, lang: locale },
      body: edition.body,
      filePath: edition.filePath,
      rendered: edition.rendered,
    };
  });
}
