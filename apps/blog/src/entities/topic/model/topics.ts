import { t, type Locale } from '@shared/i18n';

export const topicSlugs = [
  'product',
  'agent',
  'business',
  'career',
  'essays',
  'industry',
  'tools',
  'coding',
  'web-ops',
  'self-hosting',
  'math-modeling',
  'learning',
  'travel',
  'gadgets',
  'finance',
] as const;

export type Topic = (typeof topicSlugs)[number];

export const topicMessage = (topic: Topic) => `topic.${topic}` as const;

export const topicPath = (topic: Topic) => `/topics/${topic}/`;

/** The short introduction shown on a topic page and used in its link preview. */
export const topicDescription = (locale: Locale, topic: Topic) => t(locale, `topicIntro.${topic}`);
