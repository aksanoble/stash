import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db, deviceId } from '../db'
import { applyRemote, clearLocalData, seedOutbox, syncOnce } from './engine'
import type { Snapshot } from './snapshot'

const fake = vi.hoisted(() => {
  class NotFoundError extends Error {}
  const files = new Map<string, { name: string; content: unknown }>()
  const log: string[] = []
  const put = (id: string, name: string, content: unknown) => {
    files.set(id, { name, content: structuredClone(content) })
    log.push(id)
  }
  const meta = (id: string) => ({ id, name: files.get(id)!.name })
  const read = async (_t: string, id: string) => {
    if (!files.has(id)) throw new NotFoundError()
    return structuredClone(files.get(id)!.content)
  }
  return {
    files,
    log,
    put,
    drive: {
      NotFoundError,
      startPageToken: async () => String(log.length),
      listFiles: async () => [...files.keys()].map(meta),
      listChanges: async (_t: string, cursor: string) => ({
        files: log
          .slice(Number(cursor))
          .filter((id) => files.has(id))
          .map(meta),
        next: String(log.length),
      }),
      download: read,
      downloadGzip: read,
      createGzip: async (_t: string, name: string, content: unknown) => {
        const id = `f${log.length}`
        put(id, name, content)
        return { id, name }
      },
      updateGzip: async (_t: string, id: string, content: unknown) => {
        if (!files.has(id)) throw new NotFoundError()
        put(id, files.get(id)!.name, content)
      },
      remove: async (_t: string, id: string) => void files.delete(id),
    },
  }
})

vi.mock('./drive', () => fake.drive)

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
  fake.files.clear()
  fake.log.length = 0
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
    await seedOutbox()
    const ops = await db.outbox.toArray()
    expect(ops).toHaveLength(1)
    expect(ops[0].fields.title).toBe('Buy milk')
    expect((await db.tasks.get('t1'))?._clock?.title).toBe(ops[0].hlc)
  })
})

describe('clearLocalData', () => {
  it('removes synced data but keeps the device id', async () => {
    await applyRemote([{ hlc: hlc(1), entity: 'task', id: 't1', fields: base }])
    await db.outbox.add({ hlc: hlc(2), entity: 'task', id: 't1', fields: { title: 'x' } })
    await db.meta.bulkPut([
      { key: 'deviceId', value: 'd1' },
      { key: 'cursor', value: 'p1' },
    ])
    await clearLocalData()
    expect(await db.tasks.count()).toBe(0)
    expect(await db.outbox.count()).toBe(0)
    expect(await db.meta.get('cursor')).toBeUndefined()
    expect((await db.meta.get('deviceId'))?.value).toBe('d1')
  })
})

const edit = async (id: string, fields: Record<string, unknown>, ms: number) => {
  const op = { hlc: hlc(ms, await deviceId()), entity: 'task' as const, id, fields }
  await applyRemote([op])
  await db.outbox.add(op)
}

const ownFiles = async () => {
  const name = `device-${await deviceId()}.json`
  return [...fake.files.values()].filter((f) => f.name === name)
}
const ownTitle = async () => ((await ownFiles())[0].content as Snapshot).records.task[0] as { title?: string }

describe('syncOnce', () => {
  it('folds legacy ops files into this device file and deletes them', async () => {
    fake.put('o1', 'ops-peer-1.json', { v: 1, device: 'peer', ops: [{ hlc: hlc(1, 'peer'), entity: 'task', id: 't1', fields: base }] })
    await syncOnce('tok')
    expect((await db.tasks.get('t1'))?.title).toBe('Buy milk')
    expect([...fake.files.values()].map((f) => f.name)).toEqual([`device-${await deviceId()}.json`])
    expect((await ownTitle()).title).toBe('Buy milk')
  })

  it('updates one file in place and skips clean syncs', async () => {
    await edit('t1', base, 1)
    await syncOnce('tok')
    await syncOnce('tok')
    expect(fake.log).toHaveLength(1)
    await edit('t1', { title: 'Oat milk' }, 2)
    await syncOnce('tok')
    expect(fake.files.size).toBe(1)
    expect((await ownTitle()).title).toBe('Oat milk')
    expect(await db.outbox.count()).toBe(0)
  })

  it('restores this device after sign-out without uploading', async () => {
    await edit('t1', base, 1)
    await syncOnce('tok')
    await clearLocalData()
    await syncOnce('tok')
    expect((await db.tasks.get('t1'))?.title).toBe('Buy milk')
    expect(fake.log).toHaveLength(1)
  })

  it('merges a peer device file per field', async () => {
    await edit('t1', base, 1)
    await syncOnce('tok')
    const peer = (ms: number, fields: Record<string, unknown>) => ({
      v: 2,
      device: 'peer',
      records: { task: [{ id: 't1', ...fields, _clock: Object.fromEntries(Object.keys(fields).map((k) => [k, hlc(ms, 'peer')])) }] },
    })
    fake.put('p1', 'device-peer.json', peer(5, { due: '2026-12-20' }))
    await edit('t1', { title: 'Oat milk' }, 6)
    await syncOnce('tok')
    const task = await db.tasks.get('t1')
    expect(task?.title).toBe('Oat milk')
    expect(task?.due).toBe('2026-12-20')
  })

  it('recreates its file when it was deleted from Drive', async () => {
    await edit('t1', base, 1)
    await syncOnce('tok')
    fake.files.clear()
    await edit('t1', { title: 'Oat milk' }, 2)
    await syncOnce('tok')
    expect(await ownFiles()).toHaveLength(1)
  })
})
