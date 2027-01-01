import type { SocialPlatform } from '@entities/friend';
import { hoverCards, type HoverCardSource } from '@shared/lib';
import { brandIconPaths, type BrandName } from '@shared/ui/brand-icons';

export interface FriendSocialItem {
  platform: SocialPlatform;
  href: string;
  raw: string;
  label: string;
}

export interface FriendCardData {
  id: string;
  name: string;
  url: string;
  host: string;
  path: string;
  groupLabel: string;
  description: string | null;
  avatar: string | null;
  favicon: string | null;
  initial: string;
  feed: string | null;
  tags: string[];
  socials: FriendSocialItem[];
  lastChecked: string | null;
}

export interface FriendHoverLabels {
  copyUrl: string;
  urlCopied: string;
  openSite: string;
  feed: string;
  socials: string;
  lastChecked: string;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const RESET_COPY_MS = 1600;
const MAIL_PATHS = [
  { tag: 'rect', attrs: { width: '20', height: '16', x: '2', y: '4', rx: '2' } },
  { tag: 'path', attrs: { d: 'm22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7' } },
] as const;

const brandForPlatform: Record<Exclude<SocialPlatform, 'email'>, BrandName> = {
  x: 'x',
  telegram: 'telegram',
  github: 'github',
  threads: 'threads',
  bluesky: 'bluesky',
  mastodon: 'mastodon',
  bilibili: 'bilibili',
  youtube: 'youtube',
};

function createSocialIcon(platform: SocialPlatform, size = 14): SVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'fhc-social-icon');

  if (platform === 'email') {
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.85');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    for (const part of MAIL_PATHS) {
      const el = document.createElementNS(SVG_NS, part.tag);
      for (const [k, v] of Object.entries(part.attrs)) el.setAttribute(k, v);
      svg.append(el);
    }
    return svg;
  }

  svg.setAttribute('fill', 'currentColor');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', brandIconPaths[brandForPlatform[platform]]);
  svg.append(path);
  return svg;
}

function formatSocialDisplay(item: FriendSocialItem): string {
  const { platform, href, raw, label } = item;
  if (platform === 'email') {
    return raw.replace(/^mailto:/i, '').trim() || label;
  }
  try {
    const parsed = new URL(href);
    const segment = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    if (!segment) return label;
    if (platform === 'x' || platform === 'telegram' || platform === 'threads' || platform === 'mastodon') {
      return segment.startsWith('@') ? segment : `@${segment}`;
    }
    if (platform === 'github') return segment;
    if (platform === 'bluesky') {
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts[0] === 'profile' && parts[1]) return `@${parts[1]}`;
    }
    if (platform === 'youtube') {
      if (segment.startsWith('@')) return segment;
    }
  } catch {
    return label;
  }
  return label;
}

function applyAvatar(tile: HTMLElement, data: FriendCardData): void {
  const src = data.avatar || data.favicon;
  if (!src) {
    tile.dataset.kind = 'initial';
    tile.textContent = data.initial;
    return;
  }
  tile.dataset.kind = data.avatar ? 'avatar' : 'favicon';
  const img = document.createElement('img');
  img.src = src;
  img.alt = '';
  img.width = 48;
  img.height = 48;
  img.decoding = 'async';
  tile.replaceChildren(img);
}

async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to execCommand when Clipboard API is unavailable.
    }
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.append(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } finally {
    textarea.remove();
  }
  return ok;
}

