import type { Post } from '@entities/post';
import { site } from '@shared/config';
import {
  defaultLocale, homeLocalePath, languageTags, locales, localizePath, postContentPath,
  stripLocale, t, type Locale,
} from '@shared/i18n';

export interface PageMeta {
  locale: Locale;
  title: string;
  description?: string;
  home?: boolean;
  notFound?: boolean;
  post?: Post;
}

const absolute = (path: string) => new URL(path, site.url).href;
const website = { '@id': absolute('/#website') };
const author = {
  '@type': 'Person',
  '@id': absolute('/#person'),
  name: site.author,
  url: absolute(localizePath(defaultLocale, '/about/')),
  sameAs: [site.links.github, site.links.x],
};

/** The interface may be translated even when the article is not. */
export function pageMetadata(pathname: string, image: string, props: PageMeta) {
  const { home, locale, post, notFound, title, description } = props;
  const path = stripLocale(pathname);
  const edition = (l: Locale) => home ? homeLocalePath(l) : localizePath(l, path);
  const canonical = absolute(post ? postContentPath(post.id, post.data.lang) : edition(locale));
  const original = !post || post.data.lang === locale;
  const alternates = post || notFound ? [] : [
    ...locales.map((l) => ({ lang: languageTags[l], href: absolute(edition(l)) })),
    { lang: 'x-default', href: absolute(home ? '/' : edition(defaultLocale)) },
  ];
  const inWriting = !!post || path.startsWith('/topics/') || path === '/archive/';
  const parents = home || notFound || path === '/' ? [] : [
    { name: t(locale, 'nav.home'), href: homeLocalePath(locale) },
    ...(inWriting ? [{ name: t(locale, 'nav.writing'), href: localizePath(locale, '/') }] : []),
  ];
  const crumbs = [...parents, { name: title, href: pathname }];
  const schema = !original || notFound ? null : {
    '@context': 'https://schema.org',
    '@graph': [
      ...(home && pathname === '/' ? [{ ...website, '@type': 'WebSite', name: site.author, url: absolute('/'), author }] : []),
      {
        '@type': post ? 'BlogPosting' : home || path === '/about/' ? 'ProfilePage' : 'CollectionPage',
        url: canonical, name: title, description, inLanguage: languageTags[locale],
        image: absolute(image), isPartOf: website,
        ...(home || path === '/about/' ? { mainEntity: author } : {}),
        ...(post ? {
          headline: title, author, mainEntityOfPage: canonical,
          datePublished: post.data.date.toISOString(),
          dateModified: post.data.updated?.toISOString(),
        } : {}),
      },
      ...(parents.length ? [{
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map(({ name, href }, index) => ({
          '@type': 'ListItem', position: index + 1, name, item: absolute(href),
        })),
      }] : []),
    ],
  };
  return {
    canonical, alternates, parents, imageUrl: absolute(image),
    jsonLd: schema && JSON.stringify(schema).replaceAll('<', '\\u003c'),
  };
}
