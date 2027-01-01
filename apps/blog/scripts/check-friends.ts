/**
 * Zero-dependency validator and HTTP reachability checker for `content/friends/*.yaml`.
 *
 * Uses only Node.js built-ins and erasable TypeScript syntax (Node 22 type stripping)
 * so scheduled GitHub Actions runs finish quickly without `pnpm install`.
 *
 * Usage:
 *   node apps/blog/scripts/check-friends.ts --validate
 *   node apps/blog/scripts/check-friends.ts --check [--auto-hide] [--dry-run]
 *   node apps/blog/scripts/check-friends.ts --pr [file-or-slug...]
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const FRIEND_GROUPS = ['friends', 'recommended'] as const;
export const SOCIAL_PLATFORMS = [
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

export type FriendGroup = (typeof FRIEND_GROUPS)[number];
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MAX_TAGS = 4;
const MAX_TAG_LENGTH = 24;
const DEFAULT_CONCURRENCY = 6;
const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_RETRY_DELAY_MS = 500;
const USER_AGENT =
  'Mozilla/5.0 (compatible; stv-friends-checker/1.0; +https://stv.pm/skills/add-friend-link/SKILL.md)';

const LOCALES = ['zh', 'en', 'ja'] as const;

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_FRIENDS_DIR = resolve(SCRIPT_DIR, '../../../content/friends');

export type YamlValue = string | number | boolean | null | YamlValue[] | { [key: string]: YamlValue };
export type YamlObject = Record<string, YamlValue>;

export interface FriendFileRecord {
  slug: string;
  filePath: string;
  raw: string;
  data: YamlObject;
}

export interface ValidationIssue {
  slug: string;
  filePath: string;
  message: string;
}

export interface ReachabilityResult {
  url: string;
  reachable: boolean;
  status?: number;
  note?: 'bot-protected';
  reason?: string;
}

export interface CheckUrlOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  retryDelayMs?: number;
}

export interface HiddenUpdate {
  hidden: boolean;
  hiddenReason?: string;
  lastChecked: string;
}

function stripInlineComment(line: string): string {
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quote === '"') {
      if (ch === '\\') {
        i += 1;
      } else if (ch === '"') {
        quote = null;
      }
      continue;
    }
    if (quote === "'") {
      if (ch === "'" && line[i + 1] === "'") {
        i += 1;
      } else if (ch === "'") {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i).trimEnd();
    }
  }
  return line.trimEnd();
}

function unescapeDoubleQuoted(content: string): string {
  return content.replace(/\\(u[0-9a-fA-F]{4}|["\\/bfnrt])/g, (_, seq: string) => {
    switch (seq) {
      case '"':
        return '"';
      case '\\':
        return '\\';
      case '/':
        return '/';
      case 'b':
        return '\b';
      case 'f':
        return '\f';
      case 'n':
        return '\n';
      case 'r':
        return '\r';
      case 't':
        return '\t';
      default:
        return String.fromCharCode(Number.parseInt(seq.slice(1), 16));
    }
  });
}

function splitFlowItems(inner: string): string[] {
  const items: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (quote === '"') {
      current += ch;
      if (ch === '\\' && i + 1 < inner.length) {
        current += inner[i + 1];
        i += 1;
      } else if (ch === '"') {
        quote = null;
      }
      continue;
    }
    if (quote === "'") {
      current += ch;
      if (ch === "'" && inner[i + 1] === "'") {
        current += inner[i + 1];
        i += 1;
      } else if (ch === "'") {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === ',') {
      const trimmed = current.trim();
      if (trimmed) items.push(trimmed);
      current = '';
    } else {
      current += ch;
    }
  }
  const trailing = current.trim();
  if (trailing) items.push(trailing);
  return items;
}

function parseScalar(rawValue: string): YamlValue {
  const value = rawValue.trim();
  if (value === '' || value === 'null' || value === '~') return null;
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (value === '{}') return {};
  if (value === '[]') return [];

  if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
    return unescapeDoubleQuoted(value.slice(1, -1));
  }
  if (value.startsWith("'") && value.endsWith("'") && value.length >= 2) {
    return value.slice(1, -1).replace(/''/g, "'");
  }
  if (value.startsWith('[') && value.endsWith(']')) {
    const inner = value.slice(1, -1).trim();
    if (!inner) return [];
    return splitFlowItems(inner).map((item) => parseScalar(item));
  }
  if (/^-?\d+$/.test(value)) {
    return Number.parseInt(value, 10);
  }
  if (/^-?\d+\.\d+$/.test(value)) {
    return Number.parseFloat(value);
  }
  return value;
}

function parseKeyValue(line: string): { key: string; value: string } {
  const colonIdx = line.indexOf(':');
  if (colonIdx === -1) {
    throw new Error(`Invalid YAML mapping line: "${line}"`);
  }
  const rawKey = line.slice(0, colonIdx).trim();
  const key =
    (rawKey.startsWith('"') && rawKey.endsWith('"')) ||
    (rawKey.startsWith("'") && rawKey.endsWith("'"))
      ? String(parseScalar(rawKey))
      : rawKey;
  if (!key) {
    throw new Error(`Empty YAML key on line: "${line}"`);
  }
  const afterColon = line.slice(colonIdx + 1);
  if (afterColon.length > 0 && !/^\s/.test(afterColon)) {
    throw new Error(`Expected space after ":" on line: "${line}"`);
  }
  return { key, value: afterColon.trim() };
}

function lineIndent(line: string): number {
  let count = 0;
  while (count < line.length && line[count] === ' ') count += 1;
  return count;
}

function parseBlockScalar(lines: string[], startIndex: number, parentIndent: number, style: string): { value: string; nextIndex: number } {
  const collected: string[] = [];
  let blockIndent: number | null = null;
  let i = startIndex;

  while (i < lines.length) {
    const raw = lines[i];
    if (raw.trim() === '') {
      collected.push('');
      i += 1;
      continue;
    }
    const indent = lineIndent(raw);
    if (indent <= parentIndent) break;
    if (blockIndent === null) blockIndent = indent;
    collected.push(raw.slice(Math.min(blockIndent, indent)));
    i += 1;
  }

  while (collected.length > 0 && collected[collected.length - 1] === '') {
    collected.pop();
  }

  const folded = style.startsWith('>');
  if (!folded) {
    return { value: collected.join('\n'), nextIndex: i };
  }

  const paragraphs: string[] = [];
  let current: string[] = [];
  for (const part of collected) {
    if (part === '') {
      paragraphs.push(current.join(' '));
      current = [];
    } else {
      current.push(part.trim());
    }
  }
  if (current.length > 0) paragraphs.push(current.join(' '));
  return { value: paragraphs.join('\n'), nextIndex: i };
}

/**
 * Parses the YAML subset used by `content/friends/*.yaml`:
 * scalar fields, quoted strings, block scalars, flow/block arrays, and nested maps.
 */
