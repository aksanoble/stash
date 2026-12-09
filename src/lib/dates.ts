export type DateStr = string

const pad = (n: number) => String(n).padStart(2, '0')

export function toDateStr(d: Date): DateStr {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromDateStr(s: DateStr): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function todayStr(ref = new Date()): DateStr {
  return toDateStr(ref)
}

export function addDays(s: DateStr, n: number): DateStr {
  const d = fromDateStr(s)
  d.setDate(d.getDate() + n)
  return toDateStr(d)
}

export function addMonths(s: DateStr, n: number): DateStr {
  const d = fromDateStr(s)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last))
  return toDateStr(d)
}

export function timeStr(h: number, m: number): string {
  return `${pad(h)}:${pad(m)}`
}

export function formatTime(t: string): string {
  const [h, m] = t.split(':').map(Number)
  const suffix = h >= 12 ? 'pm' : 'am'
  const h12 = h % 12 || 12
  return m ? `${h12}:${pad(m)}${suffix}` : `${h12}${suffix}`
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatDate(s: DateStr, ref = new Date()): string {
  const today = todayStr(ref)
  if (s === today) return 'Today'
  if (s === addDays(today, 1)) return 'Tomorrow'
  if (s === addDays(today, -1)) return 'Yesterday'
  const d = fromDateStr(s)
  if (s > today && s < addDays(today, 7)) return WEEKDAYS[d.getDay()]
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`
  return d.getFullYear() === ref.getFullYear() ? base : `${base} ${d.getFullYear()}`
}

export function formatDue(due: DateStr, time: string | null, ref = new Date()): string {
  const date = formatDate(due, ref)
  return time ? `${date} ${formatTime(time)}` : date
}

export function formatDayHeading(s: DateStr, ref = new Date()): string {
  const d = fromDateStr(s)
  const label = formatDate(s, ref)
  const full = `${d.getDate()} ${MONTHS[d.getMonth()]} · ${WEEKDAYS[d.getDay()]}`
  return label === 'Today' || label === 'Tomorrow' ? `${full} · ${label}` : full
}
