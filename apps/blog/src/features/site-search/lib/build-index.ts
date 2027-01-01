import { getInfoPages, infoPagePath } from '@entities/info-page';
import { getPosts, withTopic } from '@entities/post';
import { getTalks } from '@entities/talk';
import { topicDescription, topicMessage, topicPath, topicSlugs } from '@entities/topic';
import { talkEditionPath } from '@shared/config';
import { defaultLocale, formatDate, locales, localizePath, postContentPath, t, LOCALE_META, type Locale, type Localized } from '@shared/i18n';
import { projectEntries } from './project-entries';
import { normalize, type SearchIndex } from '../model/types';

const localized = (value: (locale: Locale) => string): Localized =>
  Object.fromEntries(locales.map((locale) => [locale, value(locale)])) as Localized;

const keywords = (...values: string[]) => [...new Set(values.map(normalize))].join(' ');

export async function buildSearchIndex(): Promise<SearchIndex> {
  const [posts, editions, talks] = await Promise.all([getPosts(), Promise.all(locales.map(getInfoPages)), getTalks()]);
  const pages = editions[locales.indexOf(defaultLocale)];
  const index: SearchIndex = [];
  for (const { id, data } of posts) {
    index.push({
      kind: 'post',
      url: postContentPath(id, data.lang),
      title: data.title,
      lang: data.lang,
      meta: localized((l) => [formatDate(data.date, l), l === data.lang ? '' : t(l, 'post.bodyLanguage')].filter(Boolean).join(' · ')),
      keywords: keywords(...Object.values(data.summary), ...data.tags,
        ...data.topics.flatMap((topic) => locales.map((l) => t(l, topicMessage(topic))))),
    });
  }
  for (const page of pages) {
    const path = infoPagePath(page.id);
    index.push({
      kind: 'page',
      url: localized((l) => localizePath(l, path)),
      title: page.data.title,
      keywords: keywords(...Object.values(page.data.summary)),
    });
    if (page.id !== 'projects') continue;
    const projects = new Map(editions.map((pages, i) => {
      const copy = pages.find((entry) => entry.id === page.id);
      if (!copy?.rendered) throw new Error(`Missing project page for ${locales[i]}`);
      return [locales[i], projectEntries(copy.rendered.html)];
    }));
    for (const href of projects.get(defaultLocale)!.keys()) {
      const entry = (l: Locale) => {
        const project = projects.get(l)!.get(href);
        if (!project) throw new Error(`Missing ${l} project entry for ${href}`);
        return project;
      };
      index.push({
        kind: 'project',
        url: localized((l) => `${localizePath(l, path)}#${entry(l).anchor}`),
        title: localized((l) => entry(l).title),
        keywords: keywords(...locales.map((l) => entry(l).summary)),
      });
    }
  }
  for (const topic of topicSlugs) {
    if (!withTopic(posts, topic).length) continue;
    index.push({
      kind: 'topic',
      url: localized((l) => localizePath(l, topicPath(topic))),
      title: localized((l) => t(l, topicMessage(topic))),
      keywords: keywords(topic, ...locales.map((l) => topicDescription(l, topic))),
    });
  }
  for (const { id, data } of talks) {
    const edition = (l: Locale) => data.translations.includes(l) ? l : data.lang;
    index.push({
      kind: 'talk',
      url: localized((l) => talkEditionPath(id, edition(l), data.lang)),
      title: data.title,
      meta: localized((l) => [data.event, LOCALE_META[edition(l)].name].join(' · ')),
      keywords: keywords(data.event),
    });
  }
  return index;
}
