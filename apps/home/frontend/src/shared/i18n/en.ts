/**
 * Every user-facing string on the site, in English (the default locale).
 * Components read from a dictionary by key; nothing visible is written inline
 * in JSX. `ja.ts` and `zh.ts` must provide the same keys (`Dictionary`).
 */
export const en = {
  meta: {
    title: 'Steven Lynn — Product Manager at Tencent',
    description:
      'I’m Steven Lynn, a product manager at Tencent and formerly on the Dify team. Explore my open-source AI tools, writing, talks, and photography.'
  },
  intro: {
    name: 'Steven Lynn',
    bio: 'Earth collector | taste engineer | product manager | knows a little AI',
    about: 'About me'
  },
  work: {
    title: 'Work',
    companies: {
      tencent: { name: 'Tencent', role: 'Product Manager', period: 'Now' },
      dify: { name: 'Dify', role: 'Operations', period: 'Before' }
    }
  },
  projects: {
    title: 'Selected projects',
    all: 'All projects',
    summaries: {
      arion: 'On-device voice and Pinyin input for macOS and Windows.',
      'hello-dify': 'Hands-on Dify tutorials in English, Chinese, and Japanese.',
      opentrip: 'Plan trips with friends, vote on itineraries, and split expenses.'
    }
  },
  writing: {
    archive: 'Archive',
    topics: 'Topics',
    original: 'Articles in Chinese',
    title: 'Writing',
    all: 'All posts'
  },
  talks: {
    title: 'Talks'
  },
  photos: {
    title: 'Photos',
    more: 'More on Unsplash',
    gallery: 'Photographs by Steven Lynn',
    untitled: 'Untitled photograph',
    viewOnUnsplash: 'View on Unsplash',
    open: (alt: string) => `Open ${alt}`,
    viewer: {
      close: 'Close viewer',
      previous: 'Previous photo',
      next: 'Next photo',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      panHelp:
        'When zoomed in, drag the photo to pan, or keep this control focused and use the arrow keys.',
      failed: 'This photo could not be loaded.'
    }
  },
  coffeeChat: {
    title: 'Coffee chat',
    note: 'Pick a time that works for you.',
    openInNewTab: 'Open in a new tab'
  },
  elsewhere: {
    title: 'Elsewhere',
    links: {
      x: 'X',
      telegram: 'Telegram',
      github: 'GitHub',
      unsplash: 'Unsplash'
    }
  },
  socialCard: {
    alt: 'Earth as a single pale blue point of light inside a band of scattered sunlight, photographed by Voyager 1 from about six billion kilometres away'
  },
  stories: {
    note: 'Note',
    open: 'Watch stories',
    dialog: 'Stories',
    position: (current: number, total: number) => `Story ${current} of ${total}`,
    pause: 'Pause',
    play: 'Play',
    close: 'Close stories',
    reply: 'Reply on GitHub'
  },
  music: {
    play: 'Play',
    pause: 'Pause',
    previous: 'Previous song',
    next: 'Next song',
    seek: 'Playback position',
    lyrics: 'Lyrics',
    playlist: 'Playlist',
    showPlaylist: 'Show playlist',
    hidePlaylist: 'Hide playlist',
    listen: 'Listen on YouTube Music',
    unavailable: 'This song can’t be played here'
  }
} as const
