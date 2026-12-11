import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { db } from '../db'
import { formatDue, type DateStr } from '../lib/dates'
import { parseQuickAdd, type QuickAddResult } from '../lib/parse'
import { addTask } from '../store'
import { DatePanel, type DueValue } from './DatePanel'
import { Menu } from './Menu'
import { ProjectPicker } from './ProjectPicker'
import { Icon } from './Icon'

interface Props {
  defaultProjectId?: string | null
  defaultDue?: DateStr | null
  order?: number
  variant?: 'popup' | 'inline'
  focusSignal?: number
  onDone?: () => void
  onCancel: () => void
}

function strip(text: string, tokens: QuickAddResult['tokens'], kind: QuickAddResult['tokens'][number]['kind']) {
  let out = text
  for (const t of tokens) {
    if (t.kind !== kind) continue
    const at = out.toLowerCase().indexOf(t.text.toLowerCase())
    if (at >= 0) out = out.slice(0, at) + out.slice(at + t.text.length)
  }
  return out.replace(/\s+/g, ' ').trimStart()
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

export function QuickAddForm({
  defaultProjectId = null,
  defaultDue = null,
  order,
  variant = 'popup',
  focusSignal = 0,
  onDone,
  onCancel,
}: Props) {
  const [text, setText] = useState('')
  const [datesOff, setDatesOff] = useState(false)
  const [pickedProject, setPickedProject] = useState<string | null | undefined>(undefined)
  const [pickedDue, setPickedDue] = useState<DueValue | undefined>(undefined)
  const inputRef = useRef<HTMLInputElement>(null)
  const mirrorRef = useRef<HTMLDivElement>(null)
  const projects = useLiveQuery(() => db.projects.where('deleted').equals(0).sortBy('order'), []) ?? []
  const parsed = useMemo(() => {
    const p = parseQuickAdd(
      text,
      projects.map((p) => p.name),
      new Date(),
      { dates: !datesOff },
    )
    if (p.due || datesOff) return p
    if (pickedDue) return { ...p, due: pickedDue.due, time: pickedDue.time, recurrence: pickedDue.recurrence }
    return defaultDue ? { ...p, due: defaultDue } : p
  }, [text, projects, datesOff, defaultDue, pickedDue])
  const projectId = pickedProject !== undefined ? pickedProject : defaultProjectId

  const reset = () => {
    setText('')
    setDatesOff(false)
    setPickedProject(undefined)
    setPickedDue(undefined)
  }

  useEffect(() => {
    reset()
    inputRef.current?.focus()
  }, [focusSignal])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!parsed.title) return
    await addTask(parsed, projectId, order)
    reset()
    onDone?.()
  }

  const lower = parsed.projectName?.toLowerCase()
  const isNew = lower !== undefined && !projects.some((p) => p.name.toLowerCase() === lower)
  const projectLabel = parsed.projectName ?? projects.find((p) => p.id === projectId)?.name ?? 'Inbox'

  return (
    <form
      className={variant === 'inline' ? 'quick-add inline' : 'quick-add'}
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
        <span className={parsed.due ? 'chip date' : 'chip'}>
          <Menu
            className="chip-btn"
            align="left"
            label={
              <>
                <Icon name="calendar" size={16} />
                {parsed.due ? formatDue(parsed.due, parsed.time) : 'Date'}
                {parsed.recurrence && <Icon name="repeat" size={14} />}
              </>
            }
          >
            {(close) => (
              <DatePanel
                value={{ due: parsed.due, time: parsed.time, recurrence: parsed.recurrence }}
                onChange={(v) => {
                  setText((t) => strip(t, parsed.tokens, 'date'))
                  setDatesOff(false)
                  setPickedDue(v)
                }}
                onClose={() => {
                  close()
                  inputRef.current?.focus()
                }}
              />
            )}
          </Menu>
          {parsed.due && (
            <button
              type="button"
              className="chip-x"
              aria-label="Remove date"
              onClick={() => {
                setDatesOff(true)
                setPickedDue(undefined)
              }}
            >
              <Icon name="close" size={14} />
            </button>
          )}
        </span>
        <span className="chip">
          <Menu
            className="chip-btn"
            align="left"
            label={
              <>
                <Icon name={projectId ? 'hash' : 'inbox'} size={16} /> {projectLabel}
                {isNew && <span className="muted"> (new)</span>}
              </>
            }
          >
            {(close) => (
              <ProjectPicker
                projects={projects.filter((p) => !p.archived)}
                current={projectId}
                onPick={(id) => {
                  setText((t) => strip(t, parsed.tokens, 'project'))
                  setPickedProject(id)
                  close()
                  inputRef.current?.focus()
                }}
              />
            )}
          </Menu>
        </span>
        {parsed.priority < 4 && <span className={`chip prio p${parsed.priority}`}>P{parsed.priority}</span>}
        <span className="spacer" />
        {variant === 'inline' ? (
          <>
            <button type="button" onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" className="primary" disabled={!parsed.title}>
              Add task
            </button>
          </>
        ) : (
          <>
            <button type="button" className="qa-close" aria-label="Close" onClick={onCancel}>
              <Icon name="close" size={14} />
            </button>
            <button type="submit" className="qa-submit" aria-label="Add task" disabled={!parsed.title}>
              ↑
            </button>
          </>
        )}
      </div>
    </form>
  )
}
