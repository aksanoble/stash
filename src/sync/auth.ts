import { invoke } from '@tauri-apps/api/core'

const clientId: string | undefined = import.meta.env.VITE_GOOGLE_CLIENT_ID
const clientSecret: string = import.meta.env.VITE_GOOGLE_CLIENT_SECRET ?? ''

export const syncConfigured = Boolean(clientId)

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
  const t = await invoke<AccessToken | null>('google_access_token', { clientId, clientSecret })
  if (!t) {
    cached = null
    return null
  }
  return remember(t)
}

export function clearToken() {
  cached = null
}

export async function signIn(): Promise<void> {
  remember(await invoke<AccessToken>('google_sign_in', { clientId, clientSecret }))
}

export async function signOut(): Promise<void> {
  cached = null
  await invoke('google_sign_out')
}
