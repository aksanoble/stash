import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildActiveOps, mapTask, TodoistClient, type TodoistTask } from './todoist'

const task = (f: Partial<TodoistTask>): TodoistTask => ({
  id: '1',
  project_id: 'inbox',
  content: 'Task',
  description: '',
  due: null,
  priority: 1,
  child_order: 3,
  added_at: '2024-05-01T10:00:00.000000Z',
  ...f,
})

describe('mapTask', () => {
  it('inverts priority and splits date and time', () => {
    const m = mapTask(task({ priority: 4, due: { date: '2026-12-12T09:30:00', string: '12 Dec 9:30am', is_recurring: false } }), 'p')
    expect(m.fields).toMatchObject({ priority: 1, due: '2026-12-12', dueTime: '09:30', projectId: 'p', recurrence: null, order: 3 })
  })

  it('keeps the Todoist date and parses the recurrence', () => {
    const m = mapTask(task({ due: { date: '2025-06-01', string: 'every week', is_recurring: true } }), null)
    expect(m.fields.due).toBe('2025-06-01')
    expect(m.fields.recurrence?.freq).toBe('weekly')
    expect(m.unparsedRecurrence).toBe(false)
  })

  it('flags recurrences it cannot parse', () => {
    expect(mapTask(task({ due: { date: '2025-06-01', string: 'every other blue moon', is_recurring: true } }), null).unparsedRecurrence).toBe(true)
  })
})

describe('buildActiveOps', () => {
  const data = {
    projects: [
      { id: 'inbox', name: 'Inbox', color: 'charcoal', child_order: 0, inbox_project: true, is_archived: false, is_favorite: false },
      { id: 'w', name: 'Work', color: 'berry_red', child_order: 1, is_archived: false, is_favorite: true },
      { id: 'h', name: 'Home', color: 'lime_green', child_order: 2, is_archived: false, is_favorite: false },
    ],
    tasks: [task({ id: 'a', project_id: 'w', content: 'Ship it' }), task({ id: 'b', project_id: 'inbox', content: 'Buy milk' })],
    filters: [{ id: 'f', name: 'Work today', query: 'today & #Work', color: 'teal', is_favorite: true, item_order: 1, is_deleted: false }],
  }

  it('maps projects, tasks and filters to sync ops with fixed ids', () => {
    let n = 0
    const { ops, summary } = buildActiveOps(data, new Map([['home', 'local-home']]), () => `hlc${n++}`)
    expect(summary).toMatchObject({ projects: 2, mergedProjects: ['Home'], tasks: 2, filters: 1 })
    const byId = new Map(ops.map((o) => [o.id, o]))
    expect(byId.get('todoist:w')?.fields).toMatchObject({ name: 'Work', color: 'magenta', favorite: 1 })
    expect(byId.get('local-home')?.fields).not.toHaveProperty('createdAt')
    expect(byId.get('todoist:a')?.fields).toMatchObject({ projectId: 'todoist:w', title: 'Ship it' })
    expect(byId.get('todoist:b')?.fields).toMatchObject({ projectId: null })
    expect(byId.get('todoist:f')).toMatchObject({ entity: 'filter', fields: { query: 'today & #Work', favorite: 1 } })
    expect(new Set(ops.map((o) => o.hlc)).size).toBe(ops.length)
  })
})

describe('TodoistClient', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('follows cursors and retries after a rate limit', async () => {
    const calls: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      calls.push(url)
      if (calls.length === 1) return new Response(JSON.stringify({ error_extra: { retry_after: 0 } }), { status: 429 })
      const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })
      return url.includes('cursor=') ? json({ results: [2], next_cursor: null }) : json({ results: [1], next_cursor: 'c2' })
    })
    expect(await new TodoistClient('tok').all<number>('tasks')).toEqual([1, 2])
    expect(calls).toHaveLength(3)
  }, 10_000)
})
