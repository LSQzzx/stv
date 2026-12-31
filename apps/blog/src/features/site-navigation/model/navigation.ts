import { site } from '@shared/config';
import { homeLocalePath, localizePath, t, type Locale } from '@shared/i18n';

/** The two menus are complementary. Their keys also identify links on the shared 404 page. */
export const primary = ['writing', 'projects', 'talks', 'about'] as const;
export const secondary = ['topics', 'archive', 'friends', 'photos', 'contact', 'rss', 'source', 'github', 'x'] as const;

export function siteNavigation(locale: Locale) {
  const home = homeLocalePath(locale);
  const writing = localizePath(locale, '/');
  return {
    home: { href: home, label: t(locale, 'nav.brand', { name: site.author }) },
    writing: { href: writing, label: t(locale, 'nav.writing') },
    projects: { href: localizePath(locale, '/projects/'), label: t(locale, 'nav.projects') },
    talks: { href: `${home}#talks`, label: t(locale, 'nav.talks') },
    about: { href: localizePath(locale, '/about/'), label: t(locale, 'nav.about') },
    topics: { href: `${writing}#topics`, label: t(locale, 'nav.topics') },
    archive: { href: localizePath(locale, '/archive/'), label: t(locale, 'nav.archive') },
    friends: { href: localizePath(locale, '/friends/'), label: t(locale, 'nav.friends') },
    photos: { href: `${home}#photos`, label: t(locale, 'nav.photos') },
    contact: { href: `${home}#coffee-chat`, label: t(locale, 'nav.contact') },
    rss: { href: localizePath(locale, '/rss.xml'), label: t(locale, 'footer.rss') },
    source: { href: site.repository, label: t(locale, 'footer.source') },
    github: { href: site.links.github, label: 'GitHub' },
    x: { href: site.links.x, label: 'X' },
  };
}

export function currentSection(pathname: string, links: ReturnType<typeof siteNavigation>) {
  if (pathname === links.projects.href) return 'projects';
  if (pathname === links.about.href) return 'about';
  const writing = links.writing.href;
  if (pathname === writing || pathname === links.archive.href ||
      pathname.startsWith(`${writing}topics/`) || pathname.startsWith(`${writing}posts/`)) return 'writing';
}
