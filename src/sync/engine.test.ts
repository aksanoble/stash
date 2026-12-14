import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db'
import { applyRemote, clearLocalData, seedOutbox } from './engine'

const hlc = (ms: number, device = 'remote') => `${String(ms).padStart(15, '0')}:00000:${device}`

const base = {
  title: 'Buy milk',
  projectId: null,
  due: null,
  dueTime: null,
  recurrence: null,
  priority: 4,
  completed: 0,
  completedAt: null,
  deleted: 0,
  createdAt: 1,
  updatedAt: 1,
}

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('applyRemote', () => {
  it('creates a record from a remote op', async () => {
    await applyRemote([{ hlc: hlc(1), entity: 'task', id: 't1', fields: base }])
    expect((await db.tasks.get('t1'))?.title).toBe('Buy milk')
  })

  it('keeps the newest value per field regardless of arrival order', async () => {
    await applyRemote([
      { hlc: hlc(1), entity: 'task', id: 't1', fields: base },
      { hlc: hlc(3), entity: 'task', id: 't1', fields: { title: 'Newest' } },
    ])
    await applyRemote([{ hlc: hlc(2), entity: 'task', id: 't1', fields: { title: 'Older', priority: 1 } }])
    const t = await db.tasks.get('t1')
    expect(t?.title).toBe('Newest')
    expect(t?.priority).toBe(1)
  })

  it('is idempotent', async () => {
    const ops = [{ hlc: hlc(1), entity: 'task' as const, id: 't1', fields: base }]
    await applyRemote(ops)
    await applyRemote(ops)
    expect(await db.tasks.count()).toBe(1)
  })
})

describe('seedOutbox', () => {
  it('queues records created before sync existed', async () => {
    await db.tasks.put({ id: 't1', ...base } as never)
    await seedOutbox(false)
    const ops = await db.outbox.toArray()
    expect(ops).toHaveLength(1)
    expect(ops[0].fields.title).toBe('Buy milk')
    expect((await db.tasks.get('t1'))?._clock?.title).toBe(ops[0].hlc)
  })

  it('re-queues everything when asked', async () => {
    await applyRemote([{ hlc: hlc(1), entity: 'task', id: 't1', fields: base }])
    await seedOutbox(true)
    expect(await db.outbox.count()).toBe(1)
  })
})

describe('clearLocalData', () => {
  it('removes synced data but keeps the device id', async () => {
    await applyRemote([{ hlc: hlc(1), entity: 'task', id: 't1', fields: base }])
    await db.outbox.add({ hlc: hlc(2), entity: 'task', id: 't1', fields: { title: 'x' } })
    await db.meta.bulkPut([
      { key: 'deviceId', value: 'd1' },
      { key: 'pageToken', value: 'p1' },
    ])
    await clearLocalData()
    expect(await db.tasks.count()).toBe(0)
    expect(await db.outbox.count()).toBe(0)
    expect(await db.meta.get('pageToken')).toBeUndefined()
    expect((await db.meta.get('deviceId'))?.value).toBe('d1')
  })
})
