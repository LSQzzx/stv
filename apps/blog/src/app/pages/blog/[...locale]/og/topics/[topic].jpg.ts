import type { APIContext } from 'astro';
import { renderOgImage, topicCard } from '@app/og';
import { getPosts, withTopic, type Post } from '@entities/post';
import { topicMessage, topicSlugs, type Topic } from '@entities/topic';
import { localeParams, t, type Locale } from '@shared/i18n';

export async function getStaticPaths() {
  const posts = await getPosts();
  const entries = topicSlugs
    .map((topic) => ({ topic, latestPost: withTopic(posts, topic)[0] }))
    .filter((entry): entry is { topic: Topic; latestPost: Post } => Boolean(entry.latestPost));
  return localeParams().flatMap(({ params, props }) =>
    entries.map(({ topic, latestPost }) => ({
      params: { ...params, topic },
      props: { ...props, topic, latestPost },
    })),
  );
}

export async function GET({ props }: APIContext) {
  const { locale, topic, latestPost } = props as { locale: Locale; topic: Topic; latestPost: Post };
  const image = await renderOgImage(await topicCard(locale, topic, t(locale, topicMessage(topic)), latestPost));
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/jpeg' } });
}
