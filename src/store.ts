import { db, type Project, type Task } from './db'
import { todayStr } from './lib/dates'
import type { QuickAddResult } from './lib/parse'
import { nextOccurrence } from './lib/recurrence'

const now = () => Date.now()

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
  await db.projects.add({ id, name, order, deleted: 0, createdAt: now(), updatedAt: now() })
  return id
}

export async function updateProject(id: string, patch: Partial<Pick<Project, 'name' | 'order'>>) {
  await db.projects.update(id, { ...patch, updatedAt: now() })
}

export async function deleteProject(id: string) {
  await db.transaction('rw', db.projects, db.tasks, async () => {
    await db.projects.update(id, { deleted: 1, updatedAt: now() })
    await db.tasks.where('projectId').equals(id).modify({ deleted: 1, updatedAt: now() })
  })
}

export async function addTask(parsed: QuickAddResult, defaultProjectId: string | null = null): Promise<string> {
  const projectId = parsed.projectName ? await ensureProject(parsed.projectName) : defaultProjectId
  const id = crypto.randomUUID()
  await db.tasks.add({
    id,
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

export async function updateTask(id: string, patch: Partial<Omit<Task, 'id' | 'createdAt'>>) {
  await db.tasks.update(id, { ...patch, updatedAt: now() })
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
