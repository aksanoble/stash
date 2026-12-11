import { useState } from 'react'
import type { Project } from '../db'
import { colorHex } from '../lib/colors'

interface Props {
  projects: Project[]
  current: string | null
  onPick: (projectId: string | null) => void
}

export function ProjectPicker({ projects, current, onPick }: Props) {
  const [q, setQ] = useState('')
  const match = (name: string) => name.toLowerCase().includes(q.trim().toLowerCase())
  const options = [{ id: null, name: 'Inbox', color: undefined }, ...projects].filter((p) => match(p.name))

  return (
    <div className="project-picker">
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a project name" />
      {options.map((p) => (
        <button key={p.id ?? 'inbox'} type="button" className="menu-item" onClick={() => onPick(p.id)}>
          <span>
            <span className="hash" style={{ color: p.id ? colorHex(p.color) : undefined }}>
              {p.id ? '#' : '▭'}
            </span>
            {p.name}
          </span>
          {p.id === current && <span>✓</span>}
        </button>
      ))}
      {!options.length && <div className="hint">No projects found</div>}
    </div>
  )
}
