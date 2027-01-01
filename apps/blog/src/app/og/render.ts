import satori from 'satori';
import sharp from 'sharp';
import { signatureArt } from '@shared/ui';
import { fitText, lineCount, type TextFit } from '@shared/lib';
import type { Scheme } from '@app/styles/tokens';
import { OG_IMAGE_SIZE, type Card } from './card';
import {
  bezelFrame,
  canvasBackdrop,
  colorOf,
  div,
  fill,
  insetOutline,
  paint,
  paperBackdrop,
  signatureImage,
  stroke,
  surfaceDefs,
  type Node,
} from './draw';
import { loadFonts, type LoadedFonts } from './fonts';

/**
 * Renders a 1200x630 Open Graph card as JPEG (`quality: 90, mozjpeg: true`).
 *
 * - `post` stays cover-first edge-to-edge with a lower-left scrim, signature,
 *   and title.
 * - Every other route uses Navy Ink tokens on calm architectural `--canvas`
 *   (dot-grid) or flat `--background` paper grounds, with a bespoke specimen
 *   on the right, zero counts/pills/descriptions, at most one `--primary`
 *   cornflower focal accent, safe >= 64px margins, and a clear bottom 70px
 *   hazard zone.
 */
const { width: WIDTH, height: HEIGHT } = OG_IMAGE_SIZE;
const MARGIN_X = 64;
const MARGIN_Y = 64;
const HAZARD_BOTTOM = 70;
const COPY_WIDTH = 456;
const TALK_COPY_WIDTH = 508;

const COVER_BOTTOM = 52;
const COVER_TITLE_WIDTH = 760;

const SIGNATURE_SMALL = 34;
const SIGNATURE_SITE = 104;
const SIGNATURE_ON_COVER = 36;

/** Earth's position inside `@stv/home/pale-blue-dot.jpg` (NASA/JPL-Caltech). */
const PALE_BLUE_DOT_EARTH = { x: 0.5945, y: 0.5195 } as const;

const titleSizes = {
  post: { sizes: [52, 46, 40, 36], lines: 2 },
  display: { sizes: [92, 84, 76, 68], lines: 2 },
  talk: { sizes: [68, 60, 54, 48], lines: 3 },
};
const TALK_SUMMARY_SIZE = 24;

/** One line when a readable size allows it, so a short title does not break mid-word. */
function postTitleFit(text: string, width: number): TextFit {
  const single = [52, 48, 44, 40].find((size) => lineCount(text, size, width) <= 1);
  if (single) return { size: single, lines: 1 };
  return fitText(text, width, titleSizes.post);
}

/** Prefers a single clean line for short words (e.g. katakana) down to the 68px floor. */
function displayTitleFit(text: string, width: number): TextFit {
  const single = titleSizes.display.sizes.find((size) => lineCount(text, size, width) <= 1);
  if (single) return { size: single, lines: 1 };
  return fitText(text, width, titleSizes.display);
}

function titleNode(text: string, fit: TextFit, card: Card, fonts: LoadedFonts, width: number, scheme: Scheme = 'light'): Node {
  const shadow = colorOf('substrate');
  return div(
    {
      display: 'block',
      width,
      fontFamily: fonts.family.display,
      fontSize: fit.size,
      lineHeight: 1.12,
      letterSpacing: card.locale === 'en' ? -0.025 * fit.size : 0,
      color: paint('foreground', scheme),
      lineClamp: fit.lines,
      ...(scheme === 'dark' ? { textShadow: `0 1px 2px rgba(${shadow.r},${shadow.g},${shadow.b},0.7)` } : {}),
    },
    text,
  );
}

/** The event and date under a talk's title, in the interface face (>= 22px floor). */
function talkSummaryNode(text: string, fonts: LoadedFonts, width: number): Node {
  return div(
    {
      display: 'block',
      width,
      fontFamily: fonts.family.label,
      fontSize: TALK_SUMMARY_SIZE,
      lineHeight: 1.32,
      color: paint('muted-foreground'),
    },
    text,
  );
}

