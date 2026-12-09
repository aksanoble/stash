import Dexie, { type EntityTable } from 'dexie'
import type { DateStr } from './lib/dates'
import type { Priority } from './lib/parse'
import type { Recurrence } from './lib/recurrence'

export interface Project {
  id: string
  name: string
  order: number
  deleted: 0 | 1
  createdAt: number
  updatedAt: number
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
}

export const db = new Dexie('drive-todo') as Dexie & {
  tasks: EntityTable<Task, 'id'>
  projects: EntityTable<Project, 'id'>
}

db.version(1).stores({
  tasks: 'id, projectId, due, completed, deleted',
  projects: 'id, order, deleted',
})
