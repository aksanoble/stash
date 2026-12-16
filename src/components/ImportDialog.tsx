import { openUrl } from '@tauri-apps/plugin-opener'
import { useState, type FormEvent } from 'react'
import { fetchActive, TodoistClient, type ImportSummary } from '../import/todoist'
import { importTodoist } from '../store'
import { isDesktop } from '../sync/auth'
import { Icon } from './Icon'

const TOKEN_URL = 'https://app.todoist.com/app/settings/integrations/developer'

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [summary, setSummary] = useState<ImportSummary | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      setSummary(await importTodoist(await fetchActive(new TodoistClient(token.trim()))))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const openTokenPage = () => (isDesktop ? openUrl(TOKEN_URL) : window.open(TOKEN_URL, '_blank', 'noopener'))

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form className="dialog" onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}>
        <div className="dialog-head">
          <h3>Import from Todoist</h3>
          <button type="button" className="icon-btn" aria-label="Close" disabled={busy} onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </div>
        {summary ? (
          <>
            <p>
              Imported {count(summary.tasks, 'task')}, {count(summary.projects, 'project')} and {count(summary.filters, 'filter')}.
            </p>
            {summary.mergedProjects.length > 0 && (
              <p className="muted">Added to your existing projects: {summary.mergedProjects.join(', ')}.</p>
            )}
            {summary.unparsedRecurrence.length > 0 && (
              <p className="muted">
                These kept their next date, but Stash couldn't read how they repeat: {summary.unparsedRecurrence.join(', ')}.
              </p>
            )}
            <div className="dialog-actions">
              <button type="button" className="primary" autoFocus onClick={onClose}>
                Done
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="muted">
              Copies your Todoist projects, active tasks, recurring dates and filters into Stash. Stash only reads from Todoist
              and never changes your Todoist data.
            </p>
            <label>
              Todoist API token
              <input
                type="password"
                autoFocus
                autoComplete="off"
                spellCheck={false}
                value={token}
                disabled={busy}
                onChange={(e) => setToken(e.target.value)}
              />
            </label>
            <p className="muted">
              Find it in Todoist under Settings → Integrations → Developer.{' '}
              <button type="button" className="link" onClick={openTokenPage}>
                Open Todoist settings
              </button>
              <br />
              The token is used once for this import and isn't saved.
            </p>
            {error && <p className="hint error">{error}</p>}
            <div className="dialog-actions">
              <button type="button" disabled={busy} onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="primary" disabled={busy || !token.trim()}>
                {busy ? 'Importing…' : 'Import'}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  )
}