export function parseFriendYaml(raw: string): YamlObject {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const result: YamlObject = {};
  let i = 0;

  const nextSignificant = (from: number): number => {
    let idx = from;
    while (idx < lines.length) {
      const stripped = stripInlineComment(lines[idx]);
      if (stripped.trim() !== '') return idx;
      idx += 1;
    }
    return lines.length;
  };

  while (i < lines.length) {
    const cleaned = stripInlineComment(lines[i]);
    if (cleaned.trim() === '' || cleaned.trim() === '---') {
      i += 1;
      continue;
    }
    const indent = lineIndent(cleaned);
    if (indent !== 0) {
      throw new Error(`Unexpected indentation at line ${i + 1}: "${lines[i]}"`);
    }

    const { key, value } = parseKeyValue(cleaned.trim());
    if (value === '|' || value === '|-' || value === '>' || value === '>-') {
      const parsed = parseBlockScalar(lines, i + 1, 0, value);
      result[key] = parsed.value;
      i = parsed.nextIndex;
      continue;
    }

    if (value !== '') {
      result[key] = parseScalar(value);
      i += 1;
      continue;
    }

    const childIdx = nextSignificant(i + 1);
    if (childIdx >= lines.length || lineIndent(stripInlineComment(lines[childIdx])) === 0) {
      result[key] = null;
      i += 1;
      continue;
    }

    const childIndent = lineIndent(stripInlineComment(lines[childIdx]));
    const firstChild = stripInlineComment(lines[childIdx]).trim();

    if (firstChild.startsWith('-')) {
      const items: YamlValue[] = [];
      let j = childIdx;
      while (j < lines.length) {
        const lineClean = stripInlineComment(lines[j]);
        if (lineClean.trim() === '') {
          j += 1;
          continue;
        }
        const currIndent = lineIndent(lineClean);
        if (currIndent === 0) break;
        if (currIndent !== childIndent) {
          throw new Error(`Inconsistent list indentation at line ${j + 1}: "${lines[j]}"`);
        }
        const trimmed = lineClean.trim();
        if (!trimmed.startsWith('- ') && trimmed !== '-') {
          throw new Error(`Expected list item at line ${j + 1}: "${lines[j]}"`);
        }
        items.push(parseScalar(trimmed.slice(1).trim()));
        j += 1;
      }
      result[key] = items;
      i = j;
      continue;
    }

    const nested: YamlObject = {};
    let j = childIdx;
    while (j < lines.length) {
      const lineClean = stripInlineComment(lines[j]);
      if (lineClean.trim() === '') {
        j += 1;
        continue;
      }
      const currIndent = lineIndent(lineClean);
      if (currIndent === 0) break;
      if (currIndent !== childIndent) {
        throw new Error(`Inconsistent map indentation at line ${j + 1}: "${lines[j]}"`);
      }
      const childEntry = parseKeyValue(lineClean.trim());
      if (
        childEntry.value === '|' ||
        childEntry.value === '|-' ||
        childEntry.value === '>' ||
        childEntry.value === '>-'
      ) {
        const parsed = parseBlockScalar(lines, j + 1, currIndent, childEntry.value);
        nested[childEntry.key] = parsed.value;
        j = parsed.nextIndex;
        continue;
      }
      nested[childEntry.key] = parseScalar(childEntry.value);
      j += 1;
    }
    result[key] = nested;
    i = j;
  }

  return result;
}

