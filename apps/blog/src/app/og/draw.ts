import { signatureArt } from '@shared/ui';
import { parseColor, rgba, token, type Color, type Scheme } from '@app/styles/tokens';

/** Pieces both card renderers draw with: the Open Graph cards and a post's portrait share card. */

export const colorOf = (name: string, scheme: Scheme = 'light'): Color => parseColor(token(scheme, name));
export const paint = (name: string, scheme: Scheme = 'light') => rgba(colorOf(name, scheme));
export const rgb = (name: string, scheme: Scheme = 'light') => {
  const { r, g, b } = colorOf(name, scheme);
  return `rgb(${r},${g},${b})`;
};

/** A color as SVG fill attributes; SVG takes the alpha separately. */
export const fill = (name: string, scheme: Scheme = 'light') => {
  const { r, g, b, alpha } = colorOf(name, scheme);
  return `fill="rgb(${r},${g},${b})" fill-opacity="${alpha}"`;
};

/** A color as SVG stroke attributes; SVG takes the alpha separately. */
export const stroke = (name: string, scheme: Scheme = 'light') => {
  const { r, g, b, alpha } = colorOf(name, scheme);
  return `stroke="rgb(${r},${g},${b})" stroke-opacity="${alpha}"`;
};

/** A React element as a plain object, which satori takes without React. */
export type Node = {
  type: string;
  key: null;
  props: {
    style?: Record<string, unknown>;
    src?: string;
    width?: number;
    height?: number;
    children?: Node | string | Array<Node | string>;
  };
};

export const div = (style: Record<string, unknown>, children?: Node['props']['children']): Node => ({
  type: 'div',
  key: null,
  props: { style: { display: 'flex', ...style }, children },
});

export const img = (src: string, width: number, height: number, style: Record<string, unknown> = {}): Node => ({
  type: 'img',
  key: null,
  props: { src, width, height, style: { width, height, ...style } },
});

export const svgData = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

/**
 * The signature as an image, so it stacks with the text beside it instead
 * of being placed by hand. The ink takes the scheme's text color; the heart
 * keeps its own.
 */
export function signatureImage(height: number, scheme: Scheme): Node {
  const width = Math.round((height * signatureArt.width) / signatureArt.height);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${signatureArt.width} ${signatureArt.height}"><path d="${signatureArt.ink}" ${fill('foreground', scheme)}/><path d="${signatureArt.heart}" ${fill('signature-heart')}/></svg>`;
  return img(svgData(svg), width, height);
}

/**
 * Builds a librsvg-compatible multi-layer drop shadow keyed off Navy Ink's
 * `--ink-900` tone (matching `--shadow-2`, `--shadow-3`, and `--shadow-4`).
 */
export function dropShadowFilter(
  id: string,
  layers: ReadonlyArray<{ dy: number; blur: number; opacity: number }>,
  tintToken = 'ink-900',
): string {
  const { r, g, b } = colorOf(tintToken);
  const rn = (r / 255).toFixed(4);
  const gn = (g / 255).toFixed(4);
  const bn = (b / 255).toFixed(4);
  const primitives = layers.map((layer, index) => {
    const out = `shadow-${index}`;
    const blur = layer.blur > 0 ? `<feGaussianBlur in="SourceAlpha" stdDeviation="${layer.blur}" result="${out}-blur"/>` : '';
    const blurIn = layer.blur > 0 ? `${out}-blur` : 'SourceAlpha';
    return `${blur}<feOffset in="${blurIn}" dx="0" dy="${layer.dy}" result="${out}-off"/>
      <feColorMatrix in="${out}-off" type="matrix" values="0 0 0 0 ${rn} 0 0 0 0 ${gn} 0 0 0 0 ${bn} 0 0 0 ${layer.opacity} 0" result="${out}"/>`;
  });
  const merges = [...layers.map((_, index) => `<feMergeNode in="shadow-${index}"/>`), '<feMergeNode in="SourceGraphic"/>'];
  return `<filter id="${id}" filterUnits="userSpaceOnUse" x="-80" y="-80" width="1360" height="790">
    ${primitives.join('\n    ')}
    <feMerge>${merges.join('')}</feMerge>
  </filter>`;
}

