import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useRef, useState } from 'react'
import { db } from '../db'
import * as auth from './auth'
import { AuthError } from './drive'
import { resetSync, seedOutbox, syncOnce } from './engine'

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

export function useSync() {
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
          return
        }
        setState({ status: 'synced', lastSynced: Date.now() })
      } while (again.current)
    } catch (e) {
      setState((s) => ({ ...s, status: 'error', error: e instanceof Error ? e.message : String(e) }))
    } finally {
      running.current = false
    }
  }, [])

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
    await resetSync()
    setState({ status: 'signed-out' })
  }

  return { state, pending, signIn, signOut, syncNow: run }
}
