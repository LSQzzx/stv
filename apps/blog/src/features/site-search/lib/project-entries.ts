import { fromHtml } from 'hast-util-from-html';
import { toString } from 'hast-util-to-string';

interface ProjectEntry {
  title: string;
  anchor: string;
  summary: string;
}

/** Match translated project headings by their outbound link, not their order or localized slug. */
export function projectEntries(html: string) {
  const entries = new Map<string, ProjectEntry>();
  const blocks = fromHtml(html, { fragment: true }).children.filter((node) => node.type === 'element');
  for (const [i, heading] of blocks.entries()) {
    if (heading.tagName !== 'h3') continue;
    const link = heading.children.find((node) => node.type === 'element' && node.tagName === 'a');
    const href = link?.type === 'element' && link.properties.href;
    const anchor = heading.properties.id;
    if (typeof href !== 'string' || typeof anchor !== 'string' || entries.has(href)) {
      throw new Error(`Expected a unique project link and anchor in "${toString(heading)}"`);
    }
    const next = blocks[i + 1];
    entries.set(href, {
      title: toString(heading),
      anchor,
      summary: next?.tagName === 'p' ? toString(next) : '',
    });
  }
  return entries;
}
