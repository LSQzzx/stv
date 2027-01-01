import { pick, type Locale } from '@shared/i18n';

export const friendGroups = ['friends', 'recommended'] as const;
export type FriendGroup = (typeof friendGroups)[number];

export const socialPlatforms = [
  'x',
  'telegram',
  'github',
  'threads',
  'bluesky',
  'mastodon',
  'bilibili',
  'youtube',
  'email',
] as const;
export type SocialPlatform = (typeof socialPlatforms)[number];

export type FriendSocials = Partial<Record<SocialPlatform, string>>;
export type FriendDescription = string | Record<Locale, string>;

export interface FriendEntry {
  id: string;
  name: string;
  url: string;
  group: FriendGroup;
  description?: FriendDescription;
  avatar?: string;
  feed?: string;
  tags: string[];
  socials: FriendSocials;
  hidden: boolean;
  hiddenReason?: string;
  lastChecked?: string;
  order?: number;
}

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAFE_HOST_PATTERN = /^[a-z0-9.-]+$/;

export function isValidFriendSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug);
}

/** Lowercase hostname without a leading `www.`, or an empty string for non-HTTP(S) URLs. */
export function friendHost(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

/** Safe hostname suitable for favicon filenames, or null when invalid. */
export function friendFaviconHost(url: string): string | null {
  const host = friendHost(url);
  if (!host || !SAFE_HOST_PATTERN.test(host) || host.includes('..')) return null;
  return host;
}

/** Pathname and query string without a trailing slash (empty string for a bare root URL). */
export function friendPath(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    const pathname = parsed.pathname.replace(/\/+$/, '');
    if (!pathname) return parsed.search ? `/${parsed.search}` : '';
    return `${pathname}${parsed.search}`;
  } catch {
    return '';
  }
}

/** Concise human-readable URL combining normalized host and path. */
export function friendDisplayUrl(url: string): string {
  const host = friendHost(url);
  if (!host) return '';
  return `${host}${friendPath(url)}`;
}

/** Returns the description for `locale`, falling back cleanly or returning null when absent. */
export function localizedFriendDescription(
  desc: FriendEntry['description'],
  locale: Locale,
): string | null {
  if (!desc) return null;
  if (typeof desc === 'string') {
    const trimmed = desc.trim();
    return trimmed ? trimmed : null;
  }
  const picked = pick(desc, locale)?.trim();
  if (picked) return picked;
  return desc.en?.trim() || desc.zh?.trim() || desc.ja?.trim() || null;
}

function parseHttpUrl(value: string): string {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.href;
  } catch {
    return '';
  }
}

/**
 * Normalizes a social profile URL or bare handle to a safe external URL.
 * Rejects dangerous schemes (`javascript:`, `data:`, etc.) by returning `""`.
 */
export function normalizeSocialUrl(platform: SocialPlatform, raw: string): string {
  const value = raw.trim();
  if (!value) return '';

  if (platform === 'email') {
    const address = /^mailto:/i.test(value) ? value.slice('mailto:'.length).trim() : value;
    if (SCHEME_PATTERN.test(address) || !EMAIL_PATTERN.test(address)) return '';
    return `mailto:${address}`;
  }

  if (/^https?:\/\//i.test(value)) {
    return parseHttpUrl(value);
  }

  if (SCHEME_PATTERN.test(value)) {
    return '';
  }

  if (/\s/.test(value)) {
    return '';
  }

  const handle = value.replace(/^@+/, '').replace(/^\/+|\/+$/g, '');
  if (!handle) return '';

  switch (platform) {
    case 'x':
      return handle.includes('/') ? '' : `https://x.com/${handle}`;
    case 'telegram':
      return handle.includes('/') ? '' : `https://t.me/${handle}`;
    case 'github':
      return handle.includes('/') ? '' : `https://github.com/${handle}`;
    case 'threads':
      return handle.includes('/') ? '' : `https://www.threads.net/@${handle}`;
    case 'bluesky':
      if (handle.includes('/')) return '';
      return `https://bsky.app/profile/${handle.includes('.') ? handle : `${handle}.bsky.social`}`;
    case 'mastodon': {
      const parts = handle.split('@');
      if (parts.length !== 2) return '';
      const [user, instance] = parts;
      if (!user || !instance || user.includes('/') || instance.includes('/') || !instance.includes('.')) {
        return '';
      }
      return parseHttpUrl(`https://${instance}/@${user}`);
    }
    case 'bilibili':
      return /^\d+$/.test(handle) ? `https://space.bilibili.com/${handle}` : '';
    case 'youtube':
      if (handle.includes('/')) return '';
      if (/^UC[\w-]{18,}$/.test(handle)) return `https://www.youtube.com/channel/${handle}`;
      return `https://www.youtube.com/@${handle}`;
  }
}

/** Excludes hidden friends and sorts by `order` ascending, then `name`. */
export function visibleFriends(friends: readonly FriendEntry[]): FriendEntry[] {
  return [...friends]
    .filter((friend) => !friend.hidden)
    .sort((a, b) => {
      const orderDiff = (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER);
      if (orderDiff !== 0) return orderDiff;
      return a.name.localeCompare(b.name);
    });
}