function textLayer(card: Card, fonts: LoadedFonts): Node[] {
  if (card.kind === 'site') return [];
  if (card.kind === 'post') {
    return [
      div(
        {
          position: 'absolute',
          left: MARGIN_X,
          bottom: COVER_BOTTOM,
          width: COVER_TITLE_WIDTH,
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 18,
        },
        [
          signatureImage(SIGNATURE_ON_COVER, 'dark'),
          titleNode(card.title, postTitleFit(card.title, COVER_TITLE_WIDTH), card, fonts, COVER_TITLE_WIDTH, 'dark'),
        ],
      ),
    ];
  }
  if (card.kind === 'talk') {
    return [
      div(
        {
          position: 'absolute',
          left: MARGIN_X,
          top: MARGIN_Y + SIGNATURE_SMALL + 20,
          width: TALK_COPY_WIDTH,
          height: HEIGHT - (MARGIN_Y + SIGNATURE_SMALL + 20) - HAZARD_BOTTOM,
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 24,
        },
        [
          titleNode(card.title, fitText(card.title, TALK_COPY_WIDTH, titleSizes.talk), card, fonts, TALK_COPY_WIDTH),
          talkSummaryNode(card.summary, fonts, TALK_COPY_WIDTH),
        ],
      ),
    ];
  }
  return [
    div(
      {
        position: 'absolute',
        left: MARGIN_X,
        top: MARGIN_Y + SIGNATURE_SMALL + 16,
        width: COPY_WIDTH,
        height: HEIGHT - (MARGIN_Y + SIGNATURE_SMALL + 16) - HAZARD_BOTTOM,
        flexDirection: 'column',
        justifyContent: 'center',
      },
      [titleNode(card.title, displayTitleFit(card.title, COPY_WIDTH), card, fonts, COPY_WIDTH)],
    ),
  ];
}