/**
 * Updates `hidden`, `hiddenReason`, and `lastChecked` in place while preserving
 * all other fields, comments, and formatting verbatim.
 */
export function updateFriendYaml(raw: string, update: HiddenUpdate): string {
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();

  const out: string[] = [];
  let sawHidden = false;
  let sawReason = false;
  let sawChecked = false;

  for (const line of lines) {
    if (/^hidden\s*:/.test(line)) {
      out.push(`hidden: ${update.hidden ? 'true' : 'false'}`);
      sawHidden = true;
      continue;
    }
    if (/^hiddenReason\s*:/.test(line)) {
      if (update.hidden && update.hiddenReason) {
        out.push(`hiddenReason: ${JSON.stringify(update.hiddenReason)}`);
        sawReason = true;
      }
      continue;
    }
    if (/^lastChecked\s*:/.test(line)) {
      out.push(`lastChecked: ${JSON.stringify(update.lastChecked)}`);
      sawChecked = true;
      continue;
    }
    out.push(line);
  }

  if (!sawHidden) out.push(`hidden: ${update.hidden ? 'true' : 'false'}`);
  if (update.hidden && update.hiddenReason && !sawReason) {
    out.push(`hiddenReason: ${JSON.stringify(update.hiddenReason)}`);
  }
  if (!sawChecked) {
    out.push(`lastChecked: ${JSON.stringify(update.lastChecked)}`);
  }

  return `${out.join(eol)}${eol}`;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Canonical key for duplicate URL detection. */
export function normalizeFriendUrlKey(raw: string): string {
  const parsed = new URL(raw);
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  const port =
    (parsed.protocol === 'http:' && parsed.port === '80') ||
    (parsed.protocol === 'https:' && parsed.port === '443') ||
    !parsed.port
      ? ''
      : `:${parsed.port}`;
  const path = parsed.pathname.replace(/\/+$/, '');
  return `${host}${port}${path}${parsed.search}`;
}

/**
 * Mirrors `normalizeSocialUrl` in `apps/blog/src/entities/friend/model/friend.ts`
 * so this script stays zero-dependency when run without `pnpm install`.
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
    return isValidHttpUrl(value) ? new URL(value).href : '';
  }

  if (SCHEME_PATTERN.test(value) || /\s/.test(value)) return '';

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
      const candidate = `https://${instance}/@${user}`;
      return isValidHttpUrl(candidate) ? new URL(candidate).href : '';
    }
    case 'bilibili':
      return /^\d+$/.test(handle) ? `https://space.bilibili.com/${handle}` : '';
    case 'youtube':
      if (handle.includes('/')) return '';
      if (/^UC[\w-]{18,}$/.test(handle)) return `https://www.youtube.com/channel/${handle}`;
      return `https://www.youtube.com/@${handle}`;
  }
}

function isValidIsoDate(value: string): boolean {
  const match = value.match(ISO_DATE_PATTERN);
  if (!match) return false;
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Validates all parsed friend records, including cross-file URL uniqueness. */
export function validateFriendRecords(records: readonly FriendFileRecord[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const seenUrls = new Map<string, string>();
  const validGroups = new Set<string>(FRIEND_GROUPS);
  const validPlatforms = new Set<string>(SOCIAL_PLATFORMS);

  const push = (record: FriendFileRecord, message: string) => {
    issues.push({ slug: record.slug, filePath: record.filePath, message });
  };

  for (const record of records) {
    const { slug, data } = record;

    if (!SLUG_PATTERN.test(slug)) {
      push(record, `Invalid slug "${slug}": must match ${SLUG_PATTERN}`);
    }

    if (typeof data.name !== 'string' || data.name.trim() === '') {
      push(record, 'Missing or empty "name"');
    }

    if (typeof data.url !== 'string' || !isValidHttpUrl(data.url)) {
      push(record, `Invalid "url": must be an http or https URL`);
    } else {
      const key = normalizeFriendUrlKey(data.url);
      const existing = seenUrls.get(key);
      if (existing) {
        push(record, `Duplicate URL "${data.url}" (matches "${existing}")`);
      } else {
        seenUrls.set(key, slug);
      }
    }

    if (data.group !== undefined && (typeof data.group !== 'string' || !validGroups.has(data.group))) {
      push(record, `Invalid "group": expected one of ${FRIEND_GROUPS.join(', ')}`);
    }

    if (data.description !== undefined && data.description !== null) {
      if (typeof data.description === 'string') {
        if (data.description.trim() === '') {
          push(record, '"description" must not be empty');
        }
      } else if (typeof data.description === 'object' && !Array.isArray(data.description)) {
        for (const locale of LOCALES) {
          const val = data.description[locale];
          if (typeof val !== 'string' || val.trim() === '') {
            push(record, `Localized "description.${locale}" must be a non-empty string`);
          }
        }
        for (const key of Object.keys(data.description)) {
          if (!(LOCALES as readonly string[]).includes(key)) {
            push(record, `Unknown locale key "description.${key}"`);
          }
        }
      } else {
        push(record, '"description" must be a string or an object with zh/en/ja keys');
      }
    }

    if (data.avatar !== undefined && data.avatar !== null) {
      if (typeof data.avatar !== 'string' || !isValidHttpUrl(data.avatar)) {
        push(record, 'Invalid "avatar": must be an http or https URL');
      }
    }

    if (data.feed !== undefined && data.feed !== null) {
      if (typeof data.feed !== 'string' || !isValidHttpUrl(data.feed)) {
        push(record, 'Invalid "feed": must be an http or https URL');
      }
    }

    if (data.tags !== undefined && data.tags !== null) {
      if (!Array.isArray(data.tags)) {
        push(record, '"tags" must be an array');
      } else {
        if (data.tags.length > MAX_TAGS) {
          push(record, `"tags" must contain at most ${MAX_TAGS} items`);
        }
        for (const tag of data.tags) {
          if (typeof tag !== 'string' || tag.trim() === '' || tag.trim().length > MAX_TAG_LENGTH) {
            push(record, `Each tag must be a non-empty string (max ${MAX_TAG_LENGTH} chars)`);
          }
        }
      }
    }

    if (data.socials !== undefined && data.socials !== null) {
      if (typeof data.socials !== 'object' || Array.isArray(data.socials)) {
        push(record, '"socials" must be a mapping of platform to URL/handle');
      } else {
        for (const [platform, rawVal] of Object.entries(data.socials)) {
          if (!validPlatforms.has(platform)) {
            push(record, `Unknown social platform "socials.${platform}"`);
            continue;
          }
          if (typeof rawVal !== 'string' || normalizeSocialUrl(platform as SocialPlatform, rawVal) === '') {
            push(record, `Invalid social value for "socials.${platform}"`);
          }
        }
      }
    }

    if (data.hidden !== undefined && typeof data.hidden !== 'boolean') {
      push(record, '"hidden" must be a boolean');
    }

    if (data.hiddenReason !== undefined && data.hiddenReason !== null) {
      if (typeof data.hiddenReason !== 'string' || data.hiddenReason.trim() === '') {
        push(record, '"hiddenReason" must be a non-empty string');
      }
    }

    if (data.lastChecked !== undefined && data.lastChecked !== null) {
      if (typeof data.lastChecked !== 'string' || !isValidIsoDate(data.lastChecked)) {
        push(record, '"lastChecked" must be a valid ISO date (YYYY-MM-DD)');
      }
    }

    if (data.order !== undefined && data.order !== null) {
      if (typeof data.order !== 'number' || !Number.isInteger(data.order)) {
        push(record, '"order" must be an integer');
      }
    }
  }

  return issues;
}

export function loadFriendRecords(dir: string): { records: FriendFileRecord[]; issues: ValidationIssue[] } {
  const records: FriendFileRecord[] = [];
  const issues: ValidationIssue[] = [];

  if (!existsSync(dir)) {
    return {
      records: [],
      issues: [{ slug: '', filePath: dir, message: `Directory does not exist: ${dir}` }],
    };
  }

  const files = readdirSync(dir)
    .filter((entry) => entry.endsWith('.yaml'))
    .sort();

  for (const file of files) {
    const filePath = join(dir, file);
    const slug = file.slice(0, -'.yaml'.length);
    const raw = readFileSync(filePath, 'utf8');
    try {
      const data = parseFriendYaml(raw);
      records.push({ slug, filePath, raw, data });
    } catch (error) {
      issues.push({
        slug,
        filePath,
        message: `YAML parse error: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
  }

  return { records, issues };
}

function describeFetchError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  if (error.name === 'TimeoutError' || error.name === 'AbortError') return 'timeout';
  const cause = (error as { cause?: { code?: string; message?: string } }).cause;
  if (cause?.code) return cause.code;
  if (cause?.message) return cause.message;
  return error.message;
}

function delay(ms: number): Promise<void> {
  return ms > 0 ? new Promise((resolvePromise) => setTimeout(resolvePromise, ms)) : Promise.resolve();
}

async function singleProbe(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs: number,
): Promise<{ status?: number; error?: string; transient: boolean }> {
  const send = async (method: 'HEAD' | 'GET') => {
    const response = await fetchImpl(url, {
      method,
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'user-agent': USER_AGENT,
        accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
      },
    });
    if (method === 'GET') {
      await response.body?.cancel().catch(() => {});
    }
    return response;
  };

  try {
    const head = await send('HEAD');
    if (head.status !== 400 && head.status !== 403 && head.status !== 405 && head.status !== 501) {
      return { status: head.status, transient: head.status >= 500 };
    }
  } catch {
    // Fall through to GET when HEAD fails or is blocked by origin.
  }

  try {
    const get = await send('GET');
    return { status: get.status, transient: get.status >= 500 };
  } catch (error) {
    return { error: describeFetchError(error), transient: true };
  }
}

/**
 * Checks HTTP reachability using HEAD with GET fallback and a single retry
 * for transient network failures or 5xx responses.
 */
export async function checkFriendUrl(url: string, options: CheckUrlOptions = {}): Promise<ReachabilityResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const retryDelayMs = options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;

  let probe = await singleProbe(url, fetchImpl, timeoutMs);
  if (probe.transient) {
    await delay(retryDelayMs);
    probe = await singleProbe(url, fetchImpl, timeoutMs);
  }

  if (probe.status !== undefined) {
    if (probe.status >= 200 && probe.status < 400) {
      return { url, reachable: true, status: probe.status };
    }
    if (probe.status === 403 || probe.status === 429) {
      return { url, reachable: true, status: probe.status, note: 'bot-protected' };
    }
    return { url, reachable: false, status: probe.status, reason: `HTTP ${probe.status}` };
  }

  return { url, reachable: false, reason: probe.error ?? 'unreachable' };
}

export async function runWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  const runner = async () => {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await worker(items[index]);
    }
  };

  const count = Math.min(Math.max(1, limit), items.length);
  await Promise.all(Array.from({ length: count }, () => runner()));
  return results;
}

export interface AutoHideDecision {
  changed: boolean;
  nextHidden: boolean;
  nextReason?: string;
  action: 'keep-visible' | 'hide' | 'restore' | 'update-reason' | 'keep-hidden';
}

export function decideAutoHide(
  wasHidden: boolean,
  previousReason: string | undefined,
  result: ReachabilityResult,
): AutoHideDecision {
  if (result.reachable) {
    if (wasHidden) {
      return { changed: true, nextHidden: false, action: 'restore' };
    }
    return { changed: false, nextHidden: false, action: 'keep-visible' };
  }

  const nextReason = result.reason ?? 'unreachable';
  if (!wasHidden) {
    return { changed: true, nextHidden: true, nextReason, action: 'hide' };
  }
  if (previousReason !== nextReason) {
    return { changed: true, nextHidden: true, nextReason, action: 'update-reason' };
  }
  return { changed: false, nextHidden: true, nextReason, action: 'keep-hidden' };
}

interface CliArgs {
  validate: boolean;
  check: boolean;
  pr: boolean;
  autoHide: boolean;
  dryRun: boolean;
  dir: string;
  targets: string[];
}

function parseCliArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    validate: false,
    check: false,
    pr: false,
    autoHide: false,
    dryRun: false,
    dir: DEFAULT_FRIENDS_DIR,
    targets: [],
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--validate') args.validate = true;
    else if (arg === '--check') args.check = true;
    else if (arg === '--pr') args.pr = true;
    else if (arg === '--auto-hide') args.autoHide = true;
    else if (arg === '--dry-run') args.dryRun = true;
    else if (arg === '--dir' && argv[i + 1]) {
      args.dir = resolve(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--')) {
      throw new Error(`Unknown flag: ${arg}`);
    } else {
      args.targets.push(arg);
    }
  }

  if (!args.validate && !args.check && !args.pr) {
    args.validate = true;
  }
  return args;
}

function filterTargets(records: readonly FriendFileRecord[], targets: readonly string[]): FriendFileRecord[] {
  if (targets.length === 0) return [...records];
  const wantedSlugs = new Set(
    targets.map((target) => basename(target).replace(/\.yaml$/, '')),
  );
  return records.filter((record) => wantedSlugs.has(record.slug));
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));
  const { records, issues: parseIssues } = loadFriendRecords(args.dir);
  const validationIssues = [...parseIssues, ...validateFriendRecords(records)];

  if (validationIssues.length > 0) {
    console.error(`Friend validation failed with ${validationIssues.length} issue(s):`);
    for (const issue of validationIssues) {
      console.error(`  - [${issue.slug || 'file'}] ${issue.message}`);
    }
    process.exit(1);
  }

  if (args.validate && !args.check && !args.pr) {
    console.log(`Validated ${records.length} friend link(s).`);
    return;
  }

  const toCheck = filterTargets(records, args.targets);
  if (toCheck.length === 0) {
    console.log('No matching friend links to check.');
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const checked = await runWithConcurrency(toCheck, DEFAULT_CONCURRENCY, async (record) => {
    const result = await checkFriendUrl(String(record.data.url));
    return { record, result };
  });

  let unreachableCount = 0;
  let updatedCount = 0;

  for (const { record, result } of checked) {
    const wasHidden = record.data.hidden === true;
    const previousReason = typeof record.data.hiddenReason === 'string' ? record.data.hiddenReason : undefined;

    if (result.reachable) {
      const note = result.note ? ` (${result.note}, HTTP ${result.status})` : ` (HTTP ${result.status})`;
      console.log(`OK   ${record.slug}: ${result.url}${note}`);
    } else {
      unreachableCount += 1;
      console.warn(`FAIL ${record.slug}: ${result.url} (${result.reason})`);
    }

    if (args.check && args.autoHide && !args.pr) {
      const decision = decideAutoHide(wasHidden, previousReason, result);
      if (decision.changed) {
        updatedCount += 1;
        const label =
          decision.action === 'hide'
            ? `hide (${decision.nextReason})`
            : decision.action === 'restore'
              ? 'restore'
              : `update reason (${decision.nextReason})`;
        if (args.dryRun) {
          console.log(`DRY  ${record.slug}: would ${label}`);
        } else {
          const nextRaw = updateFriendYaml(record.raw, {
            hidden: decision.nextHidden,
            hiddenReason: decision.nextReason,
            lastChecked: today,
          });
          writeFileSync(record.filePath, nextRaw, 'utf8');
          console.log(`EDIT ${record.slug}: ${label}`);
        }
      }
    }
  }

  if (args.pr && unreachableCount > 0) {
    console.error(`PR reachability check failed: ${unreachableCount} unreachable link(s).`);
    process.exit(1);
  }

  if (args.check && args.autoHide) {
    console.log(
      `Checked ${checked.length} friend link(s); ${unreachableCount} unreachable; ${updatedCount} file(s) ${args.dryRun ? 'planned' : 'updated'}.`,
    );
  } else {
    console.log(`Checked ${checked.length} friend link(s); ${unreachableCount} unreachable.`);
  }
}

const isEntrypoint =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  await main();
}
