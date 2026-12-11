import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      close()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [ref, open, close])
}

interface Props {
  label: ReactNode
  title?: string
  className?: string
  align?: 'left' | 'right'
  children: (close: () => void) => ReactNode
}

export function Menu({ label, title, className = 'icon-btn', align = 'right', children }: Props) {
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const close = () => setOpen(false)
  useDismiss(ref, open, close)

  useLayoutEffect(() => {
    if (!open || !menuRef.current || document.documentElement.classList.contains('quickadd')) return setUp(false)
    const r = menuRef.current.getBoundingClientRect()
    setUp(r.bottom > window.innerHeight - 8 && r.top - r.height - 40 > 0)
  }, [open])

  return (
    <div className="menu-wrap" ref={ref}>
      <button type="button" className={className} title={title} onClick={() => setOpen((o) => !o)}>
        {label}
      </button>
      {open && (
        <div ref={menuRef} className={`menu ${align}${up ? ' up' : ''}`}>
          {children(close)}
        </div>
      )}
    </div>
  )
}

interface ContextMenuProps {
  x: number
  y: number
  onClose: () => void
  children: (close: () => void) => ReactNode
}

export function ContextMenu({ x, y, onClose, children }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ left: x, top: y })
  useDismiss(ref, true, onClose)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const { width, height } = el.getBoundingClientRect()
    setPos({
      left: Math.max(8, Math.min(x, window.innerWidth - width - 8)),
      top: Math.max(8, Math.min(y, window.innerHeight - height - 8)),
    })
  }, [x, y])

  return (
    <div className="menu fixed" ref={ref} style={pos}>
      {children(onClose)}
    </div>
  )
}