function signatureMark(card: Card): string {
  const isSite = card.kind === 'site';
  const height = isSite ? SIGNATURE_SITE : SIGNATURE_SMALL;
  const width = (height * signatureArt.width) / signatureArt.height;
  const x = isSite ? (WIDTH - width) / 2 : MARGIN_X;
  const y = isSite ? (HEIGHT - height) / 2 : MARGIN_Y;
  const scale = height / signatureArt.height;
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="${signatureArt.ink}" ${fill('foreground')}/>
    <path d="${signatureArt.heart}" ${fill('signature-heart')}/>
  </g>`;
}

/** `post`: full-bleed cover with lower-left radial scrim. */
async function coverBackdrop(cover: Buffer): Promise<string> {
  const image = await sharp(cover).resize(WIDTH, HEIGHT, { fit: 'cover', position: 'centre' }).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
  const { r, g, b } = colorOf('substrate');
  const scrim = `rgb(${r},${g},${b})`;
  return `<defs>
    <radialGradient id="og-scrim" cx="0" cy="1" r="0.95" gradientUnits="objectBoundingBox">
      <stop offset="0" stop-color="${scrim}" stop-opacity="0.94"/>
      <stop offset="0.42" stop-color="${scrim}" stop-opacity="0.78"/>
      <stop offset="0.72" stop-color="${scrim}" stop-opacity="0.28"/>
      <stop offset="1" stop-color="${scrim}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <image href="data:image/jpeg;base64,${image.toString('base64')}" width="${WIDTH}" height="${HEIGHT}" preserveAspectRatio="xMidYMid slice"/>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#og-scrim)"/>`;
}

/** A5 Calm Brand Card (`site`): concentric architectural hairline frame around the centered signature. */
function siteSpecimen(): string {
  const outer = { x: 48, y: 48, width: WIDTH - 96, height: HEIGHT - 96, radius: 32 };
  const inset = 16;
  const inner = { x: outer.x + inset, y: outer.y + inset, width: outer.width - 2 * inset, height: outer.height - 2 * inset, radius: outer.radius - inset };
  return `<g>
    <rect x="${outer.x}" y="${outer.y}" width="${outer.width}" height="${outer.height}" rx="${outer.radius}" fill="none" ${stroke('ink-300')} stroke-width="1.2" opacity="0.72"/>
    <rect x="${inner.x}" y="${inner.y}" width="${inner.width}" height="${inner.height}" rx="${inner.radius}" fill="none" ${stroke('ink-300')} stroke-width="1" opacity="0.42"/>
  </g>`;
}

/** A4 Catalog Mosaic (`friends`): staggered constellation of 16 real cached friend favicons. */
async function friendsSpecimen(favicons: readonly Buffer[] = []): Promise<string> {
  const cols = 4;
  const rows = 4;
  const tile = 90;
  const gap = 28;
  const outerRadius = 22;
  const inset = 10;
  const innerSize = tile - 2 * inset;
  const innerRadius = outerRadius - inset;
  const gridWidth = cols * tile + (cols - 1) * gap;
  const gridHeight = rows * tile + (rows - 1) * gap;
  const originX = 1136 - gridWidth - 16;
  const originY = Math.round((HEIGHT - HAZARD_BOTTOM + MARGIN_Y - gridHeight) / 2);
  const colOffset = [14, -14, 10, -12];

  const centers: Array<{ x: number; y: number }> = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      centers.push({
        x: originX + col * (tile + gap) + tile / 2,
        y: originY + row * (tile + gap) + colOffset[col] + tile / 2,
      });
    }
  }

  // Subtle network hairlines connecting adjacent tiles.
  const links: Array<[number, number]> = [
    [0, 1], [1, 2], [2, 3],
    [0, 4], [1, 5], [2, 6], [3, 7],
    [4, 5], [5, 6], [6, 7],
    [5, 9], [6, 10],
    [8, 9], [9, 10], [10, 11],
    [8, 12], [9, 13], [10, 14], [11, 15],
    [12, 13], [13, 14], [14, 15],
  ];
  const connectors = links
    .map(([a, b]) => `<line x1="${centers[a].x}" y1="${centers[a].y}" x2="${centers[b].x}" y2="${centers[b].y}" ${stroke('ink-300')} stroke-width="1.5" opacity="0.65"/>`)
    .join('\n');

  // One delicate cornflower link node at the midpoint of the central bridge (tiles 5 -> 6).
  const nodeX = (centers[5].x + centers[6].x) / 2;
  const nodeY = (centers[5].y + centers[6].y) / 2;
  const accentNode = `<circle cx="${nodeX}" cy="${nodeY}" r="10" ${fill('canvas')}/>
  <circle cx="${nodeX}" cy="${nodeY}" r="5.5" ${fill('primary')}/>`;

  const prepared = await Promise.all(
    favicons.slice(0, cols * rows).map((buf) =>
      sharp(buf)
        .resize(innerSize * 2, innerSize * 2, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
        .png()
        .toBuffer(),
    ),
  );

  const clips: string[] = [];
  const tiles: string[] = [];
  for (let i = 0; i < cols * rows; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = originX + col * (tile + gap);
    const y = originY + row * (tile + gap) + colOffset[col];
    const ix = x + inset;
    const iy = y + inset;
    const clipId = `og-fav-clip-${i}`;
    clips.push(`<clipPath id="${clipId}"><rect x="${ix}" y="${iy}" width="${innerSize}" height="${innerSize}" rx="${innerRadius}"/></clipPath>`);
    const frame = `<rect x="${x}" y="${y}" width="${tile}" height="${tile}" rx="${outerRadius}" ${fill('card')} ${stroke('panel-edge')} stroke-width="1"/>`;
    const highlight = `<rect x="${x + 1}" y="${y + 1}" width="${tile - 2}" height="${tile - 2}" rx="${outerRadius - 1}" fill="none" ${stroke('panel-highlight')} stroke-width="1" opacity="0.85"/>`;
    const content = prepared[i]
      ? `<image href="data:image/png;base64,${prepared[i].toString('base64')}" x="${ix}" y="${iy}" width="${innerSize}" height="${innerSize}" clip-path="url(#${clipId})" preserveAspectRatio="xMidYMid meet"/>
         <rect x="${ix + 0.5}" y="${iy + 0.5}" width="${innerSize - 1}" height="${innerSize - 1}" rx="${innerRadius - 0.5}" fill="none" ${stroke('image-outline')} stroke-width="1" opacity="0.4"/>`
      : `<rect x="${ix}" y="${iy}" width="${innerSize}" height="${innerSize}" rx="${innerRadius}" ${fill('ink-100')}/>`;
    tiles.push(`<g filter="url(#og-shadow-raised)">${frame}${highlight}</g>${content}`);
  }

  return `<defs>${clips.join('\n')}</defs>
  <g>${connectors}</g>
  <g>${tiles.join('\n')}</g>
  ${accentNode}`;
}

/** A2 Macro Product Specimen (`projects`): Lyra-inspired infinite canvas window + Arion-inspired voice card. */
function projectsSpecimen(): string {
  // Back raised window (Lyra-inspired shared node canvas).
  const back = bezelFrame(
    { x: 556, y: 88, width: 512, height: 344, radius: 28 },
    8,
    { filterId: 'og-shadow-panel', innerFill: fill('background') },
  );
  const bi = back.inner;
  const toolbarY = bi.y;
  const toolbarH = 48;

  // Front overlapping raised card (Arion-inspired voice waveform specimen).
  const front = bezelFrame(
    { x: 708, y: 312, width: 428, height: 222, radius: 26 },
    8,
    { filterId: 'og-shadow-deep', innerFill: fill('card') },
  );
  const fi = front.inner;

  // Minimal harmonic waveform bars inside the front card.
  const barHeights = [22, 34, 52, 74, 48, 86, 62, 100, 72, 90, 56, 70, 42, 30, 20];
  const barW = 10;
  const barGap = 11;
  const totalWaveW = barHeights.length * barW + (barHeights.length - 1) * barGap;
  const waveStartX = fi.x + Math.round((fi.width - totalWaveW) / 2);
  const waveCenterY = fi.y + Math.round(fi.height / 2);
  const bars = barHeights
    .map((h, i) => {
      const x = waveStartX + i * (barW + barGap);
      const y = waveCenterY - h / 2;
      const tone = i === 7 ? 'primary' : i % 3 === 1 ? 'ink-700' : 'ink-300';
      return `<rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="${barW / 2}" ${fill(tone)}/>`;
    })
    .join('\n');

  const nodeClip = 'og-proj-canvas-clip';
  return `<defs>
    <clipPath id="${nodeClip}">
      <rect x="${bi.x}" y="${bi.y}" width="${bi.width}" height="${bi.height}" rx="${bi.radius}"/>
    </clipPath>
    <pattern id="og-mini-dot" width="20" height="20" patternUnits="userSpaceOnUse">
      <circle cx="10" cy="10" r="1" ${fill('canvas-dot')}/>
    </pattern>
  </defs>
  ${back.svg}
  <g clip-path="url(#${nodeClip})">
    <rect x="${bi.x}" y="${bi.y + toolbarH}" width="${bi.width}" height="${bi.height - toolbarH}" fill="url(#og-mini-dot)" opacity="0.65"/>
    <rect x="${bi.x}" y="${toolbarY}" width="${bi.width}" height="${toolbarH}" ${fill('panel-face-from')}/>
    <line x1="${bi.x}" y1="${toolbarY + toolbarH}" x2="${bi.x + bi.width}" y2="${toolbarY + toolbarH}" ${stroke('border')} stroke-width="1"/>
    <!-- Neutral Navy Ink swatch trio (traffic-less) -->
    <circle cx="${bi.x + 28}" cy="${toolbarY + 24}" r="6" ${fill('ink-800')}/>
    <circle cx="${bi.x + 48}" cy="${toolbarY + 24}" r="6" ${fill('ink-400')}/>
    <circle cx="${bi.x + 68}" cy="${toolbarY + 24}" r="6" ${fill('ink-200')}/>
    <!-- Quiet recessed command bar -->
    <rect x="${bi.x + bi.width - 156}" y="${toolbarY + 14}" width="132" height="20" rx="10" ${fill('well-face')}/>
    <!-- Node connectors -->
    <path d="M ${bi.x + 178} ${bi.y + 132} C ${bi.x + 228} ${bi.y + 132}, ${bi.x + 224} ${bi.y + 168}, ${bi.x + 278} ${bi.y + 168}" fill="none" ${stroke('ink-300')} stroke-width="2"/>
    <path d="M ${bi.x + 178} ${bi.y + 232} C ${bi.x + 230} ${bi.y + 232}, ${bi.x + 224} ${bi.y + 190}, ${bi.x + 278} ${bi.y + 190}" fill="none" ${stroke('ink-300')} stroke-width="2"/>
    <!-- Source node 1 -->
    <g filter="url(#og-shadow-raised)">
      <rect x="${bi.x + 36}" y="${bi.y + 92}" width="142" height="80" rx="14" ${fill('card')} ${stroke('border')} stroke-width="1"/>
    </g>
    <rect x="${bi.x + 54}" y="${bi.y + 114}" width="72" height="10" rx="5" ${fill('ink-700')}/>
    <rect x="${bi.x + 54}" y="${bi.y + 134}" width="104" height="7" rx="3.5" ${fill('ink-200')}/>
    <rect x="${bi.x + 54}" y="${bi.y + 149}" width="84" height="7" rx="3.5" ${fill('ink-200')}/>
    <!-- Source node 2 -->
    <g filter="url(#og-shadow-raised)">
      <rect x="${bi.x + 36}" y="${bi.y + 192}" width="142" height="80" rx="14" ${fill('card')} ${stroke('border')} stroke-width="1"/>
    </g>
    <rect x="${bi.x + 54}" y="${bi.y + 214}" width="84" height="10" rx="5" ${fill('ink-700')}/>
    <rect x="${bi.x + 54}" y="${bi.y + 234}" width="100" height="7" rx="3.5" ${fill('ink-200')}/>
    <rect x="${bi.x + 54}" y="${bi.y + 249}" width="64" height="7" rx="3.5" ${fill('ink-200')}/>
    <!-- Output node -->
    <g filter="url(#og-shadow-raised)">
      <rect x="${bi.x + 278}" y="${bi.y + 124}" width="182" height="106" rx="16" ${fill('card')} ${stroke('border')} stroke-width="1"/>
    </g>
    <rect x="${bi.x + 298}" y="${bi.y + 148}" width="92" height="11" rx="5.5" ${fill('ink-800')}/>
    <rect x="${bi.x + 298}" y="${bi.y + 170}" width="140" height="8" rx="4" ${fill('ink-200')}/>
    <rect x="${bi.x + 298}" y="${bi.y + 188}" width="118" height="8" rx="4" ${fill('ink-200')}/>
    <rect x="${bi.x + 298}" y="${bi.y + 206}" width="72" height="8" rx="4" ${fill('ink-200')}/>
  </g>
  <rect x="${bi.x + 0.5}" y="${bi.y + 0.5}" width="${bi.width - 1}" height="${bi.height - 1}" rx="${bi.radius - 0.5}" fill="none" ${stroke('image-outline')} stroke-width="1" opacity="0.5"/>
  ${front.svg}
  <rect x="${fi.x + 0.5}" y="${fi.y + 0.5}" width="${fi.width - 1}" height="${fi.height - 1}" rx="${fi.radius - 0.5}" fill="none" ${stroke('border')} stroke-width="1"/>
  ${bars}`;
}

/** A1/A3 Editorial Profile Specimen (`about`): raised concentric bezel framing Pale Blue Dot + meridian geometry. */
async function aboutSpecimen(paleBlueDot?: Buffer): Promise<string> {
  const frame = bezelFrame(
    { x: 604, y: 80, width: 472, height: 462, radius: 36 },
    12,
    { filterId: 'og-shadow-deep' },
  );
  const inn = frame.inner;
  const cx = inn.x + inn.width / 2;
  const cy = inn.y + inn.height / 2;

  // Crop the real photograph centered slightly around Earth so the pale blue dot sits cleanly inside the frame.
  let photoMarkup = `<rect x="${inn.x}" y="${inn.y}" width="${inn.width}" height="${inn.height}" ${fill('substrate-surface')}/>`;
  let earthScreenX = cx + 32;
  let earthScreenY = cy - 12;
  if (paleBlueDot) {
    const meta = await sharp(paleBlueDot).metadata();
    const srcW = meta.width ?? 2000;
    const srcH = meta.height ?? 1979;
    const cropSize = Math.round(Math.min(srcW, srcH) * 0.72);
    const desiredX = Math.round(srcW * PALE_BLUE_DOT_EARTH.x - cropSize * 0.56);
    const desiredY = Math.round(srcH * PALE_BLUE_DOT_EARTH.y - cropSize * 0.48);
    const left = Math.max(0, Math.min(srcW - cropSize, desiredX));
    const top = Math.max(0, Math.min(srcH - cropSize, desiredY));
    const cropped = await sharp(paleBlueDot)
      .extract({ left, top, width: cropSize, height: cropSize })
      .resize(inn.width * 2, inn.height * 2, { fit: 'cover', position: 'centre' })
      .jpeg({ quality: 92, mozjpeg: true })
      .toBuffer();
    earthScreenX = inn.x + ((srcW * PALE_BLUE_DOT_EARTH.x - left) / cropSize) * inn.width;
    earthScreenY = inn.y + ((srcH * PALE_BLUE_DOT_EARTH.y - top) / cropSize) * inn.height;
    photoMarkup = `<image href="data:image/jpeg;base64,${cropped.toString('base64')}" x="${inn.x}" y="${inn.y}" width="${inn.width}" height="${inn.height}" preserveAspectRatio="xMidYMid slice"/>`;
  }

  return `<defs>
    <clipPath id="og-about-clip">
      <rect x="${inn.x}" y="${inn.y}" width="${inn.width}" height="${inn.height}" rx="${inn.radius}"/>
    </clipPath>
  </defs>
  <!-- Subtle architectural orbital / meridian rings behind the bezel -->
  <g fill="none" ${stroke('ink-300')} stroke-width="1.2" opacity="0.6">
    <circle cx="${cx}" cy="${cy}" r="268"/>
    <ellipse cx="${cx}" cy="${cy}" rx="316" ry="188" transform="rotate(-18 ${cx} ${cy})" stroke-dasharray="4 6"/>
  </g>
  ${frame.svg}
  <g clip-path="url(#og-about-clip)">
    ${photoMarkup}
    <!-- Quiet precision reticle centered on Earth -->
    <circle cx="${earthScreenX}" cy="${earthScreenY}" r="26" fill="none" ${stroke('ink-50')} stroke-width="1.2" opacity="0.34"/>
    <circle cx="${earthScreenX}" cy="${earthScreenY}" r="76" fill="none" ${stroke('ink-50')} stroke-width="1" opacity="0.16"/>
    <line x1="${earthScreenX - 42}" y1="${earthScreenY}" x2="${earthScreenX - 18}" y2="${earthScreenY}" ${stroke('ink-50')} stroke-width="1" opacity="0.28"/>
    <line x1="${earthScreenX + 18}" y1="${earthScreenY}" x2="${earthScreenX + 42}" y2="${earthScreenY}" ${stroke('ink-50')} stroke-width="1" opacity="0.28"/>
  </g>
  <rect x="${inn.x + 0.5}" y="${inn.y + 0.5}" width="${inn.width - 1}" height="${inn.height - 1}" rx="${inn.radius - 0.5}" fill="none" ${stroke('image-outline')} stroke-width="1"/>
  <!-- Single cornflower focal dot on the outer orbital meridian (cleanly outside the bezel) -->
  <circle cx="${cx - 268 * Math.cos(0.18)}" cy="${cy - 268 * Math.sin(0.18)}" r="10" ${fill('canvas')}/>
  <circle cx="${cx - 268 * Math.cos(0.18)}" cy="${cy - 268 * Math.sin(0.18)}" r="5.5" ${fill('primary')}/>`;
}

/** A5 Editorial Essay Stack (`writing`): 3 softly fanned raised paper sheets with abstract editorial lines. */
function writingSpecimen(): string {
  const sheetW = 356;
  const sheetH = 442;
  const x = 678;
  const y = 92;
  const pivotX = x + sheetW / 2;
  const pivotY = y + sheetH - 40;

  const line = (lx: number, ly: number, lw: number, lh = 9, tone = 'ink-200') =>
    `<rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="${lh / 2}" ${fill(tone)}/>`;

  const bodyLines = [
    line(x + 42, y + 148, 272),
    line(x + 42, y + 170, 256),
    line(x + 42, y + 192, 266),
    line(x + 42, y + 214, 198),
    line(x + 42, y + 258, 270),
    line(x + 42, y + 280, 248),
    line(x + 42, y + 302, 262),
    line(x + 42, y + 324, 168),
    line(x + 42, y + 368, 254),
    line(x + 42, y + 390, 212),
  ].join('\n');

  return `<g>
    <!-- Back sheet -->
    <g transform="rotate(-11 ${pivotX} ${pivotY})" filter="url(#og-shadow-raised)">
      <rect x="${x - 24}" y="${y + 4}" width="${sheetW}" height="${sheetH}" rx="22" ${fill('ink-100')} ${stroke('border')} stroke-width="1"/>
    </g>
    <!-- Middle sheet -->
    <g transform="rotate(-4.5 ${pivotX} ${pivotY})" filter="url(#og-shadow-panel)">
      <rect x="${x - 8}" y="${y + 2}" width="${sheetW}" height="${sheetH}" rx="22" ${fill('panel-face-from')} ${stroke('panel-edge')} stroke-width="1"/>
      <rect x="${x + 36}" y="${y + 52}" width="176" height="14" rx="7" ${fill('ink-300')}/>
      <rect x="${x + 36}" y="${y + 84}" width="248" height="8" rx="4" ${fill('ink-200')}/>
    </g>
    <!-- Hero front essay sheet -->
    <g transform="rotate(2.5 ${pivotX} ${pivotY})">
      <g filter="url(#og-shadow-deep)">
        <rect x="${x}" y="${y}" width="${sheetW}" height="${sheetH}" rx="22" ${fill('card')} ${stroke('panel-edge')} stroke-width="1"/>
      </g>
      <!-- Single cornflower bookmark bar -->
      <rect x="${x + 42}" y="${y}" width="52" height="8" rx="4" ${fill('primary')}/>
      <!-- Headline abstraction -->
      <rect x="${x + 42}" y="${y + 58}" width="224" height="18" rx="9" ${fill('ink-800')}/>
      <rect x="${x + 42}" y="${y + 88}" width="154" height="18" rx="9" ${fill('ink-800')}/>
      <line x1="${x + 42}" y1="${y + 126}" x2="${x + sheetW - 42}" y2="${y + 126}" ${stroke('border')} stroke-width="1.5"/>
      ${bodyLines}
    </g>
  </g>`;
}

/** A3 Rhythm Timeline Specimen (`archive`): real post-date cadence matrix inside a raised bezel. */
function archiveSpecimen(dates: readonly Date[] = []): string {
  const frame = bezelFrame(
    { x: 556, y: 122, width: 580, height: 378, radius: 32 },
    12,
    { filterId: 'og-shadow-panel', innerFill: fill('card') },
  );
  const inn = frame.inner;

  const cols = 12;
  const rows = 4;
  const counts = new Map<string, number>();
  let latestYear = 2026;
  let latestKey = '';

  for (const date of dates) {
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();
    if (year > latestYear || dates.length === 1) latestYear = year;
    const key = `${year}-${month}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (key > latestKey) latestKey = key;
  }

  const startYear = latestYear - (rows - 1);
  // Find the most recent active cell inside the visible 4-year window for the single cornflower highlight.
  let highlightKey = '';
  for (let r = rows - 1; r >= 0 && !highlightKey; r--) {
    const year = startYear + r;
    for (let c = cols - 1; c >= 0; c--) {
      const k = `${year}-${c}`;
      if ((counts.get(k) ?? 0) > 0) {
        highlightKey = k;
        break;
      }
    }
  }

  const cellW = 34;
  const cellH = 44;
  const gapX = 10;
  const gapY = 14;
  const gridW = cols * cellW + (cols - 1) * gapX;
  const gridH = rows * cellH + (rows - 1) * gapY;
  const gridX = inn.x + Math.round((inn.width - gridW) / 2);
  const gridY = inn.y + Math.round((inn.height - gridH) / 2) + 14;

  // Quiet hairline axis ticks above the matrix.
  const axisY = gridY - 30;
  const ticks = Array.from({ length: cols }, (_, c) => {
    const tx = gridX + c * (cellW + gapX) + cellW / 2;
    const tickH = c % 3 === 0 ? 10 : 5;
    return `<line x1="${tx}" y1="${axisY - tickH}" x2="${tx}" y2="${axisY}" ${stroke(c % 3 === 0 ? 'ink-400' : 'ink-200')} stroke-width="1.5" stroke-linecap="round"/>`;
  }).join('\n');

  const cells: string[] = [];
  for (let r = 0; r < rows; r++) {
    const year = startYear + r;
    for (let c = 0; c < cols; c++) {
      const key = `${year}-${c}`;
      const count = counts.get(key) ?? 0;
      const x = gridX + c * (cellW + gapX);
      const y = gridY + r * (cellH + gapY);
      let tone = 'ink-100';
      if (key === highlightKey) tone = 'primary';
      else if (count >= 4) tone = 'ink-800';
      else if (count === 3) tone = 'ink-600';
      else if (count === 2) tone = 'ink-400';
      else if (count === 1) tone = 'ink-200';
      cells.push(`<rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" rx="9" ${fill(tone)}/>`);
    }
  }

  return `${frame.svg}
  <rect x="${inn.x + 0.5}" y="${inn.y + 0.5}" width="${inn.width - 1}" height="${inn.height - 1}" rx="${inn.radius - 0.5}" fill="none" ${stroke('border')} stroke-width="1"/>
  <line x1="${gridX}" y1="${axisY}" x2="${gridX + gridW}" y2="${axisY}" ${stroke('border')} stroke-width="1"/>
  ${ticks}
  ${cells.join('\n')}`;
}

