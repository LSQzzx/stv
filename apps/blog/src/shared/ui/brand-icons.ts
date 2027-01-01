import {
  siBilibili,
  siBluesky,
  siGithub,
  siMastodon,
  siTelegram,
  siThreads,
  siX,
  siYoutube,
  siYoutubemusic,
} from 'simple-icons';

export const brandIcons = {
  github: siGithub,
  x: siX,
  youtubeMusic: siYoutubemusic,
  telegram: siTelegram,
  threads: siThreads,
  bluesky: siBluesky,
  mastodon: siMastodon,
  bilibili: siBilibili,
  youtube: siYoutube,
} as const;

export type BrandName = keyof typeof brandIcons;

/** Clean SVG `d` path strings keyed by brand name for lightweight client-side rendering. */
export const brandIconPaths: Record<BrandName, string> = {
  github: siGithub.path,
  x: siX.path,
  youtubeMusic: siYoutubemusic.path,
  telegram: siTelegram.path,
  threads: siThreads.path,
  bluesky: siBluesky.path,
  mastodon: siMastodon.path,
  bilibili: siBilibili.path,
  youtube: siYoutube.path,
};
