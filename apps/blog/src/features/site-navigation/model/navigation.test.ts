import { describe, expect, it } from 'vitest';
import { currentSection, primary, secondary, siteNavigation } from './navigation';

describe('site navigation', () => {
  it.each([
    ['en', '/', '/blog/en/'],
    ['zh', '/zh/', '/blog/'],
    ['ja', '/ja/', '/blog/ja/'],
  ] as const)('keeps %s destinations in the selected edition', (locale, home, writing) => {
    const links = siteNavigation(locale);
    expect(links.home.href).toBe(home);
    expect(links.home.label).toContain('Steven Lynn');
    expect(links.talks.href).toBe(`${home}#talks`);
    expect(links.writing.href).toBe(writing);
    expect(links.topics.href).toBe(`${writing}#topics`);
    const urls = [...primary, ...secondary].map((key) => links[key].href);
    expect(new Set(urls).size).toBe(urls.length);
    expect(currentSection(home, links)).toBeUndefined();
    expect(currentSection(links.projects.href, links)).toBe('projects');
    expect(currentSection(links.about.href, links)).toBe('about');
    expect(currentSection(links.friends.href, links)).toBeUndefined();
    for (const path of ['', 'topics/product/', 'posts/example/', 'archive/']) {
      expect(currentSection(writing + path, links)).toBe('writing');
    }
  });
});
