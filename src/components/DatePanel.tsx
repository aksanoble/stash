import { useState } from 'react'
import { addDays, addMonths, formatDue, formatTime, fromDateStr, toDateStr, todayStr, type DateStr } from '../lib/dates'
import { parseDue } from '../lib/parse'
import { customRecurrence, firstOccurrence, repeatPresets, type Recurrence } from '../lib/recurrence'
import { Icon } from './Icon'

export interface DueValue {
  due: DateStr | null
  time: string | null
  recurrence: Recurrence | null
}

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const weekday = (d: DateStr) => WEEKDAY[fromDateStr(d).getDay()]

export function quickDates(today: DateStr) {
  const dow = fromDateStr(today).getDay()
  return (
    [
      { name: 'Today', icon: 'today', date: today, hint: weekday(today) },
      { name: 'Tomorrow', icon: 'sun', date: addDays(today, 1), hint: weekday(addDays(today, 1)) },
      { name: 'This weekend', icon: 'weekend', date: addDays(today, (6 - dow + 7) % 7), hint: 'Sat' },
      { name: 'Next week', icon: 'nextWeek', date: addDays(today, (8 - dow) % 7 || 7), hint: '' },
    ] as const
  ).map((q) => ({ ...q, hint: q.hint || `${weekday(q.date)} ${fromDateStr(q.date).getDate()} ${MONTH[fromDateStr(q.date).getMonth()]}` }))
}

function monthDays(month: DateStr): (DateStr | null)[] {
  const first = fromDateStr(month)
  const lead = (first.getDay() + 6) % 7
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  return [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => addDays(month, i))]
}

interface Props {
  value: DueValue
  onChange: (v: DueValue) => void
  onClose: () => void
}

export function DatePanel({ value, onChange, onClose }: Props) {
  const today = todayStr()
  const [text, setText] = useState('')
  const [month, setMonth] = useState(() => (value.due ?? today).slice(0, 8) + '01')
  const [panel, setPanel] = useState<'none' | 'time' | 'repeat' | 'custom'>('none')
  const [time, setTime] = useState(value.time ?? '')
  const parsed = text.trim() ? parseDue(text) : null

  const apply = (v: DueValue) => {
    onChange(v)
    onClose()
  }
  const pick = (date: DateStr) => apply({ ...value, due: date })
  const repeat = (rec: Recurrence) => {
    const start = value.due ?? today
    apply({ ...value, due: firstOccurrence(rec, start) ?? start, recurrence: rec })
  }

  return (
    <div className="date-panel">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (parsed?.due) apply({ due: parsed.due, time: parsed.time, recurrence: parsed.recurrence })
        }}
      >
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            value.due ? `${formatDue(value.due, value.time)}${value.recurrence ? ` · ${value.recurrence.text}` : ''}` : 'Type a date'
          }
        />
      </form>
      {text.trim() && (
        <div className="hint">
          {parsed?.due
            ? `${formatDue(parsed.due, parsed.time)}${parsed.recurrence ? ` · ↻ ${parsed.recurrence.text}` : ''}`
            : 'Not recognized'}
        </div>
      )}

      {quickDates(today).map((q) => (
        <button key={q.name} type="button" className="menu-item" onClick={() => pick(q.date)}>
          <span>
            <span className={`mi-icon qd-${q.icon}`}>
              <Icon name={q.icon} size={18} />
            </span>
            {q.name}
          </span>
          <span className="muted">{q.hint}</span>
        </button>
      ))}
      <button type="button" className="menu-item" onClick={() => apply({ due: null, time: null, recurrence: null })}>
        <span>
          <span className="mi-icon">
            <Icon name="close" size={18} />
          </span>
          No date
        </span>
      </button>

      <div className="cal">
        <div className="cal-head">
          <strong>
            {MONTH[fromDateStr(month).getMonth()]} {fromDateStr(month).getFullYear()}
          </strong>
          <span className="spacer" />
          <button
            type="button"
            className="icon-btn"
            disabled={month <= today.slice(0, 8) + '01'}
            onClick={() => setMonth(addMonths(month, -1))}
          >
            ‹
          </button>
          <button type="button" className="icon-btn" onClick={() => setMonth(today.slice(0, 8) + '01')}>
            ○
          </button>
          <button type="button" className="icon-btn" onClick={() => setMonth(addMonths(month, 1))}>
            ›
          </button>
        </div>
        <div className="cal-grid">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <span key={i} className="cal-dow">
              {d}
            </span>
          ))}
          {monthDays(month).map((d, i) =>
            d ? (
              <button
                key={d}
                type="button"
                disabled={d < today}
                className={`cal-day${d === today ? ' today' : ''}${d === value.due ? ' selected' : ''}`}
                onClick={() => pick(d)}
              >
                {fromDateStr(d).getDate()}
              </button>
            ) : (
              <span key={`pad${i}`} />
            ),
          )}
        </div>
      </div>

      <div className="dp-actions">
        <button type="button" className={panel === 'time' ? 'active' : ''} onClick={() => setPanel(panel === 'time' ? 'none' : 'time')}>
          <Icon name="clock" size={16} /> {value.time ? formatTime(value.time) : 'Time'}
        </button>
        <button
          type="button"
          className={panel === 'repeat' ? 'active' : ''}
          onClick={() => setPanel(panel === 'repeat' ? 'none' : 'repeat')}
        >
          <Icon name="repeat" size={16} /> {value.recurrence ? value.recurrence.text : 'Repeat'}
        </button>
      </div>

      {panel === 'time' && (
        <form
          className="dp-sub"
          onSubmit={(e) => {
            e.preventDefault()
            apply({ ...value, due: value.due ?? today, time: time || null })
          }}
        >
          <label className="dp-row">
            <span>Time</span>
            <input type="time" autoFocus value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
          <div className="dialog-actions">
            {value.time && (
              <button type="button" onClick={() => apply({ ...value, time: null })}>
                Remove
              </button>
            )}
            <span className="spacer" />
            <button type="button" onClick={() => setPanel('none')}>
              Cancel
            </button>
            <button type="submit" className="primary">
              Save
            </button>
          </div>
        </form>
      )}

      {panel === 'repeat' && (
        <div className="dp-sub">
          {repeatPresets(value.due ?? today).map((p) => (
            <button key={p.label} type="button" className="menu-item" onClick={() => repeat(p.rec)}>
              {p.label}
            </button>
          ))}
          <button type="button" className="menu-item" onClick={() => setPanel('custom')}>
            Custom…
          </button>
          {value.recurrence && (
            <button type="button" className="menu-item danger" onClick={() => apply({ ...value, recurrence: null })}>
              Don't repeat
            </button>
          )}
        </div>
      )}

      {panel === 'custom' && <CustomRepeat value={value.recurrence} onCancel={() => setPanel('none')} onSave={repeat} />}
    </div>
  )
}

