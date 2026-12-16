import * as chrono from 'chrono-node'
import { addDays, addMonths, fromDateStr, timeStr, toDateStr, todayStr, type DateStr } from './dates'
import { firstOccurrence, type Recurrence } from './recurrence'

const WD_RE = '(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)'
const MONTH_RE =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const ORD_RE = '(?:1st|2nd|3rd|4th|5th|first|second|third|fourth|fifth|last)'
const WORKDAYS = [0, 1, 2, 3, 4]

const weekdayIndex = (w: string) => ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].indexOf(w.slice(0, 3).toLowerCase())
const monthIndex = (m: string) =>
  ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m.slice(0, 3).toLowerCase()) + 1
const ORDINALS: Record<string, number> = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, last: -1 }
const ordinal = (o: string) => ORDINALS[o.toLowerCase()] ?? parseInt(o)
const unitFreq = (u: string): Recurrence['freq'] =>
  (({ day: 'daily', week: 'weekly', month: 'monthly', year: 'yearly' }) as const)[u.toLowerCase() as 'day']

function parseTime(h: string, m: string | undefined, ap: string | undefined): string | null {
  let hh = Number(h)
  const mm = m ? Number(m) : 0
  if (ap) {
    if (hh > 12) return null
    if (ap.toLowerCase() === 'pm' && hh < 12) hh += 12
    if (ap.toLowerCase() === 'am' && hh === 12) hh = 0
  }
  if (hh > 23 || mm > 59) return null
  return timeStr(hh, mm)
}

const TIME_RES = [/^\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i, /^\s+at\s+(\d{1,2})(?::(\d{2}))?\b/i, /^\s+(\d{1,2}):(\d{2})\b/]

function matchTime(s: string): { time: string; len: number } | null {
  for (const re of TIME_RES) {
    const a = re.exec(s)
    if (!a) continue
    const time = parseTime(a[1], a[2], a[3])
    if (time) return { time, len: a[0].length }
  }
  return null
}

function chronoAt(s: string, ref: Date): { date: DateStr; len: number } | null {
  const r = chrono.parse(s, ref, { forwardDate: true })[0]
  if (!r || r.index !== 0) return null
  return { date: toDateStr(r.start.date()), len: r.text.length }
}

interface RecurrenceMatch {
  rec: Recurrence
  time: string | null
  start: DateStr | null
  index: number
  end: number
}

type RecBase = Omit<Recurrence, 'text' | 'fromCompletion'>