/**
 * Shared SVG `<defs>` for Navy Ink surfaces, dot grid texture, and soft
 * neutral shadows used by every non-post Open Graph card.
 */
export function surfaceDefs(): string {
  const panelFrom = paint('panel-face-from');
  const panelTo = paint('panel-face-to');
  const raisedFrom = paint('raised-face-from');
  const raisedTo = paint('raised-face-to');
  return `<defs>
    ${dropShadowFilter('og-shadow-raised', [
      { dy: 1, blur: 0, opacity: 0.045 },
      { dy: 4, blur: 6, opacity: 0.085 },
    ])}
    ${dropShadowFilter('og-shadow-panel', [
      { dy: 2, blur: 0, opacity: 0.045 },
      { dy: 10, blur: 14, opacity: 0.105 },
      { dy: 22, blur: 26, opacity: 0.06 },
    ])}
    ${dropShadowFilter('og-shadow-deep', [
      { dy: 3, blur: 0, opacity: 0.05 },
      { dy: 18, blur: 22, opacity: 0.145 },
      { dy: 28, blur: 34, opacity: 0.08 },
    ])}
    <linearGradient id="og-panel-face" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${panelFrom}"/>
      <stop offset="1" stop-color="${panelTo}"/>
    </linearGradient>
    <linearGradient id="og-raised-face" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${raisedFrom}"/>
      <stop offset="1" stop-color="${raisedTo}"/>
    </linearGradient>
    <pattern id="og-dot-grid" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="12" cy="12" r="1.2" ${fill('canvas-dot')}/>
    </pattern>
  </defs>`;
}

/** Calm architectural `--canvas` stage with subtle `--canvas-dot` dot grid. */
export function canvasBackdrop(width: number, height: number): string {
  return `<rect width="${width}" height="${height}" ${fill('canvas')}/>
  <rect width="${width}" height="${height}" fill="url(#og-dot-grid)" opacity="0.72"/>`;
}

/** Quiet flat `--background` paper ground with no dot grid. */
export function paperBackdrop(width: number, height: number): string {
  return `<rect width="${width}" height="${height}" ${fill('background')}/>`;
}

/** Crisp 1px perimeter hairline so card edges separate on both light and dark feeds. */
export function insetOutline(width: number, height: number): string {
  return `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" fill="none" ${stroke('image-outline')} stroke-width="1"/>`;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
}

/**
 * Draws a raised concentric panel bezel (`r_inner = r_outer - inset`) using
 * Navy Ink panel materials, returning both its SVG markup and the exact inner
 * content rectangle.
 */
export function bezelFrame(
  box: Rect,
  inset: number,
  options: { filterId?: string; innerFill?: string; highlight?: boolean } = {},
): { svg: string; inner: Rect } {
  const { filterId = 'og-shadow-panel', innerFill, highlight = true } = options;
  const inner: Rect = {
    x: box.x + inset,
    y: box.y + inset,
    width: box.width - 2 * inset,
    height: box.height - 2 * inset,
    radius: Math.max(0, box.radius - inset),
  };
  const outerRect = `<rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="${box.radius}" fill="url(#og-panel-face)" ${stroke('panel-edge')} stroke-width="1"/>`;
  const innerHighlight = highlight
    ? `<rect x="${box.x + 1}" y="${box.y + 1}" width="${box.width - 2}" height="${box.height - 2}" rx="${Math.max(0, box.radius - 1)}" fill="none" ${stroke('panel-highlight')} stroke-width="1" opacity="0.85"/>`
    : '';
  const well = innerFill
    ? `<rect x="${inner.x}" y="${inner.y}" width="${inner.width}" height="${inner.height}" rx="${inner.radius}" ${innerFill}/>`
    : '';
  return {
    svg: `<g filter="url(#${filterId})">${outerRect}${innerHighlight}</g>${well}`,
    inner,
  };
}
