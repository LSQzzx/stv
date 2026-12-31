import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { expect, it } from 'vitest';
import { rehypeFigures } from './rehype-figures';

it('gives an uncaptioned image an accessible name without adding a highlight block', async () => {
  const processor = await createMarkdownProcessor({ rehypePlugins: [rehypeFigures] });
  const { code } = await processor.render('![](./map.webp "Stations along the Thames")', {
    fileURL: new URL('file:///posts/example/index.md'),
  });
  expect(code).toContain('Stations along the Thames');
  expect(code).not.toContain('<figcaption>');
});

it('hands local article images to Astro with column sizes and preserves caption text', async () => {
  const processor = await createMarkdownProcessor({ rehypePlugins: [rehypeFigures] });
  const { code, metadata } = await processor.render('![A diagram](./diagram.webp)', {
    fileURL: new URL('file:///posts/example/index.md'),
  });
  expect(metadata.localImagePaths).toEqual(['./diagram.webp']);
  expect(code).toContain('<figcaption>A diagram</figcaption>');
  expect(code).toContain('min(92vw, 44rem)');
  expect(code).toContain('[400,720,1440]');
});
