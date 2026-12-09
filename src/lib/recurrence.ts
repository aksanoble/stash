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
