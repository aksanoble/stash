import { describe, expect, it } from 'vitest'
import type { Task } from '../db'
import { compileFilter } from './filter'

const now = new Date(2026, 11, 10, 9, 0)
const projects: Record<string, string> = { w: 'Work', s: 'Shopping list', h: 'Home & Garden' }
const ctx = { now, projectName: (id: string | null) => (id ? projects[id] : 'Inbox') }

let n = 0
const task = (f: Partial<Task>): Task => ({
  id: `t${n++}`,
  title: 'Task',
  description: '',
  projectId: null,
  due: null,
  dueTime: null,
  recurrence: null,
  priority: 4,
  completed: 0,
  completedAt: null,
  deleted: 0,
  createdAt: new Date(2026, 11, 1).getTime(),
  updatedAt: 0,
  ...f,
})

const tasks = {
  overdue: task({ title: 'Old', due: '2026-12-08', priority: 1, projectId: 'w' }),
  today: task({ title: 'Send email', due: '2026-12-10', dueTime: '14:00', projectId: 'w' }),
  todayNoTime: task({ title: 'Call mom', due: '2026-12-10', priority: 2 }),
  tomorrow: task({ title: 'Meeting notes', due: '2026-12-11', projectId: 's', recurrence: { text: 'every day', freq: 'daily', interval: 1, fromCompletion: false } }),
  later: task({ title: 'Plan trip', due: '2027-01-03', projectId: 'h', priority: 3 }),
  undated: task({ title: 'Read book', description: 'Meeting prep', createdAt: new Date(2025, 0, 1).getTime() }),
}
const all = Object.values(tasks)

function run(q: string) {
  const f = compileFilter(q)
  if (!f.lists) throw new Error(f.error)
  return f.lists.map((l) => all.filter((t) => l.test(t, ctx)).map((t) => t.title))
}
const one = (q: string) => run(q)[0]

describe('filter queries', () => {
  it.each([
    ['today', ['Send email', 'Call mom']],
    ['tomorrow', ['Meeting notes']],
    ['overdue', ['Old']],
    ['od', ['Old']],
    ['no date', ['Read book']],
    ['!no date', ['Old', 'Send email', 'Call mom', 'Meeting notes', 'Plan trip']],
    ['no time', ['Old', 'Call mom', 'Meeting notes', 'Plan trip']],
    ['recurring', ['Meeting notes']],
    ['p1', ['Old']],
    ['p4', ['Send email', 'Meeting notes', 'Read book']],
    ['No priority', ['Send email', 'Meeting notes', 'Read book']],
    ['priority 4', ['Send email', 'Meeting notes', 'Read book']],
    [':to_me:', all.map((t) => t.title)],
    ['!assigned to: others', all.map((t) => t.title)],
    ['search: meeting', ['Meeting notes', 'Read book']],
    ['search: send email', ['Send email']],
    ['#Work', ['Old', 'Send email']],
    ['#work', ['Old', 'Send email']],
    ['#Inbox', ['Call mom', 'Read book']],
    ['#Shopping\\ list', ['Meeting notes']],
    ['#Home \\& Garden', ['Plan trip']],
    ['#*list', ['Meeting notes']],
    ['date before: tomorrow', ['Old', 'Send email', 'Call mom']],
    ['due after: today', ['Meeting notes', 'Plan trip']],
    ['date: Jan 3 2027', ['Plan trip']],
    ['date before: today at 1pm', ['Old', 'Call mom']],
    ['date before: +4 hours', ['Old', 'Call mom']],
    ['3 days', ['Send email', 'Call mom', 'Meeting notes']],
    ['next 3 days', ['Send email', 'Call mom', 'Meeting notes']],
    ['-3 days', ['Old']],
    ['created before: -365 days', ['Read book']],
    ['created: Dec 1', ['Old', 'Send email', 'Call mom', 'Meeting notes', 'Plan trip']],
    ['today & p2', ['Call mom']],
    ['today | overdue', ['Old', 'Send email', 'Call mom']],
    ['(today | overdue) & #Work', ['Old', 'Send email']],
    ['today & !#Work', ['Call mom']],
    ['(p1 | p2) & 14 days', ['Call mom']],
    ['view all', all.map((t) => t.title)],
    ['subtask', []],
    ['!subtask', all.map((t) => t.title)],
  ])('%s', (q, expected) => {
    expect(one(q)).toEqual(expected)
  })

  it('comma makes separate lists', () => {
    expect(run('overdue, today')).toEqual([['Old'], ['Send email', 'Call mom']])
    expect(compileFilter('overdue, today').lists?.map((l) => l.label)).toEqual(['overdue', 'today'])
  })

  it.each(['today &', '(today', 'today)', 'blorp', '%work', '/Meetings', '& p1'])('reports an error for %s', (q) => {
    expect(compileFilter(q).error).toBeTruthy()
  })
})
