import {
  type HomepageIssues,
  listHomepageIssues
} from '@backend/infrastructure/github/github-moment-repository'
import { site } from '@/shared/config'
import { isStale } from './freshness'

let request: Promise<HomepageIssues> | undefined
let loadedAt: number | undefined

/**
 * The avatar and playlist share a request across islands and navigations. A
 * request in flight has no timestamp yet. Retry failed reads, and refresh
 * resolved ones before GitHub's signed story image links expire.
 */
export function loadOwnerIssues(): Promise<HomepageIssues> {
  if (!request || (loadedAt !== undefined && isStale(loadedAt, Date.now()))) {
    loadedAt = undefined
    request = listHomepageIssues(site.moments).then(
      (issues) => {
        loadedAt = Date.now()
        return issues
      },
      (error: unknown) => {
        request = undefined
        throw error
      }
    )
  }
  return request
}
