import { relaunch } from '@tauri-apps/plugin-process'
import { check } from '@tauri-apps/plugin-updater'
import { useEffect, useState } from 'react'
import { isDesktop } from '../sync/auth'

const EVERY = 6 * 60 * 60 * 1000

export function useUpdate() {
  const [ready, setReady] = useState<string | null>(null)

  useEffect(() => {
    if (!isDesktop || import.meta.env.DEV) return
    let busy = false
    const run = async () => {
      if (busy) return
      busy = true
      try {
        const update = await check()
        if (update) {
          await update.downloadAndInstall()
          setReady(update.version)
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
