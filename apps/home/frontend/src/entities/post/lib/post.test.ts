import { describe, expect, it } from 'vitest'
import { postUrl } from './post-link'

describe('post links', () => {
  it('uses the original language instead of the language of the translated headline', () => {
    expect(postUrl({ slug: 'hello', lang: 'zh' })).toBe('/blog/posts/hello/')
    expect(postUrl({ slug: 'hello', lang: 'en' })).toBe('/blog/en/posts/hello/')
    expect(postUrl({ slug: 'hello', lang: 'ja' })).toBe('/blog/ja/posts/hello/')
  })
})
