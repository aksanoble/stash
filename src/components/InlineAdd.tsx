import { useState } from 'react'
import type { DateStr } from '../lib/dates'
import { QuickAddForm } from './QuickAddForm'

interface Props {
  defaultProjectId?: string | null
  defaultDue?: DateStr | null
}

export function InlineAdd({ defaultProjectId = null, defaultDue = null }: Props) {
  const [open, setOpen] = useState(false)
  if (!open) {
    return (
      <button className="inline-add" onClick={() => setOpen(true)}>
        <span className="plus">+</span> Add task
      </button>
    )
  }
  return (
    <div className="inline-editor">
      <QuickAddForm
        variant="inline"
        defaultProjectId={defaultProjectId}
        defaultDue={defaultDue}
        onCancel={() => setOpen(false)}
      />
    </div>
  )
}
