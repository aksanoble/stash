import { useState } from 'react'
import type { useSync } from '../sync/useSync'

export function Welcome({ sync }: { sync: ReturnType<typeof useSync> }) {
  const { state, signIn, continueLocally } = sync
  const [tried, setTried] = useState(false)
  const waiting = state.status === 'signing-in'
  const start = () => {
    setTried(true)
    signIn()
  }

  return (
    <div className="welcome">
      <div className="welcome-card">
        <img src="/logo.svg" alt="" width="72" height="72" />
        <h1>Welcome to Stash</h1>
        <p className="muted">Your tasks, synced through your own Google Drive. No Stash account and no Stash servers.</p>
        <button className="primary welcome-btn" disabled={waiting} onClick={start}>
          {waiting ? 'Waiting for your browser…' : 'Continue with Google'}
        </button>
        {waiting && (
          <button className="link" onClick={start}>
            Browser didn't open? Try again
          </button>
        )}
        {tried && state.status === 'error' && <p className="hint error">{state.error}</p>}
        <p className="welcome-note">Stash can only see its own hidden app folder in your Drive, not your other files.</p>
        <button className="link" onClick={continueLocally}>
          Use without syncing
        </button>
      </div>
    </div>
  )
}
