import type { Task } from '../db'
import { formatDayHeading, toDateStr, type DateStr } from './dates'

export type Grouping = 'none' | 'date' | 'added' | 'priority'
export type Sorting = 'default' | 'name' | 'date' | 'added' | 'priority'
export type Direction = 'asc' | 'desc'

export interface DisplayPrefs {
  completed: boolean
  grouping: Grouping
  sorting: Sorting
  direction: Direction
}

export const DEFAULT_DISPLAY: DisplayPrefs = {
  completed: false,
  grouping: 'none',
  sorting: 'default',
  direction: 'asc',
}

type Cmp = (a: Task, b: Task) => number

const orderOf = (t: Task) => t.order ?? t.createdAt
const dueKey = (t: Task) => (t.due ? `${t.due}T${t.dueTime ?? '99'}` : null)
const nullsLast = (a: string | null, b: string | null) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1)

export const byManual: Cmp = (a, b) => orderOf(a) - orderOf(b)
export const bySmart: Cmp = (a, b) =>
  nullsLast(dueKey(a), dueKey(b)) || a.priority - b.priority || byManual(a, b) || a.createdAt - b.createdAt

const PRIMARY: Record<Exclude<Sorting, 'default'>, Cmp> = {
  name: (a, b) =>
    a.title.localeCompare(b.title, undefined, {
      sensitivity: 'base',
      numeric: true,
    }),
  date: (a, b) => nullsLast(dueKey(a), dueKey(b)),
  added: (a, b) => a.createdAt - b.createdAt,
  priority: (a, b) => a.priority - b.priority,
}

export function sortTasks(tasks: Task[], sorting: Sorting, direction: Direction, base: Cmp): Task[] {
  if (sorting === 'default') return [...tasks].sort(base)
  const primary = PRIMARY[sorting]
  const sign = direction === 'desc' ? -1 : 1
  return [...tasks].sort((a, b) => sign * primary(a, b) || base(a, b))
}

export interface TaskGroup {
  key: string
  title: string
  overdue?: boolean
  due?: DateStr | null
  tasks: Task[]
}

export function groupTasks(tasks: Task[], grouping: Exclude<Grouping, 'none'>, today: DateStr): TaskGroup[] {
  const groups = new Map<string, TaskGroup>()
  const put = (key: string, make: () => Omit<TaskGroup, 'tasks'>, t: Task) => {
    const g = groups.get(key) ?? { ...make(), tasks: [] }
    g.tasks.push(t)
    groups.set(key, g)
  }
  for (const t of tasks) {
    if (grouping === 'priority') {
      put(`p${t.priority}`, () => ({ key: `p${t.priority}`, title: `Priority ${t.priority}` }), t)
    } else if (grouping === 'added') {
      const day = toDateStr(new Date(t.createdAt))
      put(day, () => ({ key: day, title: formatDayHeading(day) }), t)
    } else if (!t.due) {
      put('~nodate', () => ({ key: '~nodate', title: 'No date', due: null }), t)
    } else if (t.due < today) {
      put('!overdue', () => ({ key: '!overdue', title: 'Overdue', overdue: true }), t)
    } else {
      const due = t.due
      put(due, () => ({ key: due, title: formatDayHeading(due), due }), t)
    }
  }
  return [...groups.values()].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
}

export function countChanges(p: DisplayPrefs): number {
  return (p.grouping !== 'none' ? 1 : 0) + (p.sorting !== 'default' ? 1 : 0) + (p.sorting !== 'default' && p.direction !== 'asc' ? 1 : 0)
}
