import { useState, type FormEvent } from 'react'
import type { Project, Task } from '../db'
import { addDays, formatDue, todayStr, type DateStr } from '../lib/dates'
import { updateTask } from '../store'
import { DatePanel } from './DatePanel'
import { Icon } from './Icon'
import { ContextMenu, Menu } from './Menu'
import { TaskMenu, type TaskActions } from './TaskMenu'

interface Props extends Omit<TaskActions, 'onEdit'> {
  task: Task
  project?: { name: string; color: string }
  projects: Project[]
  onOpen: (task: Task) => void
  onToggle: (task: Task) => void
  readOnly?: boolean
}

function dueClass(due: DateStr): string {
  const today = todayStr()
  if (due < today) return 'due overdue'
  if (due === today) return 'due today'
  if (due === addDays(today, 1)) return 'due tomorrow'
  return due <= addDays(today, 6) ? 'due week' : 'due'
}

export function TaskItem({ task, project, projects, onOpen, onToggle, readOnly, ...actions }: Props) {
  const [editing, setEditing] = useState(false)
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null)
  const menuProps = { task, projects, onEdit: () => setEditing(true), ...actions }

  if (editing) return <TaskEditRow task={task} onClose={() => setEditing(false)} />

  return (
    <li
      className={task.completed ? 'task done' : 'task'}
      onContextMenu={(e) => {
        if (readOnly) return
        e.preventDefault()
        setCtx({ x: e.clientX, y: e.clientY })
      }}
    >
      <button
        className={`check p${task.priority}${task.completed ? ' checked' : ''}`}
        aria-label={task.completed ? 'Mark incomplete' : 'Complete'}
        disabled={readOnly}
        onClick={() => onToggle(task)}
      />
      <div className={readOnly ? 'task-body static' : 'task-body'} onClick={() => !readOnly && onOpen(task)}>
        <div className="task-title">{task.title}</div>
        {task.description && <div className="task-desc">{task.description}</div>}
        {(task.due || project) && (
          <div className="task-meta">
            {task.due && !task.completed ? (
              <span className={dueClass(task.due)}>
                <Icon name="calendar" size={14} />
                {formatDue(task.due, task.dueTime)}
                {task.recurrence && <Icon name="repeat" size={14} />}
              </span>
            ) : (
              <span />
            )}
            {project && (
              <span className="proj">
                {project.name}
                <span style={{ color: project.color }}>
                  <Icon name={project.name === 'Inbox' ? 'inbox' : 'hash'} size={14} />
                </span>
              </span>
            )}
          </div>
        )}
      </div>
      {!task.completed && !readOnly && (
        <div className="task-actions">
          <button className="icon-btn" title="Edit" onClick={() => setEditing(true)}>
            <Icon name="edit" size={18} />
          </button>
          <Menu label={<Icon name="calendar" size={18} />} title="Set due date">
            {(close) => (
              <DatePanel
                value={{ due: task.due, time: task.dueTime, recurrence: task.recurrence }}
                onChange={(v) => updateTask(task.id, { due: v.due, dueTime: v.time, recurrence: v.recurrence })}
                onClose={close}
              />
            )}
          </Menu>
          <Menu label={<Icon name="more" size={18} />} title="More actions">
            {(close) => <TaskMenu {...menuProps} close={close} />}
          </Menu>
        </div>
      )}
      {ctx && (
        <ContextMenu x={ctx.x} y={ctx.y} onClose={() => setCtx(null)}>
          {(close) => <TaskMenu {...menuProps} close={close} />}
        </ContextMenu>
      )}
    </li>
  )
}

function TaskEditRow({ task, onClose }: { task: Task; onClose: () => void }) {
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description ?? '')

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    await updateTask(task.id, { title: title.trim(), description: description.trim() })
    onClose()
  }

  return (
    <li className="inline-editor">
      <form
        className="quick-add inline"
        onSubmit={save}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return
          e.preventDefault()
          onClose()
        }}
      >
        <input className="edit-title" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Task name" />
        <input className="edit-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" />
        <div className="qa-meta">
          <span className="spacer" />
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={!title.trim()}>
            Save
          </button>
        </div>
      </form>
    </li>
  )
}
