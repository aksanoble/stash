import { db, deviceId, tableFor, type AnyRecord, type Entity, type Filter, type Project, type Task } from './db'
import { buildActiveOps, type ActiveData, type ImportSummary } from './import/todoist'
import { todayStr } from './lib/dates'
import type { QuickAddResult } from './lib/parse'
import { nextOccurrence } from './lib/recurrence'
import { applyRemote } from './sync/engine'
import { tick } from './sync/hlc'

const now = () => Date.now()

async function write(entity: Entity, id: string, fields: Record<string, unknown>) {
  const hlc = tick(await deviceId())
  const table = tableFor(entity)
  await db.transaction('rw', table, db.outbox, async () => {
    const existing = await table.get(id)
    const _clock = { ...existing?._clock }
    for (const k of Object.keys(fields)) _clock[k] = hlc
    if (existing) await table.update(id, { ...fields, _clock })
    else await table.put({ id, ...fields, _clock } as AnyRecord)
    await db.outbox.add({ hlc, entity, id, fields })
  })
}

export async function ensureProject(name: string): Promise<string> {
  const existing = (await db.projects.where('deleted').equals(0).toArray()).find(
    (p) => p.name.toLowerCase() === name.toLowerCase(),
  )
  if (existing) return existing.id
  return addProject(name)
}

export async function addProject(name: string, color = 'charcoal', order?: number): Promise<string> {
  const id = crypto.randomUUID()
  order ??= await db.projects.count()
  await write('project', id, { name, color, archived: 0, order, deleted: 0, createdAt: now(), updatedAt: now() })
  return id
}

export async function updateProject(id: string, patch: Partial<Pick<Project, 'name' | 'order' | 'color' | 'archived' | 'favorite'>>) {
  await write('project', id, { ...patch, updatedAt: now() })
}

export async function deleteProject(id: string) {
  await write('project', id, { deleted: 1, updatedAt: now() })
  for (const t of await db.tasks.where('projectId').equals(id).toArray()) {
    await write('task', t.id, { deleted: 1, updatedAt: now() })
  }
}

export interface TaskFields {
  title: string
  description?: string
  projectId: string | null
  due: string | null
  dueTime: string | null
  recurrence: Task['recurrence']
  priority: Task['priority']
  order?: number
}

export async function createTask(f: TaskFields): Promise<string> {
  const id = crypto.randomUUID()
  await write('task', id, {
    title: f.title,
    description: f.description ?? '',
    projectId: f.projectId,
    due: f.due,
    dueTime: f.dueTime,
    recurrence: f.recurrence,
    priority: f.priority,
    order: f.order ?? now(),
    completed: 0,
    completedAt: null,
    deleted: 0,
    createdAt: now(),
    updatedAt: now(),
  })
  return id
}

export async function addTask(parsed: QuickAddResult, defaultProjectId: string | null = null, order?: number): Promise<string> {
  const projectId = parsed.projectName ? await ensureProject(parsed.projectName) : defaultProjectId
  return createTask({
    title: parsed.title,
    projectId,
    due: parsed.due,
    dueTime: parsed.time,
    recurrence: parsed.recurrence,
    priority: parsed.priority,
    order,
  })
}

export async function duplicateTask(task: Task, order: number): Promise<string> {
  return createTask({ ...task, order })
}

export async function updateTask(id: string, patch: Partial<Omit<Task, 'id' | 'createdAt' | '_clock'>>) {
  await write('task', id, { ...patch, updatedAt: now() })
}

export interface Completed {
  next: string | null
  completionId: string
}

export async function completeTask(task: Task): Promise<Completed> {
  const completionId = crypto.randomUUID()
  await write('completion', completionId, {
    taskId: task.id,
    title: task.title,
    projectId: task.projectId,
    due: task.due,
    recurring: task.recurrence ? 1 : 0,
    completedAt: now(),
    deleted: 0,
  })
  if (task.recurrence && task.due) {
    const next = nextOccurrence(task.recurrence, task.due, todayStr())
    if (next) {
      await updateTask(task.id, { due: next })
      return { next, completionId }
    }
  }
  await updateTask(task.id, { completed: 1, completedAt: now() })
  return { next: null, completionId }
}

export async function undoComplete(task: Task, done: Completed) {
  await write('completion', done.completionId, { deleted: 1 })
  if (done.next) await updateTask(task.id, { due: task.due })
  else await updateTask(task.id, { completed: 0, completedAt: null })
}

export async function uncompleteTask(id: string) {
  await updateTask(id, { completed: 0, completedAt: null })
  const latest = (await db.completions.where('taskId').equals(id).toArray())
    .filter((c) => !c.deleted)
    .sort((a, b) => b.completedAt - a.completedAt)[0]
  if (latest) await write('completion', latest.id, { deleted: 1 })
}

export async function deleteTask(id: string) {
  await updateTask(id, { deleted: 1 })
}

export type FilterFields = Pick<Filter, 'name' | 'query' | 'color' | 'favorite'> & { description?: string; order?: number }

export async function addFilter(f: FilterFields): Promise<string> {
  const id = crypto.randomUUID()
  await write('filter', id, { description: '', order: now(), ...f, deleted: 0, createdAt: now(), updatedAt: now() })
  return id
}

export async function updateFilter(id: string, patch: Partial<FilterFields>) {
  await write('filter', id, { ...patch, updatedAt: now() })
}

export async function deleteFilter(id: string) {
  await write('filter', id, { deleted: 1, updatedAt: now() })
}

export async function importTodoist(data: ActiveData): Promise<ImportSummary> {
  const device = await deviceId()
  const byName = new Map(
    (await db.projects.where('deleted').equals(0).toArray())
      .filter((p) => !p.id.startsWith('todoist:'))
      .map((p) => [p.name.toLowerCase(), p.id]),
  )
  const { ops, summary } = buildActiveOps(data, byName, () => tick(device))
  await db.transaction('rw', [db.tasks, db.projects, db.completions, db.filters, db.outbox], async () => {
    await applyRemote(ops)
    await db.outbox.bulkAdd(ops)
  })
  return summary
}
