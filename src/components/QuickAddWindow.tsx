import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow, LogicalSize } from '@tauri-apps/api/window'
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
    let height = 0
    const fit = () => {
      const menu = document.querySelector('.menu')
      const h = Math.max(118, menu ? Math.ceil(menu.getBoundingClientRect().bottom) + 24 : 0)
      if (h === height) return
      height = h
      getCurrentWindow().setSize(new LogicalSize(640, h))
    }
    const observer = new MutationObserver(fit)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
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