/** A2 Topic Cover Specimen (`topics/<topic>`): latest post cover (true 16:9) in a raised bezel layered over an offset collection card. */
async function topicSpecimen(cover?: Buffer): Promise<string> {
  const bezelBox = { x: 564, y: 168, width: 532, height: 308, radius: 28 };
  const frame = bezelFrame(bezelBox, 10, { filterId: 'og-shadow-deep' });
  const inn = frame.inner; // 512 x 288 exact 16:9

  // Offset secondary cards peeking up-right so it reads as a curated topic collection.
  const backTwo = `<rect x="${bezelBox.x + 36}" y="${bezelBox.y - 34}" width="${bezelBox.width}" height="${bezelBox.height}" rx="${bezelBox.radius}" ${fill('ink-200')} opacity="0.6"/>`;
  const backOne = `<g filter="url(#og-shadow-raised)">
    <rect x="${bezelBox.x + 18}" y="${bezelBox.y - 17}" width="${bezelBox.width}" height="${bezelBox.height}" rx="${bezelBox.radius}" fill="url(#og-panel-face)" ${stroke('panel-edge')} stroke-width="1"/>
  </g>`;

  let photoMarkup = `<rect x="${inn.x}" y="${inn.y}" width="${inn.width}" height="${inn.height}" ${fill('ink-100')}/>
    <rect x="${inn.x + 36}" y="${inn.y + 44}" width="212" height="18" rx="9" ${fill('ink-300')}/>
    <rect x="${inn.x + 36}" y="${inn.y + 78}" width="320" height="10" rx="5" ${fill('ink-200')}/>`;
  if (cover) {
    const cropped = await sharp(cover)
      .resize(inn.width * 2, inn.height * 2, { fit: 'cover', position: 'centre' })
      .jpeg({ quality: 90, mozjpeg: true })
      .toBuffer();
    photoMarkup = `<image href="data:image/jpeg;base64,${cropped.toString('base64')}" x="${inn.x}" y="${inn.y}" width="${inn.width}" height="${inn.height}" preserveAspectRatio="xMidYMid slice"/>`;
  }

  return `<defs>
    <clipPath id="og-topic-clip">
      <rect x="${inn.x}" y="${inn.y}" width="${inn.width}" height="${inn.height}" rx="${inn.radius}"/>
    </clipPath>
  </defs>
  ${backTwo}
  ${backOne}
  <!-- Single cornflower bookmark bar peeking from the top-right edge -->
  <rect x="${bezelBox.x + bezelBox.width - 78}" y="${bezelBox.y - 22}" width="46" height="8" rx="4" ${fill('primary')}/>
  ${frame.svg}
  <g clip-path="url(#og-topic-clip)">${photoMarkup}</g>
  <rect x="${inn.x + 0.5}" y="${inn.y + 0.5}" width="${inn.width - 1}" height="${inn.height - 1}" rx="${inn.radius - 0.5}" fill="none" ${stroke('image-outline')} stroke-width="1"/>`;
}

