import type { APIContext } from 'astro';
import { archiveCard, renderOgImage } from '@app/og';
import { getPosts } from '@entities/post';
import { localeFromParam, localeParams, t } from '@shared/i18n';

export const getStaticPaths = localeParams;

export async function GET({ params }: APIContext) {
  const locale = localeFromParam(params.locale);
  const posts = await getPosts();
  const image = await renderOgImage(archiveCard(locale, t(locale, 'archive.title'), posts));
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/jpeg' } });
}
