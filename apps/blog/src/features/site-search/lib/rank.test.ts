import { describe, expect, it } from 'vitest';
import { prepareSearch, rank } from './rank';
import type { SearchRecord } from '../model/types';

const post: SearchRecord = {
  kind: 'post',
  url: '/blog/posts/context/',
  title: { en: 'Sharing context', ja: '文脈の共有', zh: '共享上下文' },
  keywords: 'arion powercontext',
};
const project: SearchRecord = {
  kind: 'project',
  url: { en: '/blog/en/projects/#arion', ja: '/blog/ja/projects/#arion', zh: '/blog/projects/#arion' },
  title: { en: 'Arion', ja: 'Arion', zh: 'Arion' },
  keywords: 'input',
};
const index = prepareSearch([post, project]);

describe('site search', () => {
  it('prefers a project over incidental mentions, regardless of input width and case', () => {
    expect(rank(index, ' ＡＲⅠＯＮ ', 'zh')).toEqual([project, post]);
  });
  it('matches all terms across languages and ignores repeated terms', () => {
    expect(rank(index, '文脈 ARION  文脈', 'en')).toEqual([post]);
    expect(rank(index, '文脈 missing', 'ja')).toEqual([]);
  });
  it('preserves recent order on open and reserves space for other kinds', () => {
    const records = prepareSearch([post, post, post, { ...project, keywords: 'powercontext' }]);
    expect(rank(records, ' ', 'en', 2)).toEqual([post, post]);
    expect(rank(records, 'powercontext', 'en', 2).map((record) => record.kind)).toEqual(['post', 'project']);
  });
});
