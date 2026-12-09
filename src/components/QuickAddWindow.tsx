import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { useEffect, useState } from 'react'
import { QuickAddForm } from './QuickAddForm'

const hide = () => invoke('hide_quick_add')

export function QuickAddWindow() {
  const [signal, setSignal] = useState(0)

  useEffect(() => {
    const unOpen = listen('quickadd:open', () => setSignal((s) => s + 1))
    const unBlur = getCurrentWindow().onFocusChanged(({ payload: focused }) => {
      if (!focused) getCurrentWindow().hide()
    })
    return () => {
      unOpen.then((f) => f())
      unBlur.then((f) => f())
    }
  }, [])

  return (
    <div className="qa-window">
      <QuickAddForm focusSignal={signal} onDone={hide} onCancel={hide} />
    </div>
  )
}
