import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { InfoPage } from '@entities/info-page';
import type { Post } from '@entities/post';
import type { Talk } from '@entities/talk';
import type { Topic } from '@entities/topic';
import { friendFaviconHost, getFriends } from '@entities/friend';
import { talkOgPath } from '@shared/config';
import { localizePath, type Locale } from '@shared/i18n';
import { talkSummary } from '@app/integrations/talk-head';
import paleBlueDotUrl from '@stv/home/pale-blue-dot.jpg?inline';
import { OG_IMAGE_SIZE } from './size';

export { OG_IMAGE_SIZE };

/** What an Open Graph card shows; one card per page and locale. */
export type Card =
  | { kind: 'site'; locale: Locale }
  | { kind: 'post'; locale: Locale; title: string; cover: Buffer }
  | { kind: 'page'; locale: Locale; pageId: string; title: string; favicons?: Buffer[]; paleBlueDot?: Buffer }
  | { kind: 'writing'; locale: Locale; title: string }
  | { kind: 'archive'; locale: Locale; title: string; dates: Date[] }
  | { kind: 'topic'; locale: Locale; topic: Topic; title: string; cover?: Buffer }
  | { kind: 'talk'; locale: Locale; title: string; summary: string };

/** Public path of a card image; the route files under `pages/[...locale]/og/` serve them. */
export const ogImagePath = {
  site: (locale: Locale) => localizePath(locale, '/og/site.jpg'),
  writing: (locale: Locale) => localizePath(locale, '/og/writing.jpg'),
  archive: (locale: Locale) => localizePath(locale, '/og/archive.jpg'),
  topic: (locale: Locale, topic: Topic) => localizePath(locale, `/og/topics/${topic}.jpg`),
  post: (locale: Locale, id: string) => localizePath(locale, `/og/posts/${id}.jpg`),
  page: (locale: Locale, id: string) => localizePath(locale, `/og/pages/${id}.jpg`),
  /** Drawn only in the languages the talk has an edition in. */
  talk: (locale: Locale, id: string) => localizePath(locale, talkOgPath(id)),
};

export const siteCard = (locale: Locale): Card => ({ kind: 'site', locale });

export const writingCard = (locale: Locale, title: string): Card => ({ kind: 'writing', locale, title });

export const archiveCard = (locale: Locale, title: string, posts: readonly Post[]): Card => ({
  kind: 'archive',
  locale,
  title,
  dates: posts.map((post) => post.data.date),
});

/**
 * A post's cover, read from the source file beside the post. Posts name it
 * `cover.<ext>` (see docs/frontend/markdown.md); Astro does not expose the
 * source path of an imported image.
 */
export const readCover = (post: Post) => readFile(join(dirname(resolve(post.filePath!)), `cover.${post.data.cover.format}`));

export async function postCard(post: Post, locale: Locale): Promise<Card> {
  return {
    kind: 'post',
    locale,
    title: post.data.title[locale],
    cover: await readCover(post),
  };
}

export async function topicCard(locale: Locale, topic: Topic, title: string, latestPost?: Post): Promise<Card> {
  return {
    kind: 'topic',
    locale,
    topic,
    title,
    cover: latestPost ? await readCover(latestPost) : undefined,
  };
}

const SOURCE_FAVICONS_DIR = join(dirname(fileURLToPath(import.meta.url)), '../../../public/favicons');
const FAVICONS_DIR = existsSync(SOURCE_FAVICONS_DIR)
  ? SOURCE_FAVICONS_DIR
  : join(process.cwd(), 'public/favicons');

/** Reads up to `limit` real cached friend favicon PNG buffers, evenly sampled across visible friends. */
async function readFriendFavicons(limit = 16): Promise<Buffer[]> {
  const friends = await getFriends();
  const files: string[] = [];
  for (const friend of friends) {
    const host = friendFaviconHost(friend.url);
    if (!host) continue;
    const file = join(FAVICONS_DIR, `${host}.png`);
    if (existsSync(file)) files.push(file);
  }
  const picked =
    files.length <= limit
      ? files
      : Array.from({ length: limit }, (_, index) => files[Math.floor((index * files.length) / limit)]);
  return Promise.all(picked.map((file) => readFile(file)));
}

/** Decodes the inlined Pale Blue Dot photograph shared with `@stv/home`. */
function readPaleBlueDot(): Buffer {
  const marker = 'base64,';
  const index = paleBlueDotUrl.indexOf(marker);
  if (index < 0) throw new Error('og: pale-blue-dot asset is not base64-inlined');
  return Buffer.from(paleBlueDotUrl.slice(index + marker.length), 'base64');
}

export async function pageCard(page: InfoPage, locale: Locale): Promise<Card> {
  const base: Card = { kind: 'page', locale, pageId: page.id, title: page.data.title[locale] };
  if (page.id === 'friends') return { ...base, favicons: await readFriendFavicons(16) };
  if (page.id === 'about') return { ...base, paleBlueDot: readPaleBlueDot() };
  return base;
}

/** A talk's card in one edition's language: its title, and the event and date under it. */
export const talkCard = (talk: Talk, locale: Locale): Card => ({
  kind: 'talk',
  locale,
  title: talk.data.title[locale],
  summary: talkSummary(locale, talk.data.event, talk.data.date),
});
