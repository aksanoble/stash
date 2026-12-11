import * as chrono from 'chrono-node'
import type { Task } from '../db'
import { addDays, addMonths, fromDateStr, toDateStr, todayStr, type DateStr } from './dates'

export interface FilterContext {
  now: Date
  projectName: (id: string | null) => string
}

type Test = (t: Task, ctx: FilterContext) => boolean

export interface FilterList {
  label: string
  test: Test
}

export type CompiledFilter = { lists: FilterList[]; error?: undefined } | { lists?: undefined; error: string }

interface Moment {
  date: DateStr
  time: string | null
}

const WEEKDAY = /^(mon|tue|wed|thu|fri|sat|sun)[a-z]*$/
const pad = (n: number) => String(n).padStart(2, '0')
const toMoment = (d: Date, withTime: boolean): Moment => ({
  date: toDateStr(d),
  time: withTime ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : null,
})

export function parseMoment(text: string, now: Date): Moment | null {
  const s = text.trim().toLowerCase()
  const today = todayStr(now)
  if (s === 'today') return { date: today, time: null }
  if (s === 'tomorrow') return { date: addDays(today, 1), time: null }
  if (s === 'yesterday') return { date: addDays(today, -1), time: null }
  if (s === 'next week') {
    const dow = fromDateStr(today).getDay()
    return { date: addDays(today, (8 - dow) % 7 || 7), time: null }
  }
  if (s === 'first day') return { date: addMonths(today.slice(0, 8) + '01', 1), time: null }

  const rel = /^(?:in\s+|\+)?(-?\d+)\s*(minute|min|hour|day|week|month)s?$/.exec(s)
  if (rel) {
    const n = Number(rel[1])
    const unit = rel[2]
    if (unit === 'minute' || unit === 'min' || unit === 'hour') {
      return toMoment(new Date(now.getTime() + n * (unit === 'hour' ? 3_600_000 : 60_000)), true)
    }
    if (unit === 'month') return { date: addMonths(today, n), time: null }
    return { date: addDays(today, unit === 'week' ? n * 7 : n), time: null }
  }

  const r = chrono.parse(s, now, { forwardDate: WEEKDAY.test(s) })[0]
  if (!r || r.index !== 0 || r.text.length !== s.length) return null
  return toMoment(r.start.date(), r.start.isCertain('hour'))
}

const key = (date: DateStr, time: string | null) => `${date}T${time ?? '00:00'}`

function compareDue(t: Task, m: Moment, op: 'before' | 'after' | 'on') {
  if (!t.due) return false
  if (op === 'on') return t.due === m.date
  if (!m.time) return op === 'before' ? t.due < m.date : t.due > m.date
  const k = key(t.due, t.dueTime)
  return op === 'before' ? k < key(m.date, m.time) : k > key(m.date, m.time)
}

function compareDay(day: DateStr, m: Moment, op: 'before' | 'after' | 'on') {
  return op === 'on' ? day === m.date : op === 'before' ? day < m.date : day > m.date
}

function wildcard(pattern: string) {
  const re = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
  return new RegExp(`^${re}$`, 'i')
}

