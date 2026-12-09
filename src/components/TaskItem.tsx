import type { Task } from '../db'
import { formatDue, todayStr } from '../lib/dates'
import { completeTask, uncompleteTask } from '../store'

interface Props {
  task: Task
  projectName?: string
  onOpen: (task: Task) => void
}

export function TaskItem({ task, projectName, onOpen }: Props) {
  const overdue = task.due !== null && task.due < todayStr()
  return (
    <li className="task">
      <button
        className={`check p${task.priority}`}
        aria-label={task.completed ? 'Mark incomplete' : 'Complete'}
        onClick={() => (task.completed ? uncompleteTask(task.id) : completeTask(task))}
      />
      <div className="task-body" onClick={() => onOpen(task)}>
        <div className="task-title">{task.title}</div>
        {(task.due || projectName) && (
          <div className="task-meta">
            {task.due && (
              <span className={overdue ? 'due overdue' : 'due'}>
                {formatDue(task.due, task.dueTime)}
                {task.recurrence && ' ↻'}
              </span>
            )}
            {projectName && <span className="proj"># {projectName}</span>}
          </div>
        )}
      </div>
    </li>
  )
}
