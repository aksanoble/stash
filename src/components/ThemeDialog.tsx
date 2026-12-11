import { useState } from 'react'
import { ACCENTS, readTheme, saveTheme, type Appearance, type Theme } from '../lib/theme'
import { Icon } from './Icon'

const APPEARANCES: { id: Appearance; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
]

export function ThemeDialog({ onClose }: { onClose: () => void }) {
  const [theme, setTheme] = useState(readTheme)
  const set = (patch: Partial<Theme>) => {
    const next = { ...theme, ...patch }
    setTheme(next)
    saveTheme(next)
  }

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog theme-dialog" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <div className="dialog-head">
          <h3>Theme</h3>
          <button className="icon-btn" aria-label="Close" autoFocus onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="field-title">Appearance</div>
        <div className="segmented">
          {APPEARANCES.map((a) => (
            <button key={a.id} className={theme.appearance === a.id ? 'on' : ''} onClick={() => set({ appearance: a.id })}>
              {a.label}
            </button>
          ))}
        </div>
        <div className="field-title">Accent</div>
        <div className="theme-grid">
          {ACCENTS.map((a) => (
            <button
              key={a.id}
              className={theme.accent === a.id ? 'theme-card on' : 'theme-card'}
              style={{ ['--swatch' as string]: a.color }}
              onClick={() => set({ accent: a.id })}
            >
              <span className="tc-side">
                <i />
                <i />
                <i />
              </span>
              <span className="tc-main">
                <span className="tc-name">
                  {a.name}
                  {theme.accent === a.id && <Icon name="check" size={16} />}
                </span>
                <span className="tc-row">
                  <b />
                  <i />
                </span>
                <i className="tc-line" />
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