function renderFriendCard(
  template: HTMLTemplateElement,
  data: FriendCardData,
  labels: FriendHoverLabels,
): DocumentFragment {
  const fragment = template.content.cloneNode(true) as DocumentFragment;
  const avatar = fragment.querySelector<HTMLElement>('[data-fhc-avatar]')!;
  applyAvatar(avatar, data);

  fragment.querySelector<HTMLElement>('[data-fhc-name]')!.textContent = data.name;
  fragment.querySelector<HTMLElement>('[data-fhc-host]')!.textContent = data.host;

  const openLink = fragment.querySelector<HTMLAnchorElement>('[data-fhc-open]')!;
  openLink.href = data.url;
  openLink.setAttribute('aria-label', `${labels.openSite}: ${data.name}`);
  openLink.title = labels.openSite;

  const copyBtn = fragment.querySelector<HTMLButtonElement>('[data-fhc-copy]')!;
  copyBtn.dataset.copyUrl = data.url;
  copyBtn.setAttribute('aria-label', labels.copyUrl);
  copyBtn.title = labels.copyUrl;

  const groupEl = fragment.querySelector<HTMLElement>('[data-fhc-group]')!;
  groupEl.textContent = data.groupLabel;

  const checkedSep = fragment.querySelector<HTMLElement>('[data-fhc-checked-sep]')!;
  const checkedEl = fragment.querySelector<HTMLElement>('[data-fhc-checked]')!;
  if (data.lastChecked) {
    checkedEl.textContent = labels.lastChecked.replace('{date}', data.lastChecked);
    checkedEl.hidden = false;
    checkedSep.hidden = false;
  }

  const descEl = fragment.querySelector<HTMLElement>('[data-fhc-desc]')!;
  if (data.description) {
    descEl.textContent = data.description;
    descEl.hidden = false;
  }

  const tagsEl = fragment.querySelector<HTMLElement>('[data-fhc-tags]')!;
  if (data.tags.length > 0) {
    for (const tag of data.tags.slice(0, 4)) {
      const chip = document.createElement('span');
      chip.className = 'fhc-tag';
      chip.textContent = tag;
      tagsEl.append(chip);
    }
    tagsEl.hidden = false;
  }

  const urlLink = fragment.querySelector<HTMLAnchorElement>('[data-fhc-url]')!;
  urlLink.href = data.url;
  const displayUrl = data.path ? `${data.host}${data.path}` : data.host;
  fragment.querySelector<HTMLElement>('[data-fhc-url-text]')!.textContent = displayUrl;

  const feedRow = fragment.querySelector<HTMLAnchorElement>('[data-fhc-feed]')!;
  if (data.feed) {
    feedRow.href = data.feed;
    fragment.querySelector<HTMLElement>('[data-fhc-feed-text]')!.textContent = labels.feed;
    feedRow.hidden = false;
  }

  const socialsWrap = fragment.querySelector<HTMLElement>('[data-fhc-socials-wrap]')!;
  const socialsList = fragment.querySelector<HTMLElement>('[data-fhc-socials]')!;
  if (data.socials.length > 0) {
    for (const social of data.socials) {
      const chip = document.createElement('a');
      chip.className = 'fhc-social';
      chip.href = social.href;
      if (social.platform !== 'email') {
        chip.target = '_blank';
        chip.rel = 'noopener';
      }
      chip.title = `${social.label}: ${formatSocialDisplay(social)}`;
      chip.setAttribute('aria-label', `${social.label}: ${formatSocialDisplay(social)}`);
      chip.append(createSocialIcon(social.platform));
      const handle = document.createElement('span');
      handle.className = 'fhc-social-handle';
      handle.textContent = formatSocialDisplay(social);
      chip.append(handle);
      socialsList.append(chip);
    }
    socialsWrap.hidden = false;
  }

  return fragment;
}

/** Hover card source plugging friend directory cards into the shared `hoverCards` engine. */
export function friendHoverSource(
  template: HTMLTemplateElement,
  labels: FriendHoverLabels,
): HoverCardSource {
  const cache = new WeakMap<HTMLElement, FriendCardData>();

  return {
    selector: '[data-friend-card]',
    render(trigger) {
      let data = cache.get(trigger);
      if (!data) {
        const raw = trigger.dataset.friendData;
        if (!raw) return null;
        try {
          data = JSON.parse(raw) as FriendCardData;
          cache.set(trigger, data);
        } catch {
          return null;
        }
      }
      return renderFriendCard(template, data, labels);
    },
  };
}

