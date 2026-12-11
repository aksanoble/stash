import { useState } from 'react'
import type { Project, Task } from '../db'
import { formatDue, todayStr } from '../lib/dates'
import type { Priority } from '../lib/parse'
import { updateTask } from '../store'
import { DatePanel, quickDates } from './DatePanel'
import { ProjectPicker } from './ProjectPicker'

export interface TaskActions {
  onEdit: (task: Task) => void
  onInsert: (task: Task, where: 'above' | 'below') => void
  onDuplicate: (task: Task) => void
  onDelete: (task: Task) => void
}

interface Props extends TaskActions {
  task: Task
  projects: Project[]
  close: () => void
}

export function TaskMenu({ task, projects, close, onEdit, onInsert, onDuplicate, onDelete }: Props) {
  const [mode, setMode] = useState<'main' | 'date' | 'move'>('main')
  const value = { due: task.due, time: task.dueTime, recurrence: task.recurrence }
  const setDue = (v: typeof value) => updateTask(task.id, { due: v.due, dueTime: v.time, recurrence: v.recurrence })
  const run = (fn: () => unknown) => () => {
    close()
    fn()
  }

  if (mode === 'date') return <DatePanel value={value} onChange={setDue} onClose={close} />
  if (mode === 'move') {
    return <ProjectPicker projects={projects} current={task.projectId} onPick={(id) => run(() => updateTask(task.id, { projectId: id }))()} />
  }

  return (
    <div className="task-menu">
      <button className="menu-item" onClick={run(() => onInsert(task, 'above'))}>
        <span>
          <span className="mi-icon">↥</span>Add task above
        </span>
      </button>
      <button className="menu-item" onClick={run(() => onInsert(task, 'below'))}>
        <span>
          <span className="mi-icon">↧</span>Add task below
        </span>
      </button>
      <hr />
      <button className="menu-item" onClick={run(() => onEdit(task))}>
        <span>
          <span className="mi-icon">✎</span>Edit
        </span>
      </button>
      <hr />
      <div className="menu-label">Date</div>
      <div className="menu-icons">
        {quickDates(todayStr()).map((q) => (
          <button key={q.name} title={`${q.name} · ${q.hint}`} onClick={run(() => setDue({ ...value, due: q.date }))}>
            {q.icon}
          </button>
        ))}
        <button title="No date" onClick={run(() => setDue({ due: null, time: null, recurrence: null }))}>
          ⊘
        </button>
        <button title={task.due ? formatDue(task.due, task.dueTime) : 'More'} onClick={() => setMode('date')}>
          •••
        </button>
      </div>
      <div className="menu-label">Priority</div>
      <div className="menu-icons">
        {([1, 2, 3, 4] as Priority[]).map((p) => (
          <button
            key={p}
            title={`Priority ${p}`}
            className={`flag p${p}${task.priority === p ? ' on' : ''}`}
            onClick={run(() => updateTask(task.id, { priority: p }))}
          >
            {p === 4 ? '⚐' : '⚑'}
          </button>
        ))}
      </div>
      <hr />
      <button className="menu-item" onClick={() => setMode('move')}>
        <span>
          <span className="mi-icon">⇥</span>Move to…
        </span>
      </button>
      <button className="menu-item" onClick={run(() => onDuplicate(task))}>
        <span>
          <span className="mi-icon">⧉</span>Duplicate
        </span>
      </button>
      <button className="menu-item" onClick={run(() => navigator.clipboard.writeText(task.title))}>
        <span>
          <span className="mi-icon">⎘</span>Copy as text
        </span>
      </button>
      <hr />
      <button className="menu-item danger" onClick={run(() => onDelete(task))}>
        <span>
          <span className="mi-icon">🗑</span>Delete
        </span>
      </button>
    </div>
  )
}
