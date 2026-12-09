import { useState, type FormEvent } from 'react'
import type { Project, Task } from '../db'
import { formatDue } from '../lib/dates'
import { parseDue, type Priority } from '../lib/parse'
import { deleteTask, updateTask } from '../store'

interface Props {
  task: Task
  projects: Project[]
  onClose: () => void
}

const dueText = (t: Task) => (t.recurrence ? t.recurrence.text : t.due ? formatDue(t.due, t.dueTime) : '')

export function TaskEditor({ task, projects, onClose }: Props) {
  const [title, setTitle] = useState(task.title)
  const [due, setDue] = useState(dueText(task))
  const [projectId, setProjectId] = useState(task.projectId ?? '')
  const [priority, setPriority] = useState<Priority>(task.priority)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const dueChanged = due.trim() !== dueText(task)
  const parsed = dueChanged && due.trim() ? parseDue(due) : null

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const patch: Partial<Task> = { title: title.trim(), projectId: projectId || null, priority }
    if (dueChanged) {
      patch.due = parsed?.due ?? null
      patch.dueTime = parsed?.time ?? null
      patch.recurrence = parsed?.recurrence ?? null
    }
    await updateTask(task.id, patch)
    onClose()
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="editor" onSubmit={save} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <input className="editor-title" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        <label>
          Due
          <input value={due} onChange={(e) => setDue(e.target.value)} placeholder="tomorrow 5pm, every mon…" />
        </label>
        {dueChanged && (
          <div className="hint">
            {parsed?.due
              ? `${formatDue(parsed.due, parsed.time)}${parsed.recurrence ? ` · ↻ ${parsed.recurrence.text}` : ''}`
              : due.trim()
                ? 'Not recognized'
                : 'No date'}
          </div>
        )}
        <label>
          Project
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">Inbox</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Priority
          <select value={priority} onChange={(e) => setPriority(Number(e.target.value) as Priority)}>
            {[1, 2, 3, 4].map((p) => (
              <option key={p} value={p}>
                P{p}
              </option>
            ))}
          </select>
        </label>
        <div className="editor-actions">
          <button
            type="button"
            className="danger"
            onClick={async () => {
              if (!confirmDelete) return setConfirmDelete(true)
              await deleteTask(task.id)
              onClose()
            }}
          >
            {confirmDelete ? 'Confirm delete' : 'Delete'}
          </button>
          <span className="spacer" />
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary">
            Save
          </button>
        </div>
      </form>
    </div>
  )
}