function matchRecurrenceBody(s: string): { base: RecBase; len: number } | null {
  let a: RegExpExecArray | null
  if ((a = /^\s+(?:(other)\s+|(\d+)\s+)?(day|week|month|year|quarter)s?\b/i.exec(s))) {
    const n = a[1] ? 2 : a[2] ? Number(a[2]) : 1
    const unit = a[3].toLowerCase()
    const base: RecBase = unit === 'quarter' ? { freq: 'monthly', interval: n * 3 } : { freq: unitFreq(unit), interval: n }
    return { base, len: a[0].length }
  }
  if ((a = /^\s+(?:weekday|workday)s?\b/i.exec(s))) {
    return { base: { freq: 'weekly', interval: 1, byweekday: WORKDAYS }, len: a[0].length }
  }
  if ((a = new RegExp(`^\\s+(${ORD_RE})\\s+(${WD_RE}|day|workday)\\b`, 'i').exec(s))) {
    const n = ordinal(a[1])
    const what = a[2].toLowerCase()
    const base: RecBase =
      what === 'day'
        ? { freq: 'monthly', interval: 1, bymonthday: [n] }
        : what === 'workday'
          ? { freq: 'monthly', interval: 1, byweekday: WORKDAYS, bysetpos: n }
          : { freq: 'monthly', interval: 1, byweekday: [weekdayIndex(what)], bysetpos: n }
    return { base, len: a[0].length }
  }
  if ((a = new RegExp(`^\\s+(${MONTH_RE})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i').exec(s))) {
    return { base: { freq: 'yearly', interval: 1, bymonth: monthIndex(a[1]), bymonthday: [Number(a[2])] }, len: a[0].length }
  }
  if ((a = new RegExp(`^\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_RE})\\b`, 'i').exec(s))) {
    return { base: { freq: 'yearly', interval: 1, bymonth: monthIndex(a[2]), bymonthday: [Number(a[1])] }, len: a[0].length }
  }
  if ((a = /^\s+(\d{1,2})(?:st|nd|rd|th)?((?:\s*,\s*\d{1,2}(?:st|nd|rd|th)?)*)\b/i.exec(s))) {
    const days = (a[1] + a[2]).match(/\d+/g)!.map(Number)
    if (days.some((d) => d < 1 || d > 31)) return null
    return { base: { freq: 'monthly', interval: 1, bymonthday: days }, len: a[0].length }
  }
  if ((a = new RegExp(`^\\s+(?:(other)\\s+)?(${WD_RE}(?:\\s*(?:,|and)\\s*${WD_RE})*)\\b`, 'i').exec(s))) {
    const days = a[2].match(new RegExp(WD_RE, 'gi'))!.map(weekdayIndex)
    return { base: { freq: 'weekly', interval: a[1] ? 2 : 1, byweekday: days }, len: a[0].length }
  }
  return null
}

const SIMPLE: Record<string, RecBase> = {
  daily: { freq: 'daily', interval: 1 },
  weekly: { freq: 'weekly', interval: 1 },
  monthly: { freq: 'monthly', interval: 1 },
  yearly: { freq: 'yearly', interval: 1 },
  quarterly: { freq: 'monthly', interval: 3 },
}

export function parseRecurrence(text: string, ref: Date): RecurrenceMatch | null {
  const m = /(^|\s)(every!|every|after|daily|weekly|monthly|yearly|quarterly)(?=\s|$)/i.exec(text)
  if (!m) return null
  const index = m.index + m[1].length
  const kw = m[2].toLowerCase()
  let i = index + m[2].length
  let base: RecBase
  let fromCompletion = false

  if (kw in SIMPLE) {
    base = { ...SIMPLE[kw] }
  } else if (kw === 'after') {
    const a = /^\s+(\d+)\s+(day|week|month|year)s?\b/i.exec(text.slice(i))
    if (!a) return null
    base = { freq: unitFreq(a[2]), interval: Number(a[1]) }
    fromCompletion = true
    i += a[0].length
  } else {
    const body = matchRecurrenceBody(text.slice(i))
    if (!body) return null
    base = body.base
    fromCompletion = kw === 'every!'
    i += body.len
  }

  let time: string | null = null
  let start: DateStr | null = null
  let until: DateStr | undefined
  let span: [number, string] | null = null
  for (;;) {
    const r = text.slice(i)
    let a: RegExpExecArray | null
    const t: ReturnType<typeof matchTime> = time ? null : matchTime(r)
    if (t) {
      time = t.time
      i += t.len
      continue
    }
    if (!start && (a = /^\s+(?:starting(?:\s+on)?|from)\s+/i.exec(r))) {
      const c = chronoAt(r.slice(a[0].length), ref)
      if (c) {
        start = c.date
        i += a[0].length + c.len
        continue
      }
    }
    if (!until && !span && (a = /^\s+(?:until|ending(?:\s+on)?)\s+/i.exec(r))) {
      const c = chronoAt(r.slice(a[0].length), ref)
      if (c) {
        until = c.date
        i += a[0].length + c.len
        continue
      }
    }
    if (!until && !span && (a = /^\s+for\s+(\d+)\s+(day|week|month|year)s?\b/i.exec(r))) {
      span = [Number(a[1]), a[2].toLowerCase()]
      i += a[0].length
      continue
    }
    break
  }

  if (span) {
    const from = start ?? todayStr(ref)
    const [n, unit] = span
    const end = unit === 'day' ? addDays(from, n) : unit === 'week' ? addDays(from, n * 7) : addMonths(from, unit === 'month' ? n : n * 12)
    until = addDays(end, -1)
  }

  const rec: Recurrence = { ...base, fromCompletion, text: text.slice(index, i).trim(), ...(until ? { until } : {}) }
  return { rec, time, start, index, end: i }
}

function nextDow(from: DateStr, dow: number, inclusive: boolean): DateStr {
  const d = fromDateStr(from).getDay()
  let diff = (dow - d + 7) % 7
  if (diff === 0 && !inclusive) diff = 7
  return addDays(from, diff)
}

interface Custom {
  re: RegExp
  fn: (m: RegExpExecArray, today: DateStr) => DateStr | 'clear'
}

const CUSTOM: Custom[] = [
  { re: /\bno (?:due )?date\b/i, fn: () => 'clear' },
  { re: /(?<!\w)tod(?!\w)/, fn: (_, t) => t },
  { re: /(?<!\w)tom(?!\w)/, fn: (_, t) => addDays(t, 1) },
  {
    re: /\bend of (?:the )?month\b/i,
    fn: (_, t) => {
      const d = fromDateStr(t)
      return toDateStr(new Date(d.getFullYear(), d.getMonth() + 1, 0))
    },
  },
  {
    re: new RegExp(`\\bmid[- ](${MONTH_RE})\\b`, 'i'),
    fn: (m, t) => {
      const today = fromDateStr(t)
      const month = monthIndex(m[1]) - 1
      let year = today.getFullYear()
      if (month < today.getMonth() || (month === today.getMonth() && today.getDate() > 15)) year++
      return toDateStr(new Date(year, month, 15))
    },
  },
  { re: /\bsomeday\b/i, fn: (_, t) => addMonths(t, 2) },
  { re: /\bthis weekend\b/i, fn: (_, t) => nextDow(t, 6, true) },
  { re: /\bnext weekend\b/i, fn: (_, t) => addDays(nextDow(t, 6, true), 7) },
  { re: /\bnext week\b/i, fn: (_, t) => nextDow(t, 1, false) },
  { re: /\bnext month\b/i, fn: (_, t) => addMonths(t, 1) },
  { re: /\bnext year\b/i, fn: (_, t) => `${fromDateStr(t).getFullYear() + 1}-01-01` },
]

export interface DueParse {
  due: DateStr | null
  time: string | null
  recurrence: Recurrence | null
  clear: boolean
  matches: string[]
  rest: string
}

const cut = (s: string, index: number, len: number) => `${s.slice(0, index)} ${s.slice(index + len)}`

export function parseDue(text: string, ref = new Date()): DueParse {
  const today = todayStr(ref)
  let rest = text
  let due: DateStr | null = null
  let time: string | null = null
  let recurrence: Recurrence | null = null
  let clear = false
  const matches: string[] = []

  const rm = parseRecurrence(rest, ref)
  if (rm) {
    recurrence = rm.rec
    time = rm.time
    due = firstOccurrence(rm.rec, rm.start ?? today)
    matches.push(rest.slice(rm.index, rm.end).trim())
    rest = cut(rest, rm.index, rm.end - rm.index)
  }

  if (!recurrence) {
    for (const c of CUSTOM) {
      const m = c.re.exec(rest)
      if (!m) continue
      const v = c.fn(m, today)
      if (v === 'clear') clear = true
      else due = v
      matches.push(m[0])
      rest = cut(rest, m.index, m[0].length)
      break
    }
  }

  const r = chrono.parse(rest, ref, { forwardDate: true })[0]
  if (r) {
    const s = r.start
    const hasTime = s.isCertain('hour')
    const timeOnly = hasTime && !s.isCertain('day') && !s.isCertain('weekday') && !s.isCertain('month')
    const useDate = !timeOnly && !due && !recurrence && !clear
    if (hasTime && !time) time = timeStr(s.get('hour') ?? 0, s.get('minute') ?? 0)
    if (useDate || (timeOnly && !due && !recurrence)) due = toDateStr(s.date())
    if (useDate || hasTime) {
      matches.push(r.text)
      rest = cut(rest, r.index, r.text.length)
    }
  }

  if (time && !due) due = today
  return { due, time, recurrence, clear, matches, rest: rest.replace(/\s+/g, ' ').trim() }
}

export type Priority = 1 | 2 | 3 | 4

export interface QuickAddResult {
  title: string
  projectName: string | null
  priority: Priority
  due: DateStr | null
  time: string | null
  recurrence: Recurrence | null
  tokens: { kind: 'project' | 'priority' | 'date'; text: string }[]
}

function closestProject(typed: string, names: string[]): string | null {
  const t = typed.toLowerCase()
  const lower = names.map((n) => n.toLowerCase())
  const i = [
    lower.findIndex((n) => n === t),
    lower.findIndex((n) => n.startsWith(t)),
    lower.findIndex((n) => n.split(/\s+/).some((w) => w.startsWith(t))),
    lower.findIndex((n) => n.includes(t)),
  ].find((i) => i >= 0)
  return i === undefined ? null : names[i]
}

export function parseQuickAdd(input: string, projectNames: string[], ref = new Date(), opts: { dates?: boolean } = {}): QuickAddResult {
  let text = input
  const tokens: QuickAddResult['tokens'] = []
  let projectName: string | null = null
  let priority: Priority = 4

  const hash = /(^|\s)#(?=\S)/.exec(text)
  if (hash) {
    const at = hash.index + hash[1].length
    const after = text.slice(at + 1)
    const lower = after.toLowerCase()
    const exact = [...projectNames]
      .sort((a, b) => b.length - a.length)
      .find((n) => lower.startsWith(n.toLowerCase()) && (after.length === n.length || /\s/.test(after[n.length])))
    const typed = exact ? after.slice(0, exact.length) : /^\S+/.exec(after)![0]
    projectName = exact ?? closestProject(typed, projectNames)
    if (projectName) {
      tokens.push({ kind: 'project', text: `#${typed}` })
      text = cut(text, at, typed.length + 1)
    }
  }

  const p = /(^|\s)p([1-4])(?=\s|$)/i.exec(text)
  if (p) {
    priority = Number(p[2]) as Priority
    tokens.push({ kind: 'priority', text: `p${p[2]}` })
    text = cut(text, p.index + p[1].length, 2)
  }

  if (opts.dates === false) {
    return { title: text.replace(/\s+/g, ' ').trim(), projectName, priority, due: null, time: null, recurrence: null, tokens }
  }

  const d = parseDue(text, ref)
  for (const m of d.matches) tokens.push({ kind: 'date', text: m })

  return { title: d.rest, projectName, priority, due: d.due, time: d.time, recurrence: d.recurrence, tokens }
}
