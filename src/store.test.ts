import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { parseQuickAdd } from './lib/parse'
import { addProject, addTask, completeTask, importTodoist, uncompleteTask, undoComplete } from './store'

const add = async (text: string) => (await db.tasks.get(await addTask(parseQuickAdd(text, []))))!
const liveCompletions = async () => (await db.completions.toArray()).filter((c) => !c.deleted)

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('completing tasks', () => {
  it('logs a completion and marks a regular task done', async () => {
    const task = await add('Buy milk')
    const done = await completeTask(task)
    expect(done.next).toBeNull()
    expect((await db.tasks.get(task.id))?.completed).toBe(1)
    expect(await liveCompletions()).toHaveLength(1)
  })

  it('moves a recurring task and logs each occurrence', async () => {
    const task = await add('Standup every day')
    const done = await completeTask(task)
    expect(done.next).not.toBeNull()
    const after = (await db.tasks.get(task.id))!
    expect(after.completed).toBe(0)
    expect(after.due).toBe(done.next)
    await completeTask(after)
    expect(await liveCompletions()).toHaveLength(2)
  })

  it('undo restores the task and removes the log entry', async () => {
    const task = await add('Standup every day')
    const done = await completeTask(task)
    await undoComplete(task, done)
    expect((await db.tasks.get(task.id))?.due).toBe(task.due)
    expect(await liveCompletions()).toHaveLength(0)
  })

  it('uncomplete reopens the task and removes the latest log entry', async () => {
    const task = await add('Buy milk')
    await completeTask(task)
    await uncompleteTask(task.id)
    expect((await db.tasks.get(task.id))?.completed).toBe(0)
    expect(await liveCompletions()).toHaveLength(0)
  })

  it('queues completions for sync', async () => {
    const task = await add('Buy milk')
    await completeTask(task)
    expect((await db.outbox.toArray()).some((op) => op.entity === 'completion')).toBe(true)
  })
})

describe('importing from Todoist', () => {
  const data = {
    projects: [
      { id: 'in', name: 'Inbox', color: 'grey', child_order: 0, inbox_project: true, is_archived: false, is_favorite: false },
      { id: 'w', name: 'work', color: 'red', child_order: 1, is_archived: false, is_favorite: false },
    ],
    tasks: [
      { id: '1', project_id: 'in', content: 'Call mum', description: '', due: null, priority: 1, child_order: 0, added_at: '2026-01-01T00:00:00Z' },
      { id: '2', project_id: 'w', content: 'Ship it', description: '', due: null, priority: 4, child_order: 1, added_at: '2026-01-01T00:00:00Z' },
    ],
    filters: [],
  }

  it('writes tasks locally, merges projects by name and queues the ops for sync', async () => {
    const work = await addProject('Work')
    await db.outbox.clear()
    const summary = await importTodoist(data)
    expect(summary).toMatchObject({ tasks: 2, projects: 1, mergedProjects: ['work'] })
    expect((await db.tasks.get('todoist:1'))?.projectId).toBeNull()
    expect((await db.tasks.get('todoist:2'))).toMatchObject({ projectId: work, priority: 1 })
    expect(await db.outbox.count()).toBe(3)
  })
})
