import Dexie, { type EntityTable } from 'dexie'
import type { DateStr } from './lib/dates'
import type { Priority } from './lib/parse'
import type { Recurrence } from './lib/recurrence'

type Clock = Record<string, string>

export interface Project {
  id: string
  name: string
  color?: string
  archived?: 0 | 1
  favorite?: 0 | 1
  order: number
  deleted: 0 | 1
  createdAt: number
  updatedAt: number
  _clock?: Clock
}

export interface Task {
  id: string
  title: string
  description?: string
  projectId: string | null
  due: DateStr | null
  dueTime: string | null
  recurrence: Recurrence | null
  priority: Priority
  order?: number
  completed: 0 | 1
  completedAt: number | null
  deleted: 0 | 1
  createdAt: number
  updatedAt: number
  _clock?: Clock
}

export interface Completion {
  id: string
  taskId: string
  title: string
  projectId: string | null
  due: DateStr | null
  recurring: 0 | 1
  completedAt: number
  deleted: 0 | 1
  _clock?: Clock
}

export interface Filter {
  id: string
  name: string
  query: string
  description?: string
  color: string
  favorite: 0 | 1
  order: number
  deleted: 0 | 1
  createdAt: number
  updatedAt: number
  _clock?: Clock
}

export type Entity = 'task' | 'project' | 'completion' | 'filter'
export type AnyRecord = Task | Project | Completion | Filter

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
  completions: EntityTable<Completion, 'id'>
  filters: EntityTable<Filter, 'id'>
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

db.version(3).stores({
  completions: 'id, taskId, completedAt, deleted',
})

db.version(4).stores({
  filters: 'id, order, deleted',
})

export const tableFor = (entity: Entity) =>
  ({ task: db.tasks, project: db.projects, completion: db.completions, filter: db.filters })[entity] as EntityTable<AnyRecord, 'id'>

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
