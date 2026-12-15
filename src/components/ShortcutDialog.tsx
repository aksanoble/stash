import { invoke } from '@tauri-apps/api/core'
import { useEffect, useState } from 'react'
import { DEFAULT_SHORTCUT, fromEvent, label } from '../lib/shortcut'
import { Icon } from './Icon'

function Keys({ shortcut }: { shortcut: string }) {
  return (
    <span className="keys">
      {label(shortcut).map((k, i) => (
        <kbd key={i}>{k}</kbd>
      ))}
    </span>
  )
}

export function ShortcutDialog({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState<string | null | undefined>(undefined)
  const [draft, setDraft] = useState<string | null>(null)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    invoke<string | null>('get_quick_add_shortcut').then(setCurrent)
  }, [])

  const save = async (shortcut: string | null) => {
    try {
      setCurrent(await invoke<string | null>('set_quick_add_shortcut', { shortcut }))
      setDraft(null)
      setError('')
    } catch (e) {
      setError(String(e))
    }
  }

  const record = (e: React.KeyboardEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.key === 'Escape') return setRecording(false)
    const shortcut = fromEvent(e.nativeEvent)
    if (!shortcut) return
    setDraft(shortcut)
    setRecording(false)
    setError('')
  }

  const shown = draft ?? current
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog shortcut-dialog" onKeyDown={(e) => !recording && e.key === 'Escape' && onClose()}>
        <div className="dialog-head">
          <h3>Quick Add shortcut</h3>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <p className="muted">Press this in any app to add a task without switching to Stash.</p>
        <button
          className={recording ? 'shortcut-field recording' : 'shortcut-field'}
          autoFocus
          onClick={() => setRecording(true)}
          onKeyDown={recording ? record : undefined}
          onBlur={() => setRecording(false)}
        >
          {recording ? 'Press the new shortcut…' : shown ? <Keys shortcut={shown} /> : current === null ? 'Off' : ''}
        </button>
        <p className="hint">Use Control, Option or Command with one other key.</p>
        {error && <p className="hint error">{error}</p>}
        <div className="dialog-actions">
          <button className="link" onClick={() => save(DEFAULT_SHORTCUT)}>
            Reset to default
          </button>
          {current !== null && (
            <button className="link" onClick={() => save(null)}>
              Turn off
            </button>
          )}
          <span className="spacer" />
          <button onClick={onClose}>Cancel</button>
          <button className="primary" disabled={!draft} onClick={() => save(draft)}>
            Save
          </button>
        </div>
      </div>
    </div>
  )
}
