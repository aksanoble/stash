import { Frequency, RRule } from 'rrule'
import type { DateStr } from './dates'

export interface Recurrence {
  text: string
  freq: 'daily' | 'weekly' | 'monthly' | 'yearly'
  interval: number
  byweekday?: number[]
  bymonthday?: number[]
  bymonth?: number
  bysetpos?: number
  fromCompletion: boolean
  until?: DateStr
}

const FREQ = {
  daily: Frequency.DAILY,
  weekly: Frequency.WEEKLY,
  monthly: Frequency.MONTHLY,
  yearly: Frequency.YEARLY,
}

const utc = (s: DateStr) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

const fromUtc = (d: Date): DateStr => d.toISOString().slice(0, 10)

function rule(rec: Recurrence, dtstart: DateStr): RRule {
  return new RRule({
    freq: FREQ[rec.freq],
    interval: rec.interval,
    byweekday: rec.byweekday,
    bymonthday: rec.bymonthday,
    bymonth: rec.bymonth,
    bysetpos: rec.bysetpos,
    dtstart: utc(dtstart),
    until: rec.until ? utc(rec.until) : undefined,
  })
}

export function firstOccurrence(rec: Recurrence, start: DateStr): DateStr | null {
  const next = rule(rec, start).after(utc(start), true)
  return next ? fromUtc(next) : null
}

export function nextOccurrence(rec: Recurrence, due: DateStr, completedOn: DateStr): DateStr | null {
  if (rec.fromCompletion) {
    const next = rule(rec, completedOn).after(utc(completedOn), false)
    return next ? fromUtc(next) : null
  }
  const ref = completedOn > due ? completedOn : due
  const next = rule(rec, due).after(utc(ref), false)
  return next ? fromUtc(next) : null
}

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const ordinal = (n: number) => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'
  return `${n}${s}`
}

export interface RepeatPreset {
  label: string
  rec: Recurrence
}

export function repeatPresets(due: DateStr): RepeatPreset[] {
  const [y, m, d] = due.split('-').map(Number)
  const wd = (new Date(y, m - 1, d).getDay() + 6) % 7
  const base = { interval: 1, fromCompletion: false }
  return [
    { label: 'Every day', rec: { ...base, freq: 'daily', text: 'every day' } },
    {
      label: `Every week on ${WEEKDAYS[wd]}`,
      rec: { ...base, freq: 'weekly', byweekday: [wd], text: `every ${WEEKDAYS[wd].toLowerCase()}` },
    },
    {
      label: 'Every weekday (Mon - Fri)',
      rec: { ...base, freq: 'weekly', byweekday: [0, 1, 2, 3, 4], text: 'every weekday' },
    },
    { label: `Every month on the ${ordinal(d)}`, rec: { ...base, freq: 'monthly', bymonthday: [d], text: `every ${ordinal(d)}` } },
    {
      label: `Every year on ${MONTHS[m - 1]} ${ordinal(d)}`,
      rec: { ...base, freq: 'yearly', bymonth: m, bymonthday: [d], text: `every ${MONTHS[m - 1].slice(0, 3).toLowerCase()} ${d}` },
    },
  ]
}

const UNIT = { daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year' } as const

export function customRecurrence(
  freq: Recurrence['freq'],
  interval: number,
  fromCompletion: boolean,
  until: DateStr | null,
): Recurrence {
  const unit = UNIT[freq]
  const every = `every${fromCompletion ? '!' : ''} ${interval > 1 ? `${interval} ${unit}s` : unit}`
  const [uy, um, ud] = until ? until.split('-').map(Number) : []
  const text = until ? `${every} until ${ud} ${MONTHS[um - 1].slice(0, 3)} ${uy}` : every
  return { freq, interval, fromCompletion, text, ...(until ? { until } : {}) }
}
