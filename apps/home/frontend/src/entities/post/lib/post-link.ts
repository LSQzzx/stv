import { postContentPath } from '@stv/i18n'
import type { Post } from '../model/types'

/** A localized title always links to the edition in which the post was written. */
export function postUrl({ slug, lang }: Pick<Post, 'slug' | 'lang'>): string {
  return postContentPath(slug, lang)
}
