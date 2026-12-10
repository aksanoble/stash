import Dexie, { type EntityTable } from 'dexie'
import type { DateStr } from './lib/dates'
import type { Priority } from './lib/parse'
import type { Recurrence } from './lib/recurrence'

type Clock = Record<string, string>

export interface Project {
  id: string
  name: string
  order: number
  deleted: 0 | 1
  createdAt: number
  updatedAt: number
  _clock?: Clock
}

export interface Task {
  id: string
  title: string
  projectId: string | null
  due: DateStr | null
  dueTime: string | null
  recurrence: Recurrence | null
  priority: Priority
  completed: 0 | 1
  completedAt: number | null
  deleted: 0 | 1
  createdAt: number
  updatedAt: number
  _clock?: Clock
}

export type Entity = 'task' | 'project'

export interface Op {
  seq?: number
  hlc: string
  entity: Entity
  id: string
  fields: Record<string, unknown>
}

export interface Meta {
  key: string
  value: unknown
}

export const db = new Dexie('drive-todo') as Dexie & {
  tasks: EntityTable<Task, 'id'>
  projects: EntityTable<Project, 'id'>
  outbox: EntityTable<Op, 'seq'>
  meta: EntityTable<Meta, 'key'>
}

db.version(1).stores({
  tasks: 'id, projectId, due, completed, deleted',
  projects: 'id, order, deleted',
})

db.version(2).stores({
  outbox: '++seq',
  meta: 'key',
})

export const tableFor = (entity: Entity) => (entity === 'task' ? db.tasks : db.projects) as EntityTable<Task | Project, 'id'>

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined
}

export async function setMeta(key: string, value: unknown) {
  await db.meta.put({ key, value })
}

let device: Promise<string> | null = null

export function deviceId(): Promise<string> {
  device ??= db.transaction('rw', db.meta, async () => {
    const existing = await getMeta<string>('deviceId')
    if (existing) return existing
    const id = crypto.randomUUID()
    await setMeta('deviceId', id)
    return id
  })
  return device
}
