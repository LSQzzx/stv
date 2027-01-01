import { describe, expect, it } from 'vitest';
import {
  friendDisplayUrl,
  friendFaviconHost,
  friendHost,
  friendPath,
  isValidFriendSlug,
  localizedFriendDescription,
  normalizeSocialUrl,
  socialPlatforms,
  visibleFriends,
  type FriendEntry,
} from './friend';

function makeFriend(overrides: Partial<FriendEntry> = {}): FriendEntry {
  return {
    id: 'example',
    name: 'Example',
    url: 'https://example.com/',
    group: 'friends',
    tags: [],
    socials: {},
    hidden: false,
    ...overrides,
  };
}

describe('friend domain helpers', () => {
  it('defines the expected ordered social platforms', () => {
    expect(socialPlatforms).toEqual([
      'x',
      'telegram',
      'github',
      'threads',
      'bluesky',
      'mastodon',
      'bilibili',
      'youtube',
      'email',
    ]);
  });

  it('validates lowercase kebab-case slugs', () => {
    expect(isValidFriendSlug('with-fish')).toBe(true);
    expect(isValidFriendSlug('202271')).toBe(true);
    expect(isValidFriendSlug('hello-ctf')).toBe(true);
    expect(isValidFriendSlug('With-Fish')).toBe(false);
    expect(isValidFriendSlug('-leading')).toBe(false);
    expect(isValidFriendSlug('with_underscore')).toBe(false);
    expect(isValidFriendSlug('')).toBe(false);
  });

  it('normalizes host, path, and display URL', () => {
    expect(friendHost('https://WWW.Example.COM/blog/')).toBe('example.com');
    expect(friendHost('http://blog.anontokyo.com/')).toBe('blog.anontokyo.com');
    expect(friendHost('javascript:alert(1)')).toBe('');
    expect(friendHost('not a url')).toBe('');

    expect(friendFaviconHost('https://www.with.fish/')).toBe('with.fish');
    expect(friendFaviconHost('ftp://example.com/')).toBeNull();

    expect(friendPath('https://example.com/')).toBe('');
    expect(friendPath('https://huizhou92.com/zh-cn/')).toBe('/zh-cn');
    expect(friendPath('https://huige233.github.io/vuepress-theme/?ref=1')).toBe('/vuepress-theme?ref=1');
    expect(friendPath('https://example.com/?a=1')).toBe('/?a=1');

    expect(friendDisplayUrl('https://www.dify.ai')).toBe('dify.ai');
    expect(friendDisplayUrl('https://huizhou92.com/zh-cn/')).toBe('huizhou92.com/zh-cn');
    expect(friendDisplayUrl('mailto:hi@example.com')).toBe('');
  });

  it('picks localized descriptions or plain strings', () => {
    expect(localizedFriendDescription(undefined, 'en')).toBeNull();
    expect(localizedFriendDescription('   ', 'zh')).toBeNull();
    expect(localizedFriendDescription('  Simple note  ', 'ja')).toBe('Simple note');

    const localized = { zh: '中文简介', en: 'English bio', ja: '日本語の紹介' };
    expect(localizedFriendDescription(localized, 'zh')).toBe('中文简介');
    expect(localizedFriendDescription(localized, 'en')).toBe('English bio');
    expect(localizedFriendDescription(localized, 'ja')).toBe('日本語の紹介');
  });

  it('normalizes full URLs and bare social handles', () => {
    expect(normalizeSocialUrl('x', '@Stv_Lynn')).toBe('https://x.com/Stv_Lynn');
    expect(normalizeSocialUrl('x', 'Stv_Lynn')).toBe('https://x.com/Stv_Lynn');
    expect(normalizeSocialUrl('x', 'https://x.com/Stv_Lynn')).toBe('https://x.com/Stv_Lynn');

    expect(normalizeSocialUrl('telegram', '@someone')).toBe('https://t.me/someone');
    expect(normalizeSocialUrl('github', '@octocat')).toBe('https://github.com/octocat');
    expect(normalizeSocialUrl('threads', '@creator')).toBe('https://www.threads.net/@creator');
    expect(normalizeSocialUrl('threads', 'creator')).toBe('https://www.threads.net/@creator');

    expect(normalizeSocialUrl('bluesky', '@alice')).toBe('https://bsky.app/profile/alice.bsky.social');
    expect(normalizeSocialUrl('bluesky', '@alice.dev')).toBe('https://bsky.app/profile/alice.dev');

    expect(normalizeSocialUrl('mastodon', '@bob@mastodon.social')).toBe('https://mastodon.social/@bob');
    expect(normalizeSocialUrl('mastodon', 'bob@example.org')).toBe('https://example.org/@bob');
    expect(normalizeSocialUrl('mastodon', '@bob')).toBe('');

    expect(normalizeSocialUrl('bilibili', '123456')).toBe('https://space.bilibili.com/123456');
    expect(normalizeSocialUrl('bilibili', 'not-an-id')).toBe('');

    expect(normalizeSocialUrl('youtube', '@channelname')).toBe('https://www.youtube.com/@channelname');
    expect(normalizeSocialUrl('youtube', 'UC12345678901234567890')).toBe(
      'https://www.youtube.com/channel/UC12345678901234567890',
    );

    expect(normalizeSocialUrl('email', 'friend@example.com')).toBe('mailto:friend@example.com');
    expect(normalizeSocialUrl('email', 'mailto:friend@example.com')).toBe('mailto:friend@example.com');
    expect(normalizeSocialUrl('email', 'MAILTO:friend@example.com')).toBe('mailto:friend@example.com');
    expect(normalizeSocialUrl('email', 'not-an-email')).toBe('');
  });

  it('rejects dangerous schemes and malformed social values', () => {
    expect(normalizeSocialUrl('x', 'javascript:alert(1)')).toBe('');
    expect(normalizeSocialUrl('github', 'data:text/html,<script>alert(1)</script>')).toBe('');
    expect(normalizeSocialUrl('telegram', 'vbscript:msgbox(1)')).toBe('');
    expect(normalizeSocialUrl('email', 'javascript:alert(1)')).toBe('');
    expect(normalizeSocialUrl('email', 'mailto:javascript:alert(1)')).toBe('');
    expect(normalizeSocialUrl('x', 'has spaces')).toBe('');
    expect(normalizeSocialUrl('x', '   ')).toBe('');
    expect(normalizeSocialUrl('x', 'foo/bar')).toBe('');
  });

  it('filters hidden entries and sorts by order then name', () => {
    const entries = [
      makeFriend({ id: 'z', name: 'Zeta' }),
      makeFriend({ id: 'hidden', name: 'Alpha', order: 1, hidden: true }),
      makeFriend({ id: 'b', name: 'Beta', order: 2 }),
      makeFriend({ id: 'a', name: 'Alpha', order: 2 }),
      makeFriend({ id: 'first', name: 'First', order: 1 }),
      makeFriend({ id: 'm', name: 'Mid' }),
    ];

    expect(visibleFriends(entries).map((entry) => entry.id)).toEqual(['first', 'a', 'b', 'm', 'z']);
  });
});
