import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { topicSlugs } from '@entities/topic';
import { youtubeVideoId } from '@entities/track';
import { friendGroups, normalizeSocialUrl, type SocialPlatform } from '@entities/friend';
import { loadTrack } from './music';
import { locales } from '@shared/i18n';
import { talkLinkName } from '@shared/config/site';

const localized = z.object(Object.fromEntries(locales.map((locale) => [locale, z.string()])) as Record<(typeof locales)[number], z.ZodString>);

const httpUrl = (label: string) =>
  z.string().url().refine((value) => {
    try {
      const protocol = new URL(value).protocol;
      return protocol === 'http:' || protocol === 'https:';
    } catch {
      return false;
    }
  }, { message: `${label} must be an http or https URL` });

const socialEntry = (platform: SocialPlatform) =>
  z.string().trim().min(1).refine((value) => normalizeSocialUrl(platform, value) !== '', {
    message: `Invalid ${platform} URL or handle`,
  }).optional();

const friendSocials = z
  .object({
    x: socialEntry('x'),
    telegram: socialEntry('telegram'),
    github: socialEntry('github'),
    threads: socialEntry('threads'),
    bluesky: socialEntry('bluesky'),
    mastodon: socialEntry('mastodon'),
    bilibili: socialEntry('bilibili'),
    youtube: socialEntry('youtube'),
    email: socialEntry('email'),
  })
  .strict()
  .default({});

const isoDateString = z
  .union([z.string(), z.date()])
  .transform((value) => (value instanceof Date ? value.toISOString().slice(0, 10) : value))
  .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected ISO date YYYY-MM-DD'));

/**
 * A song to play beside the text: a YouTube Music (or YouTube) watch link,
 * resolved here, while the content syncs, into the song and its lyrics. The
 * build copies `public/` before it renders pages, so the cover the lookup
 * stores there must exist by then.
 */
const music = z
  .url()
  .refine((link) => youtubeVideoId(link) !== null, { message: 'music: expected a YouTube Music link, https://music.youtube.com/watch?v=<id>' })
  .transform((link) => loadTrack(link))
  .optional();

const posts = defineCollection({
  loader: glob({
    pattern: '*/index.md',
    base: '../../content/posts',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: ({ image }) =>
    z.object({
      title: localized,
      summary: localized,
      date: z.coerce.date(),
      updated: z.coerce.date().optional(),
      tags: z.array(z.string()).default([]),
      topics: z.array(z.enum(topicSlugs)).min(1),
      icon: z.string().optional(),
      cover: image(),
      lang: z.enum(locales),
      notion: z.string().optional(),
      draft: z.boolean().default(false),
      related: z.array(z.string()).default([]),
      /** The body was polished with AI; the post then ends with a note saying so. */
      aiAssisted: z.boolean().default(false),
      /** Names, identifying details or circumstances were changed; the closing note says so. */
      detailsAltered: z.boolean().default(false),
      music,
    }),
});

const pages = defineCollection({
  loader: glob({ pattern: '*.md', base: '../../content/pages' }),
  schema: z.object({
    title: localized,
    summary: localized,
    order: z.number(),
    lang: z.enum(locales),
    notion: z.string().optional(),
    music,
  }),
});

// An info page has one set of metadata and a separate Markdown body per translation.
const pageEditions = defineCollection({
  loader: glob({ pattern: '{en,ja}/*.md', base: '../../content/pages' }),
  schema: z.object({}),
});

/** Terms a post can explain with `:term[…]{#id}`, one file per term: `content/glossary/<id>.yaml`. */
const glossary = defineCollection({
  loader: glob({ pattern: '*.yaml', base: '../../content/glossary' }),
  schema: z.object({
    term: localized,
    definition: localized,
    /** Where to read more about it. */
    source: z.url().optional(),
  }),
});

/** Friend and recommended site links, one file per site: `content/friends/<id>.yaml`. */
const friends = defineCollection({
  loader: glob({
    pattern: '*.yaml',
    base: '../../content/friends',
    generateId: ({ entry }) => entry.replace(/\.yaml$/, ''),
  }),
  schema: z.object({
    name: z.string().trim().min(1),
    url: httpUrl('url'),
    group: z.enum(friendGroups).default('friends'),
    description: z.union([z.string().trim().min(1), localized]).optional(),
    avatar: httpUrl('avatar').optional(),
    feed: httpUrl('feed').optional(),
    tags: z.array(z.string().trim().min(1).max(24)).max(4).default([]),
    socials: friendSocials,
    hidden: z.boolean().default(false),
    hiddenReason: z.string().trim().min(1).optional(),
    lastChecked: isoDateString.optional(),
    order: z.number().int().optional(),
  }),
});

/**
 * Talks, one folder each: `content/talks/<slug>/talk.yaml` describes it, and
 * `slides/` holds the built deck, published at `/talks/<slug>/`.
 */
const talks = defineCollection({
  loader: glob({
    pattern: '*/talk.yaml',
    base: '../../content/talks',
    generateId: ({ entry }) => entry.split('/')[0],
  }),
  schema: z.object({
    title: localized,
    /** Where it was given, in its own name: "muShenzhen × AAIF". */
    event: z.string(),
    date: z.coerce.date(),
    /** The language served at the deck's root. */
    lang: z.enum(locales),
    /** Additional editions under slides/<locale>/. */
    translations: z.array(z.enum(locales)).default([]),
    article: z.string().regex(/^[a-zA-Z0-9-]+$/).optional(),
    /** Short links for slide QR codes: `/talks/<slug>/<name>` redirects to the URL. */
    links: z.record(z.string().regex(talkLinkName), z.url({ protocol: /^https$/ })).default({}),
  }),
});

export const collections = { posts, pages, pageEditions, glossary, friends, talks };
