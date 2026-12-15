import { useState } from 'react'
import type { useSync } from '../sync/useSync'

export function Welcome({ sync }: { sync: ReturnType<typeof useSync> }) {
  const { state, signIn, continueLocally } = sync
  const [tried, setTried] = useState(false)
  const [failed] = useState(() => new URLSearchParams(location.search).get('signin') === 'failed')
  const waiting = state.status === 'signing-in' || state.status === 'syncing'
  const start = () => {
    setTried(true)
    signIn()
  }

  return (
    <div className="welcome">
      <div className="welcome-card">
        <img src="/logo.svg" alt="" width="72" height="72" />
        <h1>Welcome to Stash</h1>
        <p className="muted">
          Your tasks, synced through your own Google Drive. No Stash account, and your tasks never pass through Stash servers.
        </p>
        <button className="primary welcome-btn" disabled={waiting} onClick={start}>
          {state.status === 'syncing' ? 'Loading your tasks…' : waiting ? 'Waiting for your browser…' : 'Continue with Google'}
        </button>
        {state.status === 'signing-in' && (
          <button className="link" onClick={start}>
            Browser didn't open? Try again
          </button>
        )}
        {tried && state.status === 'error' && <p className="hint error">{state.error}</p>}
        {failed && !tried && <p className="hint error">Google sign-in didn't complete. Try again.</p>}
        <p className="welcome-note">Stash can only see its own hidden app folder in your Drive, not your other files.</p>
        <button className="link" onClick={continueLocally}>
          Use without syncing
        </button>
      </div>
    </div>
  )
}
