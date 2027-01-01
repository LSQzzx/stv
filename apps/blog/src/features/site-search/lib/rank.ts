import type { Locale } from '@shared/i18n';
import { normalize, type SearchIndex, type SearchKind } from '../model/types';

/** Keep one set of normalized fields for the lifetime of the downloaded index. */
export function prepareSearch(index: SearchIndex) {
  return index.map((record) => {
    const titles = [...new Set(Object.values(record.title).map(normalize))];
    return { record, titles, text: [...titles, record.keywords].join(' ') };
  });
}

const DEFAULT_QUOTA: Record<SearchKind, number> = {
  post: 4,
  project: 3,
  talk: 1,
  page: 2,
  topic: 0,
};

/** Group related hits. An exact name such as "Arion" comes before a mention. */
export function rank(index: ReturnType<typeof prepareSearch>, query: string, locale: Locale, limit = 10): SearchIndex {
  const phrase = normalize(query);
  if (!phrase) {
    const buckets = new Map<SearchKind, SearchIndex>();
    for (const { record } of index) {
      const cap = DEFAULT_QUOTA[record.kind];
      if (!cap) continue;
      const list = buckets.get(record.kind) ?? [];
      if (list.length < cap) {
        list.push(record);
        buckets.set(record.kind, list);
      }
    }
    const order: SearchKind[] = ['post', 'project', 'talk', 'page', 'topic'];
    return order.flatMap((kind) => buckets.get(kind) ?? []).slice(0, limit);
  }
  const terms = [...new Set(phrase.split(/\s+/))];
  const hits = [];
  for (const { record, titles, text } of index) {
    if (!terms.every((term) => text.includes(term))) continue;
    const title = normalize(record.title[locale]);
    const score = titles.includes(phrase) ? 100 : terms.reduce((sum, term) =>
      sum + (title.includes(term) ? 5 : titles.some((candidate) => candidate.includes(term)) ? 3 : 1), 0);
    hits.push({ score, record });
  }
  const groups = new Map<SearchKind, SearchIndex>();
  for (const { record } of hits.sort((a, b) => b.score - a.score)) {
    const matches = groups.get(record.kind);
    if (matches) matches.push(record);
    else groups.set(record.kind, [record]);
  }
  // Reserve one slot for every matching kind before filling the remaining rows.
  const results: SearchIndex = [];
  let remaining = groups.size;
  for (const matches of groups.values()) {
    remaining--;
    results.push(...matches.slice(0, Math.max(1, limit - results.length - remaining)));
    if (results.length >= limit) break;
  }
  return results;
}
