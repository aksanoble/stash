import { useState, type FormEvent } from 'react'
import type { Filter, Task } from '../db'
import { COLORS } from '../lib/colors'
import { formatDue } from '../lib/dates'
import { applyFilter, type FilterContext } from '../lib/filter'
import type { FilterFields } from '../store'

interface Props {
  filter?: Filter
  tasks: Task[]
  ctx: FilterContext
  onSave: (f: FilterFields) => void
  onCancel: () => void
}

export function FilterDialog({ filter, tasks, ctx, onSave, onCancel }: Props) {
  const [name, setName] = useState(filter?.name ?? '')
  const [description, setDescription] = useState(filter?.description ?? '')
  const [color, setColor] = useState(filter?.color ?? 'charcoal')
  const [favorite, setFavorite] = useState<0 | 1>(filter?.favorite ?? 0)
  const [query, setQuery] = useState(filter?.query ?? '')
  const result = query.trim() ? applyFilter(query, tasks, ctx) : null
  const valid = !!name.trim() && !!result?.lists

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (valid) onSave({ name: name.trim(), description: description.trim(), color, favorite, query: query.trim() })
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="dialog filter-dialog" onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && onCancel()}>
        <h3>{filter ? 'Edit filter' : 'Add filter'}</h3>
        <label>
          Name
          <span className="field-count">
            <input autoFocus value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
            <span className="muted">{name.length}/60</span>
          </span>
        </label>
        {filter && (
          <label>
            Description
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Add a description" />
          </label>
        )}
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
        <label className="toggle-label">
          <input type="checkbox" className="toggle" checked={!!favorite} onChange={(e) => setFavorite(e.target.checked ? 1 : 0)} />
          Add to favorites
        </label>
        <label>
          Query
          <textarea
            rows={2}
            value={query}
            maxLength={1024}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.shiftKey) return
              e.preventDefault()
              e.currentTarget.form?.requestSubmit()
            }}
            placeholder="e.g. (today | overdue) & #Work"
            spellCheck={false}
          />
          <span className="muted counter">{query.length}/1024</span>
        </label>
        {result && (
          <div className="filter-preview">
            <div className="tv-label">Preview</div>
            {!result.lists ? (
              <div className="hint error">{result.error}</div>
            ) : (
              result.lists.map((l, i, lists) => (
                <div key={i}>
                  {lists.length > 1 && <div className="preview-label">{l.label}</div>}
                  {l.tasks.slice(0, 5).map((t) => (
                    <div key={t.id} className="preview-row">
                      <span>{t.title}</span>
                      <span className="muted">
                        {t.due ? formatDue(t.due, t.dueTime) : ''} {ctx.projectName(t.projectId)}
                      </span>
                    </div>
                  ))}
                  <div className="muted preview-count">
                    {l.tasks.length === 0 ? 'No matching tasks' : l.tasks.length > 5 ? `+${l.tasks.length - 5} more` : ''}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
        <div className="dialog-actions">
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={!valid}>
            {filter ? 'Save' : 'Add'}
          </button>
        </div>
      </form>
    </div>
  )
}
