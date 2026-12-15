export interface Env {
  ASSETS: Fetcher
  GOOGLE_CLIENT_ID: string
  GOOGLE_CLIENT_SECRET: string
}

const SCOPE = 'https://www.googleapis.com/auth/drive.appdata'
const REFRESH = '__Host-stash_rt'
const STATE = '__Host-stash_state'
const YEAR = 400 * 24 * 60 * 60

const cookie = (name: string, value: string, maxAge: number, sameSite = 'Strict') =>
  `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=${sameSite}`

function readCookie(req: Request, name: string): string | undefined {
  for (const part of req.headers.get('Cookie')?.split(';') ?? []) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return v.join('=')
  }
}

const json = (body: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } })

async function google(env: Env, params: Record<string, string>) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, ...params }),
  })
  return { ok: res.ok, body: (await res.json()) as { access_token?: string; expires_in?: number; refresh_token?: string; error?: string } }
}

function login(url: URL, env: Env) {
  const state = crypto.randomUUID()
  const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  auth.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: `${url.origin}/auth/callback`,
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline',
    prompt: 'consent select_account',
    state,
  }).toString()
  return new Response(null, { status: 302, headers: { Location: auth.toString(), 'Set-Cookie': cookie(STATE, state, 600, 'Lax') } })
}

async function callback(req: Request, url: URL, env: Env) {
  const state = url.searchParams.get('state')
  const code = url.searchParams.get('code')
  const headers = new Headers({ Location: '/', 'Cache-Control': 'no-store' })
  headers.append('Set-Cookie', cookie(STATE, '', 0, 'Lax'))
  if (!code || !state || state !== readCookie(req, STATE)) {
    headers.set('Location', '/?signin=failed')
    return new Response(null, { status: 302, headers })
  }
  const { body } = await google(env, { code, grant_type: 'authorization_code', redirect_uri: `${url.origin}/auth/callback` })
  if (body.refresh_token) headers.append('Set-Cookie', cookie(REFRESH, body.refresh_token, YEAR))
  else headers.set('Location', '/?signin=failed')
  return new Response(null, { status: 302, headers })
}

async function token(req: Request, env: Env) {
  const refresh = readCookie(req, REFRESH)
  if (!refresh) return json({ error: 'signed_out' }, 401)
  const { ok, body } = await google(env, { refresh_token: refresh, grant_type: 'refresh_token' })
  if (body.error === 'invalid_grant') return json({ error: 'signed_out' }, 401, { 'Set-Cookie': cookie(REFRESH, '', 0) })
  if (!ok || !body.access_token) return json({ error: 'google_unavailable' }, 502)
  return json({ access_token: body.access_token, expires_in: body.expires_in }, 200, { 'Set-Cookie': cookie(REFRESH, refresh, YEAR) })
}

async function logout(req: Request) {
  const refresh = readCookie(req, REFRESH)
  if (refresh) await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', body: new URLSearchParams({ token: refresh }) })
  return json({}, 200, { 'Set-Cookie': cookie(REFRESH, '', 0) })
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    if (req.method === 'GET' && url.pathname === '/auth/login') return login(url, env)
    if (req.method === 'GET' && url.pathname === '/auth/callback') return callback(req, url, env)
    if (req.method === 'POST' && (url.pathname === '/auth/token' || url.pathname === '/auth/logout')) {
      if (req.headers.get('Origin') !== url.origin) return json({ error: 'forbidden' }, 403)
      return url.pathname === '/auth/token' ? token(req, env) : logout(req)
    }
    if (url.pathname.startsWith('/auth/')) return json({ error: 'not_found' }, 404)
    return env.ASSETS.fetch(req)
  },
}
