import { useState, type FormEvent } from 'react'
import type { Project } from '../db'
import { COLORS } from '../lib/colors'

interface Props {
  project?: Project
  onSave: (name: string, color: string) => void
  onCancel: () => void
}

export function ProjectDialog({ project, onSave, onCancel }: Props) {
  const [name, setName] = useState(project?.name ?? '')
  const [color, setColor] = useState(project?.color ?? 'charcoal')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (name.trim()) onSave(name.trim(), color)
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="dialog" onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
        <h3>{project ? 'Edit project' : 'Add project'}</h3>
        <label>
          Name
          <input autoFocus value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Color
          <div className="swatches">
            {COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                title={c.name}
                aria-label={c.name}
                className={c.key === color ? 'swatch selected' : 'swatch'}
                style={{ background: c.hex }}
                onClick={() => setColor(c.key)}
              />
            ))}
          </div>
        </label>
        <div className="dialog-actions">
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={!name.trim()}>
            {project ? 'Save' : 'Add'}
          </button>
        </div>
      </form>
    </div>
  )
}