/** A2 Stage Deck Specimen (`talks/<slug>`): dark `--substrate` 16:9 slide-deck card stack. */
function talkSpecimen(): string {
  const slideW = 496;
  const slideH = Math.round((slideW * 9) / 16); // 279px exact 16:9
  const x = 602;
  const y = 178;

  const colW = 132;
  const colGap = 16;
  const colsStart = x + 34;
  const colY = y + 148;
  const cols = [0, 1, 2]
    .map((i) => {
      const cx = colsStart + i * (colW + colGap);
      return `<rect x="${cx}" y="${colY}" width="${colW}" height="96" rx="12" ${fill('substrate-surface')} ${stroke('substrate-line')} stroke-width="1"/>
      <rect x="${cx + 16}" y="${colY + 20}" width="${i === 1 ? 66 : 52}" height="9" rx="4.5" ${fill(i === 0 ? 'substrate-ink' : 'substrate-muted')} opacity="${i === 0 ? 0.9 : 0.65}"/>
      <rect x="${cx + 16}" y="${colY + 42}" width="92" height="7" rx="3.5" ${fill('substrate-line')}/>
      <rect x="${cx + 16}" y="${colY + 58}" width="74" height="7" rx="3.5" ${fill('substrate-line')}/>`;
    })
    .join('\n');

  return `<g>
    <!-- Back slides showing deck depth -->
    <rect x="${x + 36}" y="${y - 44}" width="${slideW}" height="${slideH}" rx="20" ${fill('substrate-raised')} ${stroke('substrate-edge')} stroke-width="1" opacity="0.82"/>
    <rect x="${x + 18}" y="${y - 22}" width="${slideW}" height="${slideH}" rx="20" ${fill('substrate-surface')} ${stroke('substrate-edge')} stroke-width="1" opacity="0.94"/>
    <!-- Hero dark 16:9 stage slide -->
    <g filter="url(#og-shadow-deep)">
      <rect x="${x}" y="${y}" width="${slideW}" height="${slideH}" rx="20" ${fill('substrate')} ${stroke('substrate-edge')} stroke-width="1"/>
    </g>
    <!-- Single cornflower focal accent bar (dark-surface corn-400) -->
    <rect x="${x + 34}" y="${y + 36}" width="44" height="6" rx="3" ${fill('primary', 'dark')}/>
    <!-- Minimalist slide typography hierarchy -->
    <rect x="${x + 34}" y="${y + 62}" width="296" height="18" rx="9" ${fill('substrate-hi')}/>
    <rect x="${x + 34}" y="${y + 94}" width="212" height="11" rx="5.5" ${fill('substrate-muted')} opacity="0.72"/>
    <rect x="${x + 34}" y="${y + 114}" width="164" height="11" rx="5.5" ${fill('substrate-muted')} opacity="0.45"/>
    ${cols}
  </g>`;
}

