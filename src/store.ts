import { db, deviceId, tableFor, type Entity, type Project, type Task } from './db'
import { todayStr } from './lib/dates'
import type { QuickAddResult } from './lib/parse'
import { nextOccurrence } from './lib/recurrence'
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
    else await table.put({ id, ...fields, _clock } as Task | Project)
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

export async function addProject(name: string): Promise<string> {
  const id = crypto.randomUUID()
  const order = await db.projects.count()
  await write('project', id, { name, order, deleted: 0, createdAt: now(), updatedAt: now() })
  return id
}

export async function updateProject(id: string, patch: Partial<Pick<Project, 'name' | 'order'>>) {
  await write('project', id, { ...patch, updatedAt: now() })
}

export async function deleteProject(id: string) {
  await write('project', id, { deleted: 1, updatedAt: now() })
  for (const t of await db.tasks.where('projectId').equals(id).toArray()) {
    await write('task', t.id, { deleted: 1, updatedAt: now() })
  }
}

export async function addTask(parsed: QuickAddResult, defaultProjectId: string | null = null): Promise<string> {
  const projectId = parsed.projectName ? await ensureProject(parsed.projectName) : defaultProjectId
  const id = crypto.randomUUID()
  await write('task', id, {
    title: parsed.title,
    projectId,
    due: parsed.due,
    dueTime: parsed.time,
    recurrence: parsed.recurrence,
    priority: parsed.priority,
    completed: 0,
    completedAt: null,
    deleted: 0,
    createdAt: now(),
    updatedAt: now(),
  })
  return id
}

export async function updateTask(id: string, patch: Partial<Omit<Task, 'id' | 'createdAt' | '_clock'>>) {
  await write('task', id, { ...patch, updatedAt: now() })
}

export async function completeTask(task: Task) {
  if (task.recurrence && task.due) {
    const next = nextOccurrence(task.recurrence, task.due, todayStr())
    if (next) return updateTask(task.id, { due: next })
  }
  return updateTask(task.id, { completed: 1, completedAt: now() })
}

export async function uncompleteTask(id: string) {
  await updateTask(id, { completed: 0, completedAt: null })
}

export async function deleteTask(id: string) {
  await updateTask(id, { deleted: 1 })
}
