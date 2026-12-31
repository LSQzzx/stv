import type { Dictionary } from './types'

export const zh: Dictionary = {
  meta: {
    title: 'Steven Lynn — 腾讯产品经理',
    description:
      '我是 Steven Lynn，现任腾讯产品经理，曾在 Dify 做运营。这里收录了我参与开发的开源 AI 工具、产品实践文章、演讲和摄影作品。'
  },
  intro: {
    name: 'Steven Lynn',
    bio: '大地收藏家 | taste engineer | 产品经理 | 懂点 AI',
    about: '关于我'
  },
  work: {
    title: '经历',
    companies: {
      tencent: { name: '腾讯', role: '产品经理', period: '现在' },
      dify: { name: 'Dify', role: '运营', period: '此前' }
    }
  },
  projects: {
    title: '精选项目',
    all: '全部项目',
    summaries: {
      arion: '在 macOS 和 Windows 本地运行的语音与拼音输入法。',
      'hello-dify': '用交互示例学习 Dify，提供中、英、日三语教程。',
      opentrip: '和朋友一起规划旅行、投票选行程、分摊开销。'
    }
  },
  writing: {
    archive: '归档',
    topics: '主题',
    original: '中文原文',
    title: '文章',
    all: '全部文章'
  },
  talks: {
    title: '演讲'
  },
  photos: {
    title: '摄影',
    more: '在 Unsplash 查看更多',
    gallery: 'Steven Lynn 的摄影作品',
    untitled: '未命名照片',
    viewOnUnsplash: '在 Unsplash 查看',
    open: (alt: string) => `打开：${alt}`,
    viewer: {
      close: '关闭查看器',
      previous: '上一张',
      next: '下一张',
      zoomIn: '放大',
      zoomOut: '缩小',
      panHelp: '放大后可拖动照片平移，也可以保持此按钮聚焦并使用方向键移动。',
      failed: '照片加载失败。'
    }
  },
  coffeeChat: {
    title: '咖啡闲聊',
    note: '选一个你方便的时间，我们聊聊。',
    openInNewTab: '在新标签页打开'
  },
  elsewhere: {
    title: '其他平台',
    links: {
      x: 'X',
      telegram: 'Telegram',
      github: 'GitHub',
      unsplash: 'Unsplash'
    }
  },
  socialCard: {
    alt: '旅行者 1 号在约 60 亿公里外拍摄的地球：散射阳光光带中一个暗淡的蓝色光点'
  },
  stories: {
    note: '便签',
    open: '查看快拍',
    dialog: '快拍',
    position: (current: number, total: number) => `第 ${current} 条，共 ${total} 条`,
    pause: '暂停',
    play: '播放',
    close: '关闭快拍',
    reply: '在 GitHub 上回复'
  },
  music: {
    play: '播放',
    pause: '暂停',
    previous: '上一首',
    next: '下一首',
    seek: '播放进度',
    lyrics: '歌词',
    playlist: '播放列表',
    showPlaylist: '展开播放列表',
    hidePlaylist: '收起播放列表',
    listen: '在 YouTube Music 收听',
    unavailable: '这首歌不能在本页播放'
  }
}
