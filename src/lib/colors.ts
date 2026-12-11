export const COLORS = [
  { key: 'charcoal', name: 'Charcoal', hex: '#8a8a8a' },
  { key: 'red', name: 'Red', hex: '#d9483b' },
  { key: 'orange', name: 'Orange', hex: '#f0913a' },
  { key: 'yellow', name: 'Yellow', hex: '#e8c22c' },
  { key: 'olive', name: 'Olive', hex: '#a6ad3d' },
  { key: 'green', name: 'Green', hex: '#3a9c4a' },
  { key: 'mint', name: 'Mint', hex: '#5fc4b1' },
  { key: 'teal', name: 'Teal', hex: '#1a8aa6' },
  { key: 'sky', name: 'Sky blue', hex: '#33a6e8' },
  { key: 'blue', name: 'Blue', hex: '#4a76f0' },
  { key: 'grape', name: 'Grape', hex: '#8455e8' },
  { key: 'magenta', name: 'Magenta', hex: '#d6528f' },
  { key: 'salmon', name: 'Salmon', hex: '#f28b80' },
  { key: 'taupe', name: 'Taupe', hex: '#c2a68e' },
] as const

export const colorHex = (key: string | undefined) => COLORS.find((c) => c.key === key)?.hex ?? COLORS[0].hex
