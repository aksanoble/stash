import { useEffect, useState } from 'react'
import { useSync } from '../sync/useSync'
import { Icon } from './Icon'

function ago(ms: number): string {
  const s = Math.round((Date.now() - ms) / 1000)
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  return m < 60 ? `${m}m ago` : `${Math.round(m / 60)}h ago`
}

export function SyncStatus() {
  const { state, pending, signIn, signOut, syncNow } = useSync()
  const [, rerender] = useState(0)

  useEffect(() => {
    const t = setInterval(() => rerender((n) => n + 1), 30_000)
    return () => clearInterval(t)
  }, [])

  if (state.status === 'unconfigured') {
    return <div className="sync muted">Sync off: no Google client configured</div>
  }
  if (state.status === 'signed-out' || state.status === 'signing-in') {
    return (
      <div className="sync">
        <button onClick={signIn} disabled={state.status === 'signing-in'}>
          {state.status === 'signing-in' ? 'Waiting for browser…' : 'Sync with Google Drive'}
        </button>
      </div>
    )
  }

  const label =
    state.status === 'syncing'
      ? 'Syncing…'
      : state.status === 'error'
        ? 'Sync failed'
        : `Synced ${state.lastSynced ? ago(state.lastSynced) : ''}`

  return (
    <div className="sync">
      <span className={state.status === 'error' ? 'sync-label error' : 'sync-label'} title={state.error}>
        {label}
        {pending > 0 && state.status !== 'syncing' ? ` · ${pending} pending` : ''}
      </span>
      <button className="link" onClick={syncNow} disabled={state.status === 'syncing'} title="Sync now">
        <Icon name="sync" size={16} />
      </button>
      <button className="link" onClick={signOut}>
        Sign out
      </button>
    </div>
  )
}
