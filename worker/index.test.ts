import { afterEach, describe, expect, it, vi } from 'vitest'
import worker, { type Env } from './index'

const origin = 'https://app.stash.test'
const env = { ASSETS: { fetch: async () => new Response('app') }, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' } as unknown as Env
const call = (path: string, init: RequestInit = {}) => worker.fetch(new Request(`${origin}${path}`, init), env)
const post = (path: string, cookie?: string, from = origin) =>
  call(path, { method: 'POST', headers: { Origin: from, ...(cookie ? { Cookie: cookie } : {}) } })

const googleReturns = (body: object, status = 200) => {
  const spy = vi.fn(async () => new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', spy)
  return spy
}

afterEach(() => vi.unstubAllGlobals())

describe('worker', () => {
  it('redirects to Google for offline access with a state cookie', async () => {
    const res = await call('/auth/login')
    const location = new URL(res.headers.get('Location')!)
    expect(location.searchParams.get('access_type')).toBe('offline')
    expect(location.searchParams.get('redirect_uri')).toBe(`${origin}/auth/callback`)
    expect(res.headers.get('Set-Cookie')).toContain(`__Host-stash_state=${location.searchParams.get('state')}`)
  })

  it('rejects a callback whose state does not match', async () => {
    const spy = googleReturns({ refresh_token: 'r1' })
    const res = await call('/auth/callback?code=c&state=evil', { headers: { Cookie: '__Host-stash_state=good' } })
    expect(res.headers.get('Location')).toBe('/?signin=failed')
    expect(spy).not.toHaveBeenCalled()
  })

  it('stores the refresh token in an HTTP-only cookie', async () => {
    googleReturns({ access_token: 'a1', refresh_token: 'r1', expires_in: 3599 })
    const res = await call('/auth/callback?code=c&state=s', { headers: { Cookie: '__Host-stash_state=s' } })
    expect(res.headers.get('Location')).toBe('/')
    expect(res.headers.get('Set-Cookie')).toMatch(/__Host-stash_rt=r1; .*HttpOnly; Secure; SameSite=Strict/)
  })

  it('returns an access token from the cookie and extends it', async () => {
    googleReturns({ access_token: 'a2', expires_in: 3599 })
    const res = await post('/auth/token', '__Host-stash_rt=r1')
    expect(await res.json()).toEqual({ access_token: 'a2', expires_in: 3599 })
    expect(res.headers.get('Set-Cookie')).toContain('__Host-stash_rt=r1; Path=/; Max-Age=34560000')
  })

  it('signs out when Google rejects the refresh token', async () => {
    googleReturns({ error: 'invalid_grant' }, 400)
    const res = await post('/auth/token', '__Host-stash_rt=old')
    expect(res.status).toBe(401)
    expect(res.headers.get('Set-Cookie')).toContain('Max-Age=0')
  })

  it('refuses token requests from other origins', async () => {
    const spy = googleReturns({ access_token: 'a3' })
    expect((await post('/auth/token', '__Host-stash_rt=r1', 'https://evil.test')).status).toBe(403)
    expect(spy).not.toHaveBeenCalled()
  })

  it('serves the app for everything else', async () => {
    expect(await (await call('/today')).text()).toBe('app')
  })
})
