import { formatDue } from '../lib/dates'
import { DatePanel, type DueValue } from './DatePanel'
import { Menu } from './Menu'

interface Props {
  value: DueValue
  onChange: (v: DueValue) => void
}

export function DatePicker({ value, onChange }: Props) {
  return (
    <Menu
      className={value.due ? 'field-btn date' : 'field-btn muted'}
      align="left"
      label={
        <>
          {value.due ? formatDue(value.due, value.time) : 'No date'}
          {value.recurrence && <span className="muted"> ↻</span>}
        </>
      }
    >
      {(close) => <DatePanel value={value} onChange={onChange} onClose={close} />}
    </Menu>
  )
}
