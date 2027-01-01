import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BLOG_LOCALE,
  DEFAULT_HOME_LOCALE,
  LOCALE_META,
  LOCALE_STORAGE_KEY,
  LOCALES,
  blogLocaleBase,
  blogLocaleOfPath,
  blogLocalePath,
  homeLocalePath,
  isLocale,
  localeFromTag,
  pick,
  postContentPath,
  resolvePreferredLocale,
  siteLocaleOfPath,
  stripBlogLocale,
} from './index';

describe('@stv/i18n', () => {
  it('defines the three published locales and metadata', () => {
    expect(LOCALES).toEqual(['en', 'ja', 'zh']);
    expect(DEFAULT_HOME_LOCALE).toBe('en');
    expect(DEFAULT_BLOG_LOCALE).toBe('zh');
    expect(LOCALE_META.en.htmlLang).toBe('en');
    expect(LOCALE_META.ja.htmlLang).toBe('ja');
    expect(LOCALE_META.zh.htmlLang).toBe('zh-CN');
  });

  it('validates locales with isLocale', () => {
    expect(isLocale('en')).toBe(true);
    expect(isLocale('ja')).toBe(true);
    expect(isLocale('zh')).toBe(true);
    expect(isLocale('fr')).toBe(false);
    expect(isLocale(undefined)).toBe(false);
    expect(isLocale(null)).toBe(false);
  });

  it('builds homepage paths with English at root', () => {
    expect(LOCALES.map(homeLocalePath)).toEqual(['/', '/ja/', '/zh/']);
  });

  it('builds blog paths with Chinese at /blog/', () => {
    expect(blogLocaleBase('zh')).toBe('/blog');
    expect(blogLocaleBase('en')).toBe('/blog/en');
    expect(blogLocaleBase('ja')).toBe('/blog/ja');

    expect(blogLocalePath('zh', '/')).toBe('/blog/');
    expect(blogLocalePath('en', '/posts/hello/')).toBe('/blog/en/posts/hello/');
    expect(blogLocalePath('ja', '/posts/hello/')).toBe('/blog/ja/posts/hello/');
  });

  it('strips blog locale prefixes cleanly', () => {
    expect(stripBlogLocale('/blog/')).toBe('/');
    expect(stripBlogLocale('/blog/posts/hello/')).toBe('/posts/hello/');
    expect(stripBlogLocale('/blog/en/')).toBe('/');
    expect(stripBlogLocale('/blog/en/posts/hello/')).toBe('/posts/hello/');
    expect(stripBlogLocale('/blog/ja/')).toBe('/');
    expect(stripBlogLocale('/blog/ja/posts/hello/')).toBe('/posts/hello/');
    expect(stripBlogLocale('/other/')).toBe('/');
  });

  it('detects locale from blog and site paths', () => {
    expect(blogLocaleOfPath('/blog/')).toBe('zh');
    expect(blogLocaleOfPath('/blog/posts/hello/')).toBe('zh');
    expect(blogLocaleOfPath('/blog/en/posts/hello/')).toBe('en');
    expect(blogLocaleOfPath('/blog/ja/posts/hello/')).toBe('ja');

    expect(siteLocaleOfPath('/')).toBe('en');
    expect(siteLocaleOfPath('/ja/')).toBe('ja');
    expect(siteLocaleOfPath('/zh/')).toBe('zh');
    expect(siteLocaleOfPath('/blog/')).toBe('zh');
    expect(siteLocaleOfPath('/blog/en/archive/')).toBe('en');
    expect(siteLocaleOfPath('/blog/ja/archive/')).toBe('ja');
  });

  it('picks localized values', () => {
    const title = { en: 'Hello', ja: 'こんにちは', zh: '你好' };
    expect(pick(title, 'en')).toBe('Hello');
    expect(pick(title, 'ja')).toBe('こんにちは');
    expect(pick(title, 'zh')).toBe('你好');
  });

  it('extracts locales from BCP 47 language tags and resolves browser preferences', () => {
    expect(localeFromTag('zh-CN')).toBe('zh');
    expect(localeFromTag('zh_TW')).toBe('zh');
    expect(localeFromTag('en-US')).toBe('en');
    expect(localeFromTag('ja')).toBe('ja');
    expect(localeFromTag('fr-FR')).toBeNull();
    expect(localeFromTag(null)).toBeNull();

    expect(resolvePreferredLocale(['fr-FR', 'zh-Hans-CN', 'en-US'])).toBe('zh');
    expect(resolvePreferredLocale(['ja-JP', 'en-US'], ['en', 'zh'])).toBe('en');
    expect(resolvePreferredLocale(['ja-JP'], ['en', 'zh'])).toBeNull();
    expect(resolvePreferredLocale(['ko-KR'])).toBeNull();
  });

  it('links to the language of the published body and preserves slug case', () => {
    expect(LOCALE_STORAGE_KEY).toBe('locale');
    expect(postContentPath('LLM-on-phone', 'zh')).toBe('/blog/posts/LLM-on-phone/');
    expect(postContentPath('hello', 'ja')).toBe('/blog/ja/posts/hello/');
  });
});
