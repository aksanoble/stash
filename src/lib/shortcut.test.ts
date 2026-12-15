import { describe, expect, it } from 'vitest'
import { fromEvent, label } from './shortcut'

const key = (code: string, mods: Partial<Record<'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey', boolean>> = {}, k = code) => ({
  key: k,
  code,
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  ...mods,
})

describe('fromEvent', () => {
  it('records modifiers and the physical key', () => {
    expect(fromEvent(key('Space', { ctrlKey: true, altKey: true }, ' '))).toBe('control+alt+Space')
    expect(fromEvent(key('KeyK', { metaKey: true, shiftKey: true }, 'K'))).toBe('shift+super+KeyK')
  })

  it('waits while only modifiers are held', () => {
    expect(fromEvent(key('AltLeft', { altKey: true }, 'Alt'))).toBeNull()
  })

  it('needs Control, Option or Command', () => {
    expect(fromEvent(key('KeyA', {}, 'a'))).toBeNull()
    expect(fromEvent(key('KeyA', { shiftKey: true }, 'A'))).toBeNull()
  })
})

describe('label', () => {
  it('shows macOS symbols in the usual order', () => {
    expect(label('control+alt+Space')).toEqual(['⌃', '⌥', 'Space'])
    expect(label('shift+super+KeyK')).toEqual(['⇧', '⌘', 'K'])
    expect(label('alt+Digit1')).toEqual(['⌥', '1'])
  })
})