interface CustomProps {
  value: Recurrence | null
  onCancel: () => void
  onSave: (rec: Recurrence) => void
}

function CustomRepeat({ value, onCancel, onSave }: CustomProps) {
  const [fromCompletion, setFromCompletion] = useState(value?.fromCompletion ?? false)
  const [interval, setEvery] = useState(value?.interval ?? 1)
  const [freq, setFreq] = useState<Recurrence['freq']>(value?.freq ?? 'daily')
  const [until, setUntil] = useState<DateStr | null>(value?.until ?? null)

  return (
    <div className="overlay">
      <form
        className="dialog small"
        onSubmit={(e) => {
          e.preventDefault()
          onSave(customRecurrence(freq, Math.max(1, interval), fromCompletion, until))
        }}
      >
        <h3>Custom repeat</h3>
        <div className="cr-label">Based on</div>
        <label className="check-label">
          <input type="radio" checked={!fromCompletion} onChange={() => setFromCompletion(false)} /> Scheduled date
        </label>
        <label className="check-label">
          <input type="radio" checked={fromCompletion} onChange={() => setFromCompletion(true)} /> Completed date
        </label>
        <div className="cr-label">Every</div>
        <div className="cr-row">
          <input type="number" min={1} value={interval} onChange={(e) => setEvery(Number(e.target.value))} />
          <select className="field-select" value={freq} onChange={(e) => setFreq(e.target.value as Recurrence['freq'])}>
            {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((f) => (
              <option key={f} value={f}>
                {{ daily: 'Day', weekly: 'Week', monthly: 'Month', yearly: 'Year' }[f]}
              </option>
            ))}
          </select>
        </div>
        <div className="cr-label">Ends</div>
        <label className="check-label">
          <input type="radio" checked={!until} onChange={() => setUntil(null)} /> Never
        </label>
        <label className="check-label">
          <input type="radio" checked={!!until} onChange={() => setUntil(until ?? toDateStr(new Date(Date.now() + 30 * 864e5)))} /> On date
          (inclusive)
          {until && <input type="date" value={until} onChange={(e) => e.target.value && setUntil(e.target.value)} />}
        </label>
        <div className="dialog-actions">
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="primary">
            Save
          </button>
        </div>
      </form>
    </div>
  )
}
