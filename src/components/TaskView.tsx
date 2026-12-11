import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { db, type Project, type Task } from '../db'
import { colorHex } from '../lib/colors'
import type { Priority } from '../lib/parse'
import { deleteTask, updateTask } from '../store'
import { ConfirmDialog } from './ConfirmDialog'
import { DatePicker } from './DatePicker'
import { Menu } from './Menu'
import { Icon } from './Icon'

interface Props {
  taskId: string
  projects: Project[]
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  onToggle: (task: Task) => void
}

const PRIORITY_LABEL: Record<Priority, string> = { 1: 'Priority 1', 2: 'Priority 2', 3: 'Priority 3', 4: 'Priority 4' }

export function TaskView({ taskId, projects, onClose, onPrev, onNext, onToggle }: Props) {
  const task = useLiveQuery(() => db.tasks.get(taskId), [taskId])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const descRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!task) return
    setTitle(task.title)
    setDescription(task.description ?? '')
  }, [task?.id, task?.title, task?.description])

  useEffect(() => {
    const el = descRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [description])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, .menu')) return
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowUp' && onPrev) onPrev()
      else if (e.key === 'ArrowDown' && onNext) onNext()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, onPrev, onNext])

  if (!task) return null

  const project = projects.find((p) => p.id === task.projectId)
  const saveTitle = () => {
    const t = title.trim()
    if (t && t !== task.title) updateTask(task.id, { title: t })
    else setTitle(task.title)
  }
  const saveDescription = () => {
    if (description.trim() !== (task.description ?? '')) updateTask(task.id, { description: description.trim() })
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="task-view">
        <div className="tv-header">
          <span className="tv-crumb">
            <span style={{ color: colorHex(project?.color) }}>
              <Icon name={project ? 'hash' : 'inbox'} size={16} />
            </span>{' '}
            {project?.name ?? 'Inbox'}
          </span>
          <span className="spacer" />
          <button className="icon-btn" title="Previous task" disabled={!onPrev} onClick={onPrev}>
            <Icon name="chevronUp" size={18} />
          </button>
          <button className="icon-btn" title="Next task" disabled={!onNext} onClick={onNext}>
            <Icon name="chevronDown" size={18} />
          </button>
          <Menu label={<Icon name="more" size={18} />} title="More actions">
            {(close) => (
              <button
                className="menu-item danger"
                onClick={() => {
                  close()
                  setConfirmDelete(true)
                }}
              >
                Delete task
              </button>
            )}
          </Menu>
          <button className="icon-btn" title="Close" onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="tv-body">
          <div className="tv-main">
            <div className="tv-title-row">
              <button
                className={`check p${task.priority}${task.completed ? ' checked' : ''}`}
                aria-label={task.completed ? 'Mark incomplete' : 'Complete'}
                onClick={() => onToggle(task)}
              />
              <textarea
                className={task.completed ? 'tv-title done' : 'tv-title'}
                rows={1}
                value={title}
                onChange={(e) => setTitle(e.target.value.replace(/\n/g, ''))}
                onBlur={saveTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    e.currentTarget.blur()
                  } else if (e.key === 'Escape') {
                    setTitle(task.title)
                    e.currentTarget.blur()
                  }
                }}
              />
            </div>
            <textarea
              ref={descRef}
              className="tv-desc"
              rows={1}
              value={description}
              placeholder="Description"
              onChange={(e) => setDescription(e.target.value)}
              onBlur={saveDescription}
              onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.blur()}
            />
          </div>

          <aside className="tv-side">
            <div className="tv-field">
              <span className="tv-label">Project</span>
              <select
                className="field-select"
                value={task.projectId ?? ''}
                onChange={(e) => updateTask(task.id, { projectId: e.target.value || null })}
              >
                <option value="">Inbox</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="tv-field">
              <span className="tv-label">Date</span>
              <DatePicker
                value={{ due: task.due, time: task.dueTime, recurrence: task.recurrence }}
                onChange={(v) => updateTask(task.id, { due: v.due, dueTime: v.time, recurrence: v.recurrence })}
              />
            </div>
            <div className="tv-field">
              <span className="tv-label">Priority</span>
              <select
                className={`field-select prio-${task.priority}`}
                value={task.priority}
                onChange={(e) => updateTask(task.id, { priority: Number(e.target.value) as Priority })}
              >
                {([1, 2, 3, 4] as Priority[]).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABEL[p]}
                  </option>
                ))}
              </select>
            </div>
          </aside>
        </div>
      </div>

      {confirmDelete && (
        <ConfirmDialog
          title="Delete task?"
          confirmLabel="Delete"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            await deleteTask(task.id)
            onClose()
          }}
        >
          <strong>{task.title}</strong> will be permanently deleted.
        </ConfirmDialog>
      )}
    </div>
  )
}