async function decor(card: Card): Promise<string> {
  if (card.kind === 'post') return coverBackdrop(card.cover);

  const isPaper = card.kind === 'writing';
  const base = [surfaceDefs(), isPaper ? paperBackdrop(WIDTH, HEIGHT) : canvasBackdrop(WIDTH, HEIGHT)];

  switch (card.kind) {
    case 'site':
      base.push(siteSpecimen());
      break;
    case 'writing':
      base.push(writingSpecimen());
      break;
    case 'archive':
      base.push(archiveSpecimen(card.dates));
      break;
    case 'topic':
      base.push(await topicSpecimen(card.cover));
      break;
    case 'talk':
      base.push(talkSpecimen());
      break;
    case 'page':
      if (card.pageId === 'friends') base.push(await friendsSpecimen(card.favicons));
      else if (card.pageId === 'projects') base.push(projectsSpecimen());
      else if (card.pageId === 'about') base.push(await aboutSpecimen(card.paleBlueDot));
      else base.push(writingSpecimen());
      break;
  }

  base.push(signatureMark(card));
  base.push(insetOutline(WIDTH, HEIGHT));
  return base.join('\n');
}

function cardText(card: Card): Parameters<typeof loadFonts>[0] {
  switch (card.kind) {
    case 'site':
      return {};
    case 'talk':
      return { display: card.title, label: card.summary };
    case 'page':
    case 'writing':
    case 'archive':
    case 'topic':
    case 'post':
      return { display: card.title };
  }
}

export async function renderOgImage(card: Card): Promise<Buffer> {
  const fonts = await loadFonts(cardText(card), card.locale);
  const text = await satori(div({ position: 'relative', width: WIDTH, height: HEIGHT }, textLayer(card, fonts)), {
    width: WIDTH,
    height: HEIGHT,
    fonts: fonts.fonts,
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
    ${await decor(card)}
    ${text}
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}
