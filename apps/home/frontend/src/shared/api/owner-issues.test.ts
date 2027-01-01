import { afterEach, describe, expect, it, vi } from 'vitest'
import { listHomepageIssues } from '@backend/infrastructure/github/github-moment-repository'
import { FRESH_FOR_MS } from './freshness'

vi.mock('@backend/infrastructure/github/github-moment-repository', () => ({
  listHomepageIssues: vi.fn()
}))

const issues = { moments: [], playlist: [] }

afterEach(() => {
  vi.useRealTimers()
  vi.resetModules()
  vi.resetAllMocks()
})

describe('owner issue cache', () => {
  it('shares requests, including refreshes after a client navigation', async () => {
    vi.useFakeTimers()
    const { loadOwnerIssues } = await import('./owner-issues')
    vi.mocked(listHomepageIssues).mockResolvedValue(issues)
    const reading = loadOwnerIssues()
    expect(loadOwnerIssues()).toBe(reading)
    await reading
    vi.advanceTimersByTime(FRESH_FOR_MS - 1)
    expect(loadOwnerIssues()).toBe(reading)
    vi.advanceTimersByTime(1)
    const refresh = loadOwnerIssues()
    expect(refresh).not.toBe(reading)
    expect(loadOwnerIssues()).toBe(refresh)
    await refresh
    expect(listHomepageIssues).toHaveBeenCalledTimes(2)
  })

  it('allows a retry after a failed request', async () => {
    const { loadOwnerIssues } = await import('./owner-issues')
    vi.mocked(listHomepageIssues)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(issues)
    await expect(loadOwnerIssues()).rejects.toThrow('offline')
    await expect(loadOwnerIssues()).resolves.toBe(issues)
  })
})
