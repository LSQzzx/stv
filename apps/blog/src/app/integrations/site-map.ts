import sitemap from '@astrojs/sitemap';
import { parseFrontmatter } from 'astro/markdown';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { site, talkEditionPath, talkToolPaths, talksBasePath } from '../../shared/config/site';
import { isLocale, postContentPath, stripLocale } from '../../shared/i18n';
import { talkInfo } from './talk-decks';
import { talkEditions } from './talk-head';

/** Include standalone decks and omit tools and translated shells of the same article. */
export function siteMap(content: string) {
  const talks = join(content, 'talks');
  const customPages = readdirSync(talks, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap(({ name }) => {
      const talk = talkInfo(talks, name);
      return talkEditions(talk).map((edition) => new URL(talkEditionPath(name, edition, talk.lang), site.url).href);
    });

  const posts = new Map<string, { path: string; updated?: string }>();
  return sitemap({
    customPages,
    filter(page) {
      const path = new URL(page).pathname;
      return !Object.values(talkToolPaths).some((tool) => path.startsWith(`${talksBasePath}/${tool}/`));
    },
    serialize(item) {
      const path = new URL(item.url).pathname;
      const slug = /^\/posts\/([^/]+)\/$/.exec(stripLocale(path))?.[1];
      if (!slug) return item;
      let post = posts.get(slug);
      if (!post) {
        const source = readFileSync(join(content, 'posts', slug, 'index.md'), 'utf8');
        const { lang, updated, draft } = parseFrontmatter(source).frontmatter;
        if (draft || !isLocale(lang)) throw new Error(`Unexpected post in sitemap: ${slug}`);
        post = { path: postContentPath(slug, lang), updated: updated && new Date(updated).toISOString() };
        posts.set(slug, post);
      }
      if (post.path !== path) return undefined;
      return post.updated ? { ...item, lastmod: post.updated } : item;
    },
  });
}
