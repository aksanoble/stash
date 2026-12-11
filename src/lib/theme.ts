export type Appearance = 'light' | 'dark' | 'system'

export const ACCENTS = [
  { id: 'red', name: 'Red', color: '#dc4c3e' },
  { id: 'slate', name: 'Slate', color: '#6b7f99' },
  { id: 'orange', name: 'Orange', color: '#e08a00' },
  { id: 'green', name: 'Green', color: '#4b9b4b' },
  { id: 'blue', name: 'Blue', color: '#2f7fd3' },
  { id: 'purple', name: 'Purple', color: '#8a6fd1' },
  { id: 'pink', name: 'Pink', color: '#d24a78' },
] as const

export type Accent = (typeof ACCENTS)[number]['id']

export interface Theme {
  appearance: Appearance
  accent: Accent
}

const KEY = 'theme'
const media = window.matchMedia('(prefers-color-scheme: dark)')

export function readTheme(): Theme {
  try {
    return { appearance: 'system', accent: 'red', ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return { appearance: 'system', accent: 'red' }
  }
}

export function applyTheme(theme = readTheme()) {
  const dark = theme.appearance === 'dark' || (theme.appearance === 'system' && media.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.documentElement.dataset.accent = theme.accent
}

export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, JSON.stringify(theme))
  } catch {
    // theme falls back to system
  }
  applyTheme(theme)
}

export function initTheme() {
  applyTheme()
  media.addEventListener('change', () => applyTheme())
  window.addEventListener('storage', (e) => e.key === KEY && applyTheme())
}
