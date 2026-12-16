import { useEffect, useState } from 'react'
import { db } from '../db'
import type { Profile } from '../sync/drive'
import type { useSync } from '../sync/useSync'
import { ConfirmDialog } from './ConfirmDialog'
import { Icon } from './Icon'
import { ContextMenu } from './Menu'

function ago(ms: number): string {
  const s = Math.round((Date.now() - ms) / 1000)
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  return m < 60 ? `${m}m ago` : `${Math.round(m / 60)}h ago`
}

function Avatar({ profile, size }: { profile: Profile | null; size: number }) {
  const [broken, setBroken] = useState(false)
  const initials = (profile?.name ?? 'S')
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {profile?.photo && !broken ? (
        <img src={profile.photo} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : (
        initials
      )}
    </span>
  )
}

interface Props {
  sync: ReturnType<typeof useSync>
  onTheme: () => void
  onShortcut?: () => void
  onReporting: () => void
  onImport: () => void
}

export function ProfileMenu({ sync, onTheme, onShortcut, onReporting, onImport }: Props) {
  const { state, pending, profile, signIn, signOut, syncNow } = sync
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const [signingOut, setSigningOut] = useState<{ unsynced: number } | null>(null)

  const confirmSignOut = async () => {
    if (!signingOut?.unsynced) {
      await syncNow()
      const unsynced = await db.outbox.count()
      if (unsynced) return setSigningOut({ unsynced })
    }
    setSigningOut(null)
    await signOut()
  }
  const [, rerender] = useState(0)

  useEffect(() => {
    const t = setInterval(() => rerender((n) => n + 1), 30_000)
    return () => clearInterval(t)
  }, [])

  const signedIn = state.status !== 'signed-out' && state.status !== 'signing-in' && state.status !== 'unconfigured'
  const shown = signedIn ? profile : null
  const syncLabel =
    state.status === 'syncing'
      ? 'Syncing…'
      : state.status === 'error'
        ? 'Failed'
        : pending
          ? `${pending} pending`
          : state.lastSynced
            ? ago(state.lastSynced)
            : ''

  return (
    <>
      <button
        className="profile-btn"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setPos({ x: r.left, y: r.bottom + 4 })
        }}
      >
        <span className="avatar-wrap">
          <Avatar profile={shown} size={26} />
          {state.status === 'error' && <span className="avatar-dot" />}
        </span>
        <span className="profile-name">{shown ? shown.name.split(' ')[0] : 'Stash'}</span>
        <Icon name="chevronDown" size={16} />
      </button>
      {pos && (
        <ContextMenu x={pos.x} y={pos.y} onClose={() => setPos(null)}>
          {(close) => {
            const run = (fn: () => unknown) => () => {
              close()
              fn()
            }
            return (
              <div className="profile-menu">
                <div className="profile-head">
                  <Avatar profile={shown} size={36} />
                  <div className="profile-id">
                    {shown ? (
                      <>
                        <strong>{shown.name}</strong>
                        <span className="muted">{shown.email}</span>
                      </>
                    ) : (
                      <>
                        <strong>Not syncing</strong>
                        <span className="muted">
                          {state.status === 'unconfigured' ? 'No Google client configured' : 'Tasks stay on this device'}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                {shown && (
                  <div className="profile-note">
                    <Icon name="cloud" size={16} />
                    Syncing to this account's Google Drive
                  </div>
                )}
                <hr />
                <button className="menu-item" onClick={run(onTheme)}>
                  <span>
                    <span className="mi-icon">
                      <Icon name="theme" size={18} />
                    </span>
                    Theme
                  </span>
                </button>
                {onShortcut && (
                  <button className="menu-item" onClick={run(onShortcut)}>
                    <span>
                      <span className="mi-icon">
                        <Icon name="keyboard" size={18} />
                      </span>
                      Quick Add shortcut
                    </span>
                  </button>
                )}
                <button className="menu-item" onClick={run(onReporting)}>
                  <span>
                    <span className="mi-icon">
                      <Icon name="reporting" size={18} />
                    </span>
                    Reporting
                  </span>
                </button>
                <button className="menu-item" onClick={run(onImport)}>
                  <span>
                    <span className="mi-icon">
                      <Icon name="download" size={18} />
                    </span>
                    Import from Todoist
                  </span>
                </button>
                {signedIn && (
                  <>
                    <hr />
                    <button className="menu-item" title={state.error} disabled={state.status === 'syncing'} onClick={syncNow}>
                      <span>
                        <span className="mi-icon">
                          <Icon name="sync" size={18} />
                        </span>
                        Sync
                      </span>
                      <span className={state.status === 'error' ? 'menu-hint error' : 'menu-hint'}>{syncLabel}</span>
                    </button>
                  </>
                )}
                <hr />
                {signedIn ? (
                  <button className="menu-item" onClick={run(() => setSigningOut({ unsynced: 0 }))}>
                    <span>
                      <span className="mi-icon">
                        <Icon name="logout" size={18} />
                      </span>
                      Sign out
                    </span>
                  </button>
                ) : (
                  state.status !== 'unconfigured' && (
                    <button className="menu-item" disabled={state.status === 'signing-in'} onClick={signIn}>
                      <span>
                        <span className="mi-icon">
                          <Icon name="login" size={18} />
                        </span>
                        {state.status === 'signing-in' ? 'Waiting for browser…' : 'Sign in with Google'}
                      </span>
                    </button>
                  )
                )}
              </div>
            )
          }}
        </ContextMenu>
      )}
      {signingOut && (
        <ConfirmDialog
          title="Sign out?"
          confirmLabel={signingOut.unsynced ? 'Sign out anyway' : 'Sign out'}
          onCancel={() => setSigningOut(null)}
          onConfirm={confirmSignOut}
        >
          {signingOut.unsynced
            ? `${signingOut.unsynced} ${signingOut.unsynced === 1 ? 'change' : 'changes'} couldn't be synced and will be lost.`
            : 'Your tasks will be removed from this device. They stay in your Google Drive and come back when you sign in again.'}
        </ConfirmDialog>
      )}
    </>
  )
}
