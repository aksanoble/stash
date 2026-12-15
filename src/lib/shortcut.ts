export const DEFAULT_SHORTCUT = 'control+alt+Space'

const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'OS', 'CapsLock', 'Fn'])

export function fromEvent(e: Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'>): string | null {
  if (MODIFIERS.has(e.key) || !e.code) return null
  if (!e.ctrlKey && !e.altKey && !e.metaKey) return null
  const mods = [e.shiftKey && 'shift', e.ctrlKey && 'control', e.altKey && 'alt', e.metaKey && 'super'].filter(Boolean)
  return [...mods, e.code].join('+')
}

const SYMBOLS: Record<string, string> = { control: '⌃', alt: '⌥', shift: '⇧', super: '⌘' }
const KEYS: Record<string, string> = {
  Space: 'Space',
  Enter: '↩',
  Backspace: '⌫',
  Escape: 'Esc',
  Tab: '⇥',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  BracketLeft: '[',
  BracketRight: ']',
  Minus: '-',
  Equal: '=',
  Backquote: '`',
}

export function label(shortcut: string): string[] {
  const parts = shortcut.split('+')
  const key = parts.pop()!
  const mods = ['control', 'alt', 'shift', 'super'].filter((m) => parts.some((p) => p.toLowerCase() === m))
  return [...mods.map((m) => SYMBOLS[m]), KEYS[key] ?? key.replace(/^(Key|Digit|Numpad)/, '')]
}
