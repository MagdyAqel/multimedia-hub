import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

const origin = 'https://multimedia.example'
const source = readFileSync('scripts/offline-worker.js', 'utf8')
  .replace('__CACHE_VERSION__', '"test"')
  .replace('__PRECACHE_URLS__', '["/index.html","/demo/fixture.pdf"]')

function fetchHandler() {
  const listeners = new Map<string, (event: unknown) => void>()
  const match = vi.fn(async () => 'cached response')
  const fetch = vi.fn(async () => { throw new Error('Offline') })
  runInNewContext(source, {
    self: { location: { origin }, addEventListener: (name: string, handler: (event: unknown) => void) => listeners.set(name, handler) },
    caches: { open: async () => ({ match }) },
    fetch,
    URL,
  })
  function request(url: string, mode = 'cors', method = 'GET', headers = new Map<string, string>()) {
    const respondWith = vi.fn()
    listeners.get('fetch')?.({ request: { url, mode, method, headers }, respondWith })
    return respondWith
  }
  return { request, match, fetch }
}

describe('offline service worker', () => {
  it('serves the public shell when an app navigation is offline', async () => {
    const { request, match, fetch } = fetchHandler()
    const handler = request(origin + '/courses', 'navigate')
    expect(await handler.mock.calls[0][0]).toBe('cached response')
    expect(fetch).toHaveBeenCalledOnce()
    expect(match).toHaveBeenCalledWith('/index.html')
  })

  it('serves public demo assets and leaves private or authenticated requests on the network', async () => {
    const { request, match } = fetchHandler()
    expect(await request(origin + '/demo/fixture.pdf').mock.calls[0][0]).toBe('cached response')
    expect(match).toHaveBeenCalledWith('/demo/fixture.pdf')
    for (const path of ['/rest/v1/profiles', '/storage/v1/object/sign/course-files/file?token=signed', '/demo/fixture.pdf?token=signed']) {
      expect(request(origin + path)).not.toHaveBeenCalled()
    }
    expect(request('https://api.example/demo/fixture.pdf')).not.toHaveBeenCalled()
    expect(request(origin + '/demo/fixture.pdf', 'cors', 'POST')).not.toHaveBeenCalled()
    expect(request(origin + '/demo/fixture.pdf', 'cors', 'GET', new Map([['authorization', 'test']]))).not.toHaveBeenCalled()
  })
})
