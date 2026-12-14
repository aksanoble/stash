import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useRef, useState } from 'react'
import { db } from '../db'
import * as auth from './auth'
import { AuthError, profile as fetchProfile, type Profile } from './drive'
import { clearLocalData, resetSync, seedOutbox, syncOnce } from './engine'

export type SyncStatus = 'unconfigured' | 'signed-out' | 'signing-in' | 'syncing' | 'synced' | 'error'

export interface SyncState {
  status: SyncStatus
  lastSynced?: number
  error?: string
}

async function syncWithRetry(): Promise<boolean> {
  const token = await auth.getToken()
  if (!token) return false
  try {
    await syncOnce(token)
  } catch (e) {
    if (!(e instanceof AuthError)) throw e
    auth.clearToken()
    const fresh = await auth.getToken()
    if (!fresh) return false
    await syncOnce(fresh)
  }
  return true
}

const PROFILE_KEY = 'profile'

function readProfile(): Profile | null {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null')
  } catch {
    return null
  }
}

function writeProfile(p: Profile | null) {
  try {
    if (p) localStorage.setItem(PROFILE_KEY, JSON.stringify(p))
    else localStorage.removeItem(PROFILE_KEY)
  } catch {
    // profile is cosmetic
  }
}

export type Mode = 'google' | 'local' | null

const MODE_KEY = 'mode'

function readMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) as Mode
  } catch {
    return null
  }
}

function writeMode(m: Mode) {
  try {
    if (m) localStorage.setItem(MODE_KEY, m)
    else localStorage.removeItem(MODE_KEY)
  } catch {
    // falls back to the welcome screen
  }
}

export function useSync() {
  const [mode, setModeState] = useState(readMode)
  const setMode = useCallback((m: Mode) => {
    setModeState(m)
    writeMode(m)
  }, [])
  const [profile, setProfile] = useState(readProfile)
  const profileFetched = useRef(false)
  const [state, setState] = useState<SyncState>({ status: auth.syncConfigured ? 'signed-out' : 'unconfigured' })
  const running = useRef(false)
  const again = useRef(false)
  const pending = useLiveQuery(() => db.outbox.count(), []) ?? 0

  const run = useCallback(async () => {
    if (!auth.syncConfigured) return
    if (running.current) {
      again.current = true
      return
    }
    running.current = true
    try {
      do {
        again.current = false
        setState((s) => (s.status === 'signed-out' ? s : { ...s, status: 'syncing' }))
        if (!(await syncWithRetry())) {
          setState({ status: 'signed-out' })
          if (readMode() === 'google') setMode(null)
          return
        }
        setState({ status: 'synced', lastSynced: Date.now() })
        setMode('google')
        if (!profileFetched.current) {
          profileFetched.current = true
          const token = await auth.getToken()
          if (token)
            fetchProfile(token)
              .then((p) => {
                setProfile(p)
                writeProfile(p)
              })
              .catch(() => (profileFetched.current = false))
        }
      } while (again.current)
    } catch (e) {
      setState((s) => ({ ...s, status: 'error', error: e instanceof Error ? e.message : String(e) }))
    } finally {
      running.current = false
    }
  }, [setMode])

  useEffect(() => {
    run()
    const interval = setInterval(run, 5 * 60_000)
    window.addEventListener('focus', run)
    return () => {
      clearInterval(interval)
      window.removeEventListener('focus', run)
    }
  }, [run])

  useEffect(() => {
    if (!pending) return
    const t = setTimeout(run, 2000)
    return () => clearTimeout(t)
  }, [pending, run])

  const signIn = async () => {
    setState({ status: 'signing-in' })
    try {
      await auth.signIn()
      await resetSync()
      await seedOutbox(true)
      await run()
    } catch (e) {
      setState({ status: 'error', error: e instanceof Error ? e.message : String(e) })
    }
  }

  const signOut = async () => {
    await auth.signOut()
    await clearLocalData()
    setProfile(null)
    writeProfile(null)
    profileFetched.current = false
    setState({ status: 'signed-out' })
    setMode(null)
  }

  return { state, pending, profile, mode, continueLocally: () => setMode('local'), signIn, signOut, syncNow: run }
}
