import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { db } from '../db'
import { formatDue } from '../lib/dates'
import { parseQuickAdd, type QuickAddResult } from '../lib/parse'
import { addTask } from '../store'

interface Props {
  defaultProjectId?: string | null
  focusSignal?: number
  onDone?: () => void
  onCancel: () => void
}

function highlight(text: string, tokens: QuickAddResult['tokens']): ReactNode[] {
  const lower = text.toLowerCase()
  const ranges: [number, number][] = []
  for (const t of tokens) {
    const needle = t.text.toLowerCase()
    let from = 0
    for (;;) {
      const at = lower.indexOf(needle, from)
      if (at < 0) break
      const end = at + needle.length
      if (!ranges.some(([s, e]) => at < e && end > s)) {
        ranges.push([at, end])
        break
      }
      from = at + 1
    }
  }
  ranges.sort((a, b) => a[0] - b[0])
  const out: ReactNode[] = []
  let i = 0
  for (const [s, e] of ranges) {
    out.push(text.slice(i, s), <mark key={s}>{text.slice(s, e)}</mark>)
    i = e
  }
  out.push(text.slice(i))
  return out
}

export function QuickAddForm({ defaultProjectId = null, focusSignal = 0, onDone, onCancel }: Props) {
  const [text, setText] = useState('')
  const [datesOff, setDatesOff] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const mirrorRef = useRef<HTMLDivElement>(null)
  const projects = useLiveQuery(() => db.projects.where('deleted').equals(0).sortBy('order'), []) ?? []
  const parsed = useMemo(
    () => parseQuickAdd(text, projects.map((p) => p.name), new Date(), { dates: !datesOff }),
    [text, projects, datesOff],
  )

  useEffect(() => {
    setText('')
    setDatesOff(false)
    inputRef.current?.focus()
  }, [focusSignal])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!parsed.title) return
    await addTask(parsed, defaultProjectId)
    setText('')
    setDatesOff(false)
    onDone?.()
  }

  const lower = parsed.projectName?.toLowerCase()
  const isNew = lower !== undefined && !projects.some((p) => p.name.toLowerCase() === lower)
  const projectLabel = parsed.projectName ?? projects.find((p) => p.id === defaultProjectId)?.name ?? 'Inbox'

  return (
    <form
      className="quick-add"
      onSubmit={submit}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          onCancel()
        }
      }}
    >
      <div className="qa-input">
        <div className="qa-mirror" ref={mirrorRef} aria-hidden>
          {highlight(text, parsed.tokens)}
        </div>
        <input
          ref={inputRef}
          autoFocus
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            if (!e.target.value) setDatesOff(false)
          }}
          onScroll={(e) => mirrorRef.current && (mirrorRef.current.scrollLeft = e.currentTarget.scrollLeft)}
          placeholder="e.g. Pay rent every 1st #Home p1"
          spellCheck={false}
        />
      </div>
      <div className="qa-meta">
        {parsed.due && (
          <span className="chip date">
            {parsed.recurrence ? '↻ ' : ''}
            {formatDue(parsed.due, parsed.time)}
            <button type="button" className="chip-x" aria-label="Remove date" onClick={() => setDatesOff(true)}>
              ✕
            </button>
          </span>
        )}
        <span className="chip">
          <span className="muted">#</span> {projectLabel}
          {isNew && <span className="muted"> (new)</span>}
        </span>
        {parsed.priority < 4 && <span className={`chip prio p${parsed.priority}`}>P{parsed.priority}</span>}
        <span className="spacer" />
        <button type="button" className="qa-close" aria-label="Close" onClick={onCancel}>
          ✕
        </button>
        <button type="submit" className="qa-submit" aria-label="Add task" disabled={!parsed.title}>
          ↑
        </button>
      </div>
    </form>
  )
}
