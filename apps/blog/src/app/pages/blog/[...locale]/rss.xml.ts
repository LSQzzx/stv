import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPosts, postPath } from '@entities/post';
import { languageTags, postContentPath, localeFromParam, localeParams, localizePath, t } from '@shared/i18n';

const legacyOrigin = 'https://blog.stv.pm';

export const getStaticPaths = localeParams;

export async function GET(context: APIContext) {
  const locale = localeFromParam(context.params.locale);
  const posts = await getPosts();
  return rss({
    title: `${t(locale, 'nav.writing')} — ${t(locale, 'site.title')}`,
    description: t(locale, 'writing.description'),
    site: new URL(localizePath(locale, '/'), context.site),
    customData: `<language>${languageTags[locale]}</language>`,
    items: posts.map((post) => ({
      title: post.data.title[locale],
      description: post.data.summary[locale],
      pubDate: post.data.date,
      link: new URL(postContentPath(post.id, post.data.lang), context.site).href,
      // Keep the original feed identifiers even when the preferred article URL changes.
      customData: `<guid isPermaLink="true">${
        locale === 'zh' || locale === 'en'
          ? new URL(`${locale === 'en' ? '/en' : ''}${postPath(post.id)}`, legacyOrigin)
          : new URL(localizePath(locale, postPath(post.id)), context.site!)
      }</guid>`,
      categories: post.data.topics,
    })),
  });
}
