import { describe, expect, it } from 'vitest'
import type { Task } from '../db'
import { byManual, bySmart, countChanges, DEFAULT_DISPLAY, groupTasks, sortTasks } from './sort'

const task = (title: string, f: Partial<Task> = {}): Task => ({
  id: title,
  title,
  projectId: null,
  due: null,
  dueTime: null,
  recurrence: null,
  priority: 4,
  completed: 0,
  completedAt: null,
  deleted: 0,
  createdAt: 0,
  updatedAt: 0,
  ...f,
})

const tasks = [
  task('banana', { due: '2026-12-12', priority: 2, order: 3, createdAt: 30 }),
  task('Apple', { priority: 1, order: 1, createdAt: 10 }),
  task('cherry', {
    due: '2026-12-10',
    dueTime: '09:00',
    order: 2,
    createdAt: 20,
  }),
  task('date 10', { due: '2026-12-10', priority: 1, order: 4, createdAt: 40 }),
  task('date 9', { due: '2026-12-08', order: 5, createdAt: 50 }),
]
const titles = (ts: Task[]) => ts.map((t) => t.title)

describe('sortTasks', () => {
  it('manual uses saved order', () => {
    expect(titles(sortTasks(tasks, 'default', 'asc', byManual))).toEqual(['Apple', 'cherry', 'banana', 'date 10', 'date 9'])
  })

  it('smart sorts by date and time, then priority, with undated last', () => {
    expect(titles(sortTasks(tasks, 'default', 'asc', bySmart))).toEqual(['date 9', 'cherry', 'date 10', 'banana', 'Apple'])
  })

  it('name ignores case and orders numbers naturally', () => {
    expect(titles(sortTasks(tasks, 'name', 'asc', byManual))).toEqual(['Apple', 'banana', 'cherry', 'date 9', 'date 10'])
    expect(titles(sortTasks(tasks, 'name', 'desc', byManual))).toEqual(['date 10', 'date 9', 'cherry', 'banana', 'Apple'])
  })

  it('date puts undated last, and first when descending', () => {
    expect(titles(sortTasks(tasks, 'date', 'asc', byManual))).toEqual(['date 9', 'cherry', 'date 10', 'banana', 'Apple'])
    expect(titles(sortTasks(tasks, 'date', 'desc', byManual))[0]).toBe('Apple')
  })

  it('priority puts P1 first and breaks ties with the base order', () => {
    expect(titles(sortTasks(tasks, 'priority', 'asc', byManual))).toEqual(['Apple', 'date 10', 'banana', 'cherry', 'date 9'])
    expect(titles(sortTasks(tasks, 'priority', 'desc', byManual))).toEqual(['cherry', 'date 9', 'banana', 'Apple', 'date 10'])
  })

  it('date added sorts by creation time', () => {
    expect(titles(sortTasks(tasks, 'added', 'desc', byManual))).toEqual(['date 9', 'date 10', 'banana', 'cherry', 'Apple'])
  })
})

describe('groupTasks', () => {
  it('groups by date with overdue first and no date last', () => {
    const g = groupTasks(tasks, 'date', '2026-12-10')
    expect(g.map((x) => x.title)).toEqual(['Overdue', expect.stringContaining('10 Dec'), expect.stringContaining('12 Dec'), 'No date'])
    expect(g[1].due).toBe('2026-12-10')
  })

  it('groups by priority', () => {
    expect(groupTasks(tasks, 'priority', '2026-12-10').map((x) => [x.title, x.tasks.length])).toEqual([
      ['Priority 1', 2],
      ['Priority 2', 1],
      ['Priority 4', 2],
    ])
  })
})

it('counts non-default display options', () => {
  expect(countChanges(DEFAULT_DISPLAY)).toBe(0)
  expect(
    countChanges({
      ...DEFAULT_DISPLAY,
      grouping: 'date',
      sorting: 'name',
      direction: 'desc',
    }),
  ).toBe(3)
  expect(countChanges({ ...DEFAULT_DISPLAY, direction: 'desc' })).toBe(0)
})
