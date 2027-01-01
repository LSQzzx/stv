import type { Dictionary } from './types'

export const ja: Dictionary = {
  meta: {
    title: 'Steven Lynn — Tencent のプロダクトマネージャー',
    description:
      'Tencent でプロダクトマネージャーを務める Steven Lynn です。Dify での経験や、開発したオープンソースの AI ツール、記事、登壇資料、写真を紹介します。'
  },
  intro: {
    name: 'Steven Lynn',
    bio: '大地コレクター | taste engineer | プロダクトマネージャー | AI を少々',
    about: 'プロフィール'
  },
  work: {
    title: '経歴',
    companies: {
      tencent: { name: 'Tencent', role: 'プロダクトマネージャー', period: '現在' },
      dify: { name: 'Dify', role: 'オペレーション', period: '以前' }
    }
  },
  projects: {
    title: '主なプロジェクト',
    all: 'すべてのプロジェクト',
    summaries: {
      arion: 'Mac と Windows で使える、端末内で動く音声・ピンイン入力ツール。',
      'hello-dify': '日本語・中国語・英語の実例で学ぶ Dify チュートリアル。',
      opentrip: '旅程の投票から費用の精算まで、友人と一緒に旅を計画できるアプリ。'
    }
  },
  writing: {
    archive: 'アーカイブ',
    topics: 'トピック',
    original: '本文は中国語',
    title: '執筆',
    all: 'すべての記事'
  },
  talks: {
    title: '登壇'
  },
  photos: {
    title: '写真',
    more: 'Unsplash でもっと見る',
    gallery: 'Steven Lynn の写真',
    untitled: '無題の写真',
    viewOnUnsplash: 'Unsplash で見る',
    open: (alt: string) => `${alt}を開く`,
    viewer: {
      close: 'ビューアを閉じる',
      previous: '前の写真',
      next: '次の写真',
      zoomIn: '拡大',
      zoomOut: '縮小',
      panHelp:
        '拡大中は写真をドラッグして動かせます。このボタンにフォーカスしたまま矢印キーでも移動できます。',
      failed: '写真を読み込めませんでした。'
    }
  },
  coffeeChat: {
    title: 'コーヒーチャット',
    note: 'ご都合のよい時間をお選びください。',
    openInNewTab: '新しいタブで開く'
  },
  elsewhere: {
    title: 'リンク',
    links: {
      x: 'X',
      telegram: 'Telegram',
      github: 'GitHub',
      unsplash: 'Unsplash'
    }
  },
  socialCard: {
    alt: 'ボイジャー1号が約60億キロメートル彼方から撮影した、散乱した太陽光の帯の中に浮かぶ淡い青い点としての地球'
  },
  stories: {
    note: 'ノート',
    open: 'ストーリーズを見る',
    dialog: 'ストーリーズ',
    position: (current: number, total: number) => `ストーリー ${current}/${total}`,
    pause: '一時停止',
    play: '再生',
    close: 'ストーリーズを閉じる',
    reply: 'GitHub で返信'
  },
  music: {
    play: '再生',
    pause: '一時停止',
    previous: '前の曲',
    next: '次の曲',
    seek: '再生位置',
    lyrics: '歌詞',
    playlist: 'プレイリスト',
    showPlaylist: 'プレイリストを開く',
    hidePlaylist: 'プレイリストを閉じる',
    listen: 'YouTube Music で聴く',
    unavailable: 'この曲はここでは再生できません'
  }
}
