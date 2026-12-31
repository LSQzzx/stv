import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, it } from 'vitest';
import { copyPostAssets } from './post-assets';

it('copies published attachments verbatim and scopes noindex to HTML embeds', ({ onTestFinished }) => {
  const root = mkdtempSync(join(tmpdir(), 'stv-post-assets-'));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const posts = join(root, 'posts');
  const output = join(root, 'dist');
  mkdirSync(output);
  writeFileSync(join(output, '_headers'), '/_astro/*\n  Access-Control-Allow-Origin: *\n');
  for (const slug of ['story', 'draft', 'orphan']) {
    const folder = join(posts, slug);
    mkdirSync(folder, { recursive: true });
    if (slug !== 'orphan') writeFileSync(join(folder, 'index.md'), `---\ndraft: ${slug === 'draft'}\n---\n`);
    writeFileSync(join(folder, 'demo.html'), '<main>Example</main>');
    writeFileSync(join(folder, 'clip.mp4'), Buffer.from([1, 2, 3]));
  }

  expect(copyPostAssets(posts, pathToFileURL(output + '/'))).toBe(2);
  const assets = join(output, 'blog/posts');
  expect(readFileSync(join(assets, 'story/demo.html'), 'utf8')).toBe('<main>Example</main>');
  expect(readFileSync(join(assets, 'story/clip.mp4'))).toEqual(Buffer.from([1, 2, 3]));
  expect(existsSync(join(assets, 'draft'))).toBe(false);
  expect(existsSync(join(assets, 'orphan'))).toBe(false);
  const headers = readFileSync(join(output, '_headers'), 'utf8');
  expect(headers).toContain('Access-Control-Allow-Origin: *');
  expect(headers).toContain('/blog/posts/story/demo\n  X-Robots-Tag: noindex');
  expect(headers).not.toContain('clip.mp4');
});
