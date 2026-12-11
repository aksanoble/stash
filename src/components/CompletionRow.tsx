import type { Completion } from '../db'
import { formatTime, timeStr } from '../lib/dates'

interface Props {
  completion: Completion
  projectName?: string
  showTime?: boolean
  onUncomplete?: () => void
}

export function CompletionRow({ completion, projectName, showTime, onUncomplete }: Props) {
  const at = new Date(completion.completedAt)
  return (
    <li className="task done">
      <button
        className="check checked"
        aria-label="Mark incomplete"
        disabled={!onUncomplete}
        title={onUncomplete ? 'Mark incomplete' : 'Recurring completions cannot be undone'}
        onClick={onUncomplete}
      />
      <div className="task-body static">
        <div className="task-title">{completion.title}</div>
        <div className="task-meta">
          <span>{showTime ? formatTime(timeStr(at.getHours(), at.getMinutes())) : ''}</span>
          {projectName && <span className="proj"># {projectName}</span>}
        </div>
      </div>
    </li>
  )
}
