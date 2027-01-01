import type { VFile } from 'vfile';
import { basename, dirname } from 'node:path';
import { blogBasePath, postsBasePath } from '../../shared/config/site';

/** Slug of the post a markdown file belongs to (`content/posts/<slug>/index.md`). */
export function postSlugOf(file: VFile): string | undefined {
  const path = file.path;
  if (!path || basename(path) !== 'index.md') return undefined;
  return basename(dirname(path));
}

/** Workers Static Assets exposes HTML files without the extension. Keep scene parameters and anchors. */
export function postAssetPath(slug: string, name: string): string {
  const path = name.split(/[?#]/, 1)[0];
  return `${blogBasePath}${postsBasePath}/${slug}/${path.replace(/\.html$/, '')}${name.slice(path.length)}`;
}

/** Maps a post-relative asset path (`./demo.html`) to its public URL. */
export function resolvePostAsset(src: string, file: VFile): string {
  if (!src.startsWith('./')) return src;
  const slug = postSlugOf(file);
  if (!slug) file.fail(`relative asset ${src} outside a post folder`);
  return postAssetPath(slug, src.slice(2));
}