/** Initializes filtering, search, copy-URL inside hover card, and hover card engine for FriendsDirectory. */
export function initFriendsDirectory(root: HTMLElement): () => void {
  const controller = new AbortController();
  const { signal } = controller;

  const hoverCardEl = root.querySelector<HTMLElement>('[data-friend-hover-card]');
  const template = root.querySelector<HTMLTemplateElement>('[data-friend-preview]');
  const searchInput = root.querySelector<HTMLInputElement>('[data-friend-search]');
  const clearBtn = root.querySelector<HTMLButtonElement>('[data-friend-clear]');
  const emptyEl = root.querySelector<HTMLElement>('[data-friends-empty]');
  const filterButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-group-filter]')];
  const thumb = root.querySelector<HTMLElement>('[data-group-thumb]');
  const sections = [...root.querySelectorAll<HTMLElement>('[data-friend-section]')];
  const cards = [...root.querySelectorAll<HTMLElement>('[data-friend-card]')];

  let activeGroup = 'all';
  let query = '';
  let copyTimer = 0;

  const labels: FriendHoverLabels = {
    copyUrl: root.dataset.labelCopyUrl ?? '',
    urlCopied: root.dataset.labelUrlCopied ?? '',
    openSite: root.dataset.labelOpenSite ?? '',
    feed: root.dataset.labelFeed ?? '',
    socials: root.dataset.labelSocials ?? '',
    lastChecked: root.dataset.labelLastChecked ?? '',
  };

  function applyFilters() {
    const q = query.trim().toLowerCase();
    let totalVisible = 0;

    for (const section of sections) {
      const group = section.dataset.friendSection ?? '';
      const groupMatches = activeGroup === 'all' || group === activeGroup;
      let sectionVisible = 0;

      for (const card of section.querySelectorAll<HTMLElement>('[data-friend-card]')) {
        const haystack = card.dataset.friendSearch ?? '';
        const matches = groupMatches && (!q || haystack.includes(q));
        card.hidden = !matches;
        if (matches) sectionVisible++;
      }

      section.hidden = sectionVisible === 0;
      totalVisible += sectionVisible;
    }

    if (emptyEl) emptyEl.hidden = totalVisible > 0;
    if (clearBtn) clearBtn.hidden = query.length === 0;
  }

  function selectGroup(group: string, index: number) {
    activeGroup = group;
    filterButtons.forEach((btn, i) => {
      const selected = i === index;
      btn.setAttribute('aria-checked', String(selected));
      btn.tabIndex = selected ? 0 : -1;
    });
    if (thumb) thumb.style.setProperty('--index', String(index));
    applyFilters();
  }

  filterButtons.forEach((btn, index) => {
    btn.addEventListener(
      'click',
      () => selectGroup(btn.dataset.groupFilter ?? 'all', index),
      { signal },
    );
    btn.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
        event.preventDefault();
        const dir = event.key === 'ArrowRight' ? 1 : -1;
        const nextIndex = (index + dir + filterButtons.length) % filterButtons.length;
        const nextBtn = filterButtons[nextIndex];
        selectGroup(nextBtn.dataset.groupFilter ?? 'all', nextIndex);
        nextBtn.focus();
      },
      { signal },
    );
  });

  if (searchInput) {
    searchInput.addEventListener(
      'input',
      () => {
        query = searchInput.value;
        applyFilters();
      },
      { signal },
    );
    searchInput.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape' && searchInput.value) {
          event.stopPropagation();
          query = '';
          searchInput.value = '';
          applyFilters();
        }
      },
      { signal },
    );
  }

  if (clearBtn && searchInput) {
    clearBtn.addEventListener(
      'click',
      () => {
        query = '';
        searchInput.value = '';
        applyFilters();
        searchInput.focus();
      },
      { signal },
    );
  }

  // Handle Copy URL button inside the floating hover card without closing it.
  if (hoverCardEl) {
    hoverCardEl.addEventListener(
      'click',
      async (event) => {
        const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-fhc-copy]') : null;
        if (!target) return;
        event.preventDefault();
        event.stopPropagation();
        const url = target.dataset.copyUrl;
        if (!url) return;
        const ok = await copyText(url);
        if (!ok) return;
        target.dataset.copied = '';
        target.setAttribute('aria-label', labels.urlCopied);
        target.title = labels.urlCopied;
        clearTimeout(copyTimer);
        copyTimer = window.setTimeout(() => {
          delete target.dataset.copied;
          target.setAttribute('aria-label', labels.copyUrl);
          target.title = labels.copyUrl;
        }, RESET_COPY_MS);
      },
      { signal },
    );
  }

  const cleanupHover =
    hoverCardEl && template ? hoverCards(root, hoverCardEl, [friendHoverSource(template, labels)]) : undefined;

  // Ensure initial card visibility matches any restored input value on navigation.
  if (searchInput?.value) {
    query = searchInput.value;
    applyFilters();
  }
  if (cards.length > 0 && emptyEl) emptyEl.hidden = true;

  return () => {
    clearTimeout(copyTimer);
    controller.abort();
    cleanupHover?.();
  };
}
