import type { APIContext } from 'astro';
import { renderOgImage, writingCard } from '@app/og';
import { localeFromParam, localeParams, t } from '@shared/i18n';

export const getStaticPaths = localeParams;

export async function GET({ params }: APIContext) {
  const locale = localeFromParam(params.locale);
  const image = await renderOgImage(writingCard(locale, t(locale, 'nav.writing')));
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/jpeg' } });
}
