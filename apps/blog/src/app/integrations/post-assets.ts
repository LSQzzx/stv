/**
 * Serves the passthrough files that live next to each post (embedded HTML,
 * video) at `/blog/posts/<slug>/<file>` in dev, and copies them into the build.
 * Images are not passthrough: Astro's image pipeline owns them.
 */
import type { AstroIntegration } from 'astro';
import { parseFrontmatter } from 'astro/markdown';
import { appendFileSync, createReadStream, existsSync, readFileSync, readdirSync, mkdirSync, copyFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blogBasePath, passthroughAssetExtensions, postsBasePath } from '../../shared/config/site';
import { postAssetPath } from '../markdown/post-asset-url';

const publicPostsPath = `${blogBasePath}${postsBasePath}`;

const mimeTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.mov': 'video/quicktime',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
};

const isPassthrough = (name: string) => (passthroughAssetExtensions as readonly string[]).includes(extname(name).toLowerCase());

/** Reuse Astro's frontmatter parser for files copied outside the content collection. */
function isPublishedPost(folder: string): boolean {
  const file = join(folder, 'index.md');
  return existsSync(file) && !parseFrontmatter(readFileSync(file, 'utf8')).frontmatter.draft;
}

/** Copy only attachments belonging to published posts and keep the iframe documents out of search. */
export function copyPostAssets(postsDir: string, dir: URL): number {
  const headers: string[] = [];
  let copied = 0;
  for (const folder of readdirSync(postsDir, { withFileTypes: true })) {
    if (!folder.isDirectory()) continue;
    const slug = folder.name;
    const source = join(postsDir, slug);
    const assets = readdirSync(source).filter(isPassthrough);
    if (!assets.length || !isPublishedPost(source)) continue;
    const target = fileURLToPath(new URL(`.${publicPostsPath}/${slug}/`, dir));
    mkdirSync(target, { recursive: true });
    for (const name of assets) {
      if (name === 'index.html') throw new Error(`${slug}/index.html would replace the article`);
      copyFileSync(join(source, name), join(target, name));
      if (extname(name) === '.html') {
        // Exact paths, so a rule can never match the article, its cover or a video.
        const path = postAssetPath(slug, encodeURIComponent(name));
        headers.push(`${path}\n  X-Robots-Tag: noindex`);
      }
      copied += 1;
    }
  }
  if (headers.length) appendFileSync(new URL('_headers', dir), `\n${headers.join('\n')}\n`);
  return copied;
}

export function postAssets(): AstroIntegration {
  let postsDir = '';
  return {
    name: 'post-assets',
    hooks: {
      'astro:config:done': ({ config }) => {
        postsDir = fileURLToPath(new URL('../../content/posts/', config.root));
      },
      'astro:server:setup': ({ server }) => {
        let reloadTimer: ReturnType<typeof setTimeout> | undefined;
        const reloadOnAssetChange = (file: string) => {
          const rel = relative(postsDir, file);
          if (rel.startsWith('..') || !isPassthrough(file)) return;
          clearTimeout(reloadTimer);
          reloadTimer = setTimeout(() => server.ws.send({ type: 'full-reload' }), 50);
        };
        server.watcher.on('change', reloadOnAssetChange);
        server.watcher.on('add', reloadOnAssetChange);
        server.watcher.on('unlink', reloadOnAssetChange);

        const pattern = new RegExp(`^${publicPostsPath}/([^/]+)/([^/]+)$`);
        server.middlewares.use(function servePostAsset(req, res, next) {
          if (!req.url?.startsWith(`${publicPostsPath}/`)) return next();
          const url = new URL(req.url, 'http://localhost');
          let path: string;
          try {
            path = decodeURIComponent(url.pathname);
          } catch {
            res.statusCode = 400;
            return res.end();
          }
          const match = pattern.exec(path);
          if (!match || match.slice(1).some((part) => part.startsWith('.') || part.includes('\\'))) return next();
          const [, slug, requested] = match;
          const name = isPassthrough(requested) ? requested : `${requested}.html`;
          const folder = join(postsDir, slug);
          const file = join(folder, name);
          if (!existsSync(file) || !statSync(file).isFile() || !isPublishedPost(folder)) return next();
          if (extname(name) === '.html') {
            res.setHeader('X-Robots-Tag', 'noindex');
            if (requested === name) {
              res.statusCode = 307;
              res.setHeader('Location', postAssetPath(encodeURIComponent(slug), encodeURIComponent(name)) + url.search);
              return res.end();
            }
          }
          const size = statSync(file).size;
          const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? '');
          const start = range?.[1] ? Number(range[1]) : 0;
          const end = range?.[2] ? Number(range[2]) : size - 1;
          res.statusCode = range ? 206 : 200;
          res.setHeader('Content-Type', mimeTypes[extname(file).toLowerCase()]);
          res.setHeader('Cache-Control', 'no-cache');
          res.setHeader('Accept-Ranges', 'bytes');
          res.setHeader('Content-Length', end - start + 1);
          if (range) res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
          createReadStream(file, { start, end }).pipe(res);
        });

        // Astro prepends its slash guard after integration setup. Move just this
        // handler before that guard, leaving the security middleware in front.
        server.httpServer?.once('listening', () => {
          const { stack } = server.middlewares;
          const guard = stack.findIndex(({ handle }) => typeof handle === 'function' && handle.name === 'devTrailingSlash');
          const assets = stack.findIndex(({ handle }) => typeof handle === 'function' && handle.name === 'servePostAsset');
          if (guard >= 0 && assets > guard) stack.splice(guard, 0, ...stack.splice(assets, 1));
        });
      },
      'astro:build:done': ({ dir, logger }) => {
        const copied = copyPostAssets(postsDir, dir);
        logger.info(`copied ${copied} post assets`);
      },
    },
  };
}
