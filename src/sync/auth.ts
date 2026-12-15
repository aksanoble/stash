import { invoke } from '@tauri-apps/api/core'

const clientId: string | undefined = import.meta.env.VITE_GOOGLE_CLIENT_ID
export const isDesktop = '__TAURI_INTERNALS__' in window

export const syncConfigured = isDesktop ? Boolean(clientId) : import.meta.env.PROD

interface AccessToken {
  access_token: string
  expires_in: number
}

let cached: { token: string; exp: number } | null = null

function remember(t: AccessToken): string {
  cached = { token: t.access_token, exp: Date.now() + t.expires_in * 1000 }
  return t.access_token
}

export async function getToken(): Promise<string | null> {
  if (cached && cached.exp - 60_000 > Date.now()) return cached.token
  const t = isDesktop ? await invoke<AccessToken | null>('google_access_token', { clientId }) : await webToken()
  if (!t) {
    cached = null
    return null
  }
  return remember(t)
}

export function clearToken() {
  cached = null
}

async function webToken(): Promise<AccessToken | null> {
  const res = await fetch('/auth/token', { method: 'POST' })
  if (res.status === 401) return null
  if (!res.ok) throw new Error(`Sign-in service ${res.status}`)
  return res.json()
}

export async function signIn(): Promise<void> {
  if (!isDesktop) {
    location.assign('/auth/login')
    return new Promise(() => {})
  }
  remember(await invoke<AccessToken>('google_sign_in', { clientId }))
}

export async function signOut(): Promise<void> {
  cached = null
  if (isDesktop) await invoke('google_sign_out')
  else await fetch('/auth/logout', { method: 'POST' })
}
