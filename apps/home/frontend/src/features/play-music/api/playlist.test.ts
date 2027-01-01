import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchTrack } from './playlist'

function trackResponse(id: string) {
  return Response.json({ success: true, data: { track: { id } } })
}

afterEach(() => vi.unstubAllGlobals())

describe('playlist track cache', () => {
  it('does not let a late response from an unmounted card overwrite the next visit', async () => {
    const controller = new AbortController()
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(trackResponse('test-a'))
      .mockResolvedValueOnce(trackResponse('test-a'))
    vi.stubGlobal('fetch', fetch)

    const first = fetchTrack('test-a', controller.signal)
    controller.abort()
    await expect(first).resolves.toBeNull()
    await expect(fetchTrack('test-a')).resolves.toMatchObject({ id: 'test-a' })
    await expect(fetchTrack('test-a')).resolves.toMatchObject({ id: 'test-a' })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('never associates a mismatched response with the selected song', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(trackResponse('different'))
    vi.stubGlobal('fetch', fetch)
    await expect(fetchTrack('test-b')).resolves.toBeNull()
  })
})