function term(raw: string): Test | string {
  const text = raw.trim()
  const s = text.toLowerCase()
  if (!s) return 'Empty filter term'

  if (s === 'all' || s === 'view all') return () => true
  if (s === 'overdue' || s === 'over due' || s === 'od') {
    return (t, ctx) => t.due !== null && t.due < todayStr(ctx.now)
  }
  if (s === 'no date') return (t) => t.due === null
  if (s === 'no time') return (t) => t.due !== null && t.dueTime === null
  if (s === 'recurring') return (t) => t.recurrence !== null
  if (s === 'no priority') return (t) => t.priority === 4
  if (s === 'subtask') return () => false
  if (s === ':to_me:' || s === 'assigned to: me') return () => true
  if (s === 'assigned to: others' || s === 'assigned' || s === 'shared') return () => false
  const p = /^(?:p|priority\s+)([1-4])$/.exec(s)
  if (p) return (t) => t.priority === Number(p[1])

  const search = /^search:\s*(.+)$/.exec(s)
  if (search) {
    const words = search[1].split(/\s+/)
    return (t) => {
      const hay = `${t.title} ${t.description ?? ''}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    }
  }

  const due = /^(?:date|due)(?:\s+(before|after))?\s*:\s*(.+)$/.exec(s)
  if (due) {
    const op = (due[1] ?? 'on') as 'before' | 'after' | 'on'
    return (t, ctx) => {
      const m = parseMoment(due[2], ctx.now)
      return !!m && compareDue(t, m, op)
    }
  }

  const created = /^created(?:\s+(before|after))?\s*:\s*(.+)$/.exec(s)
  if (created) {
    const op = (created[1] ?? 'on') as 'before' | 'after' | 'on'
    return (t, ctx) => {
      const m = parseMoment(created[2], ctx.now)
      return !!m && compareDay(toDateStr(new Date(t.createdAt)), m, op)
    }
  }

  const project = /^##?(.+)$/.exec(text)
  if (project) {
    const re = wildcard(project[1].trim())
    return (t, ctx) => re.test(ctx.projectName(t.projectId))
  }

  if (s.startsWith('%') || s.startsWith('@') || s === 'no labels') return 'Labels are not supported yet'
  if (s.startsWith('/')) return 'Sections are not supported yet'

  const next = /^(?:next\s+)?(-?\d+)\s+days?$/.exec(s)
  if (next) {
    const n = Number(next[1])
    return (t, ctx) => {
      if (!t.due) return false
      const today = todayStr(ctx.now)
      return n >= 0 ? t.due >= today && t.due < addDays(today, n) : t.due >= addDays(today, n) && t.due < today
    }
  }

  if (!parseMoment(s, new Date())) return `Unknown filter "${text}"`
  return (t, ctx) => {
    const m = parseMoment(s, ctx.now)
    return !!m && compareDue(t, m, 'on')
  }
}

type Tok = { op: '&' | '|' | '!' | '(' | ')' | ',' } | { term: string }

function tokenize(query: string): Tok[] {
  const out: Tok[] = []
  let buf = ''
  const flush = () => {
    if (buf.trim()) out.push({ term: buf.trim() })
    buf = ''
  }
  for (let i = 0; i < query.length; i++) {
    const c = query[i]
    if (c === '\\' && i + 1 < query.length) {
      buf += query[++i]
    } else if ('&|!(),'.includes(c)) {
      flush()
      out.push({ op: c as '&' })
    } else {
      buf += c
    }
  }
  flush()
  return out
}

function parseList(toks: Tok[]): Test | string {
  let i = 0
  const peek = () => toks[i]
  const isOp = (o: string) => {
    const t = peek()
    return !!t && 'op' in t && t.op === o
  }

  function unary(): Test | string {
    if (isOp('!')) {
      i++
      const inner = unary()
      return typeof inner === 'string' ? inner : (t, ctx) => !inner(t, ctx)
    }
    if (isOp('(')) {
      i++
      const inner = or()
      if (typeof inner === 'string') return inner
      if (!isOp(')')) return 'Missing closing parenthesis'
      i++
      return inner
    }
    const t = peek()
    if (!t || 'op' in t) return t ? `Unexpected "${t.op}"` : 'Incomplete filter'
    i++
    return term(t.term)
  }

  function chain(next: () => Test | string, op: '&' | '|'): Test | string {
    const first = next()
    if (typeof first === 'string') return first
    const parts = [first]
    while (isOp(op)) {
      i++
      const n = next()
      if (typeof n === 'string') return n
      parts.push(n)
    }
    if (parts.length === 1) return first
    return op === '&' ? (t, ctx) => parts.every((p) => p(t, ctx)) : (t, ctx) => parts.some((p) => p(t, ctx))
  }

  const and = () => chain(unary, '&')
  const or = () => chain(and, '|')

  const result = or()
  if (typeof result === 'string') return result
  const rest = peek()
  if (rest) return 'op' in rest ? `Unexpected "${rest.op}"` : `Unexpected "${rest.term}"`
  return result
}

export function compileFilter(query: string): CompiledFilter {
  const toks = tokenize(query)
  const lists: FilterList[] = []
  let depth = 0
  let start = 0
  const labels = splitLabels(query)
  for (let i = 0; i <= toks.length; i++) {
    const t = toks[i]
    if (t && 'op' in t) {
      if (t.op === '(') depth++
      if (t.op === ')') depth--
    }
    if (i === toks.length || (t && 'op' in t && t.op === ',' && depth === 0)) {
      const test = parseList(toks.slice(start, i))
      if (typeof test === 'string') return { error: test }
      lists.push({ label: labels[lists.length] ?? '', test })
      start = i + 1
    }
  }
  return { lists }
}

function splitLabels(query: string): string[] {
  const out: string[] = []
  let depth = 0
  let buf = ''
  for (let i = 0; i < query.length; i++) {
    const c = query[i]
    if (c === '\\' && i + 1 < query.length) {
      buf += c + query[++i]
      continue
    }
    if (c === '(') depth++
    if (c === ')') depth--
    if (c === ',' && depth === 0) {
      out.push(buf.trim())
      buf = ''
    } else buf += c
  }
  out.push(buf.trim())
  return out
}

export type FilterResult = { lists: { label: string; tasks: Task[] }[]; error?: undefined } | { lists?: undefined; error: string }

export function applyFilter(query: string, tasks: Task[], ctx: FilterContext): FilterResult {
  const f = compileFilter(query)
  if (!f.lists) return { error: f.error }
  return { lists: f.lists.map((l) => ({ label: l.label, tasks: tasks.filter((t) => l.test(t, ctx)) })) }
}
