import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getCollection } from 'astro:content';
import { friendFaviconHost, visibleFriends, type FriendEntry } from '../model/friend';

const SOURCE_FAVICONS_DIR = join(dirname(fileURLToPath(import.meta.url)), '../../../../public/favicons');
const FAVICONS_DIR = existsSync(SOURCE_FAVICONS_DIR)
  ? SOURCE_FAVICONS_DIR
  : join(process.cwd(), 'public/favicons');

/** Public path to the cached favicon PNG for `url`, or null when none is stored on disk. */
export function friendFaviconPath(url: string): string | null {
  const host = friendFaviconHost(url);
  if (!host) return null;
  return existsSync(join(FAVICONS_DIR, `${host}.png`)) ? `/favicons/${host}.png` : null;
}

/** Loads friend entries from the `friends` content collection. */
export async function getFriends(options?: { includeHidden?: boolean }): Promise<FriendEntry[]> {
  const entries = await getCollection('friends');
  const mapped: FriendEntry[] = entries.map((entry) => ({
    id: entry.id,
    name: entry.data.name,
    url: entry.data.url,
    group: entry.data.group,
    description: entry.data.description,
    avatar: entry.data.avatar,
    feed: entry.data.feed,
    tags: entry.data.tags,
    socials: entry.data.socials,
    hidden: entry.data.hidden,
    hiddenReason: entry.data.hiddenReason,
    lastChecked: entry.data.lastChecked,
    order: entry.data.order,
  }));

  if (options?.includeHidden) {
    return mapped.sort((a, b) => {
      const orderDiff = (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER);
      if (orderDiff !== 0) return orderDiff;
      return a.name.localeCompare(b.name);
    });
  }

  return visibleFriends(mapped);
}
