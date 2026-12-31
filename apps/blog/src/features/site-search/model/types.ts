import type { Locale, Localized } from '@shared/i18n';

export const kinds = ['post', 'project', 'topic', 'talk', 'page'] as const;
export type SearchKind = (typeof kinds)[number];

/** One record per destination. The search text is shared across editions. */
export interface SearchRecord {
  kind: SearchKind;
  url: string | Localized;
  title: Localized;
  keywords: string;
  meta?: Localized;
  lang?: Locale;
}
export type SearchIndex = SearchRecord[];
export const SEARCH_INDEX_PATH = '/blog/search-index.json';

export const normalize = (text: string) => text.normalize('NFKC').toLowerCase().trim();
