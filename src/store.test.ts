import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { parseQuickAdd } from './lib/parse'
import { addTask, completeTask, uncompleteTask, undoComplete } from './store'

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
