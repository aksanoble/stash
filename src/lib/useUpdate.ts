import { invoke } from '@tauri-apps/api/core'
import { relaunch } from '@tauri-apps/plugin-process'
import { useEffect, useState } from 'react'
import { isDesktop } from '../sync/auth'

const EVERY = 6 * 60 * 60 * 1000

export function useUpdate() {
  const [ready, setReady] = useState<string | null>(null)

  useEffect(() => {
    if (!isDesktop || import.meta.env.DEV) return
    let busy = false
    let done = false
    const run = async () => {
      if (busy || done) return
      busy = true
      try {
        const version = await invoke<string | null>('install_update')
        if (version) {
          done = true
          setReady(version)
        }
      } catch (e) {
        console.warn('update check failed', e)
      }
      busy = false
    }
    run()
    const id = window.setInterval(run, EVERY)
    return () => window.clearInterval(id)
  }, [])

  return { ready, restart: relaunch }
}
