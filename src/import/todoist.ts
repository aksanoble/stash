import type { Entity, Op } from '../db'
import type { Priority } from '../lib/parse'
import { parseDue } from '../lib/parse'

const API = 'https://api.todoist.com/api/v1'
const MIN_GAP_MS = 950

export interface TodoistProject {
  id: string
  name: string
  color: string
  child_order: number
  inbox_project?: boolean
  is_archived: boolean
  is_favorite: boolean
  is_deleted?: boolean
}

export interface TodoistDue {
  date: string
  string: string
  is_recurring: boolean
}

export interface TodoistTask {
  id: string
  project_id: string
  content: string
  description: string
  due: TodoistDue | null
  priority: number
  child_order: number
  added_at: string
  is_deleted?: boolean
}

export interface TodoistFilter {
  id: string
  name: string
  query: string
  color: string
  description?: string
  is_favorite: boolean
  item_order: number
  is_deleted: boolean
}

const COLOR: Record<string, string> = {
  berry_red: 'magenta',
  red: 'red',
  orange: 'orange',
  yellow: 'yellow',
  olive_green: 'olive',
  lime_green: 'green',
  green: 'green',
  mint_green: 'mint',
  teal: 'teal',
  sky_blue: 'sky',
  light_blue: 'sky',
  blue: 'blue',
  grape: 'grape',
  violet: 'grape',
  lavender: 'grape',
  magenta: 'magenta',
  salmon: 'salmon',
  charcoal: 'charcoal',
  grey: 'charcoal',
  taupe: 'taupe',
}

export const mapColor = (c: string) => COLOR[c] ?? 'charcoal'
export const importId = (id: string) => `todoist:${id}`

export function mapTask(t: TodoistTask, projectId: string | null) {
  const [date, clock] = t.due ? t.due.date.split('T') : [null, undefined]
  const recurrence = t.due?.is_recurring ? parseDue(t.due.string).recurrence : null
  return {
    fields: {
      title: t.content,
      description: t.description,
      projectId,
      due: date,
      dueTime: clock ? clock.slice(0, 5) : null,
      recurrence,
      priority: (5 - t.priority) as Priority,
      order: t.child_order,
      completed: 0,
      completedAt: null,
      deleted: 0,
      createdAt: Date.parse(t.added_at),
    },
    unparsedRecurrence: !!t.due?.is_recurring && !recurrence,
  }
}

export class TodoistClient {
  private last = 0
  calls = 0
  private token: string

  constructor(token: string) {
    this.token = token
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    for (;;) {
      const wait = this.last + MIN_GAP_MS - Date.now()
      if (wait > 0) await sleep(wait)
      this.last = Date.now()
      this.calls++
      const res = await fetch(`${API}/${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${this.token}`, ...init?.headers },
      })
      if (res.status === 429) {
        const body = await res.json().catch(() => ({}))
        const retry = Number(res.headers.get('Retry-After') ?? body?.error_extra?.retry_after ?? 60)
        await sleep(Math.max(retry, 1) * 1000)
        continue
      }
      if (res.status === 401 || res.status === 403) throw new Error('Todoist rejected the API token')
      if (!res.ok) throw new Error(`Todoist API error ${res.status} on ${path.split('?')[0]}`)
      return res.json()
    }
  }

  async all<T>(path: string, params: Record<string, string> = {}): Promise<T[]> {
    const out: T[] = []
    let cursor: string | null = null
    do {
      const q = new URLSearchParams({ ...params, limit: '200', ...(cursor ? { cursor } : {}) })
      const page: { results: T[]; next_cursor: string | null } = await this.request(`${path}?${q}`)
      out.push(...page.results)
      cursor = page.next_cursor
    } while (cursor)
    return out
  }

  async filters(): Promise<TodoistFilter[]> {
    const body = new URLSearchParams({ sync_token: '*', resource_types: '["filters"]' })
    const res: { filters?: TodoistFilter[] } = await this.request('sync', { method: 'POST', body })
    return res.filters ?? []
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export interface ActiveData {
  projects: TodoistProject[]
  tasks: TodoistTask[]
  filters: TodoistFilter[]
}

export async function fetchActive(client: TodoistClient): Promise<ActiveData> {
  return {
    projects: await client.all<TodoistProject>('projects'),
    tasks: await client.all<TodoistTask>('tasks'),
    filters: await client.filters(),
  }
}

export interface ImportSummary {
  projects: number
  mergedProjects: string[]
  tasks: number
  filters: number
  unparsedRecurrence: string[]
}

export function buildActiveOps(data: ActiveData, existingByName: Map<string, string>, hlc: () => string, now = Date.now()) {
  const ops: Op[] = []
  const add = (entity: Entity, id: string, fields: Record<string, unknown>) => ops.push({ hlc: hlc(), entity, id, fields })
  const summary: ImportSummary = { projects: 0, mergedProjects: [], tasks: 0, filters: 0, unparsedRecurrence: [] }

  const projectIds = new Map<string, string | null>()
  for (const p of data.projects.filter((p) => !p.is_deleted)) {
    if (p.inbox_project) {
      projectIds.set(p.id, null)
      continue
    }
    const matched = existingByName.get(p.name.toLowerCase())
    if (matched) summary.mergedProjects.push(p.name)
    const id = matched ?? importId(p.id)
    projectIds.set(p.id, id)
    summary.projects++
    add('project', id, {
      name: p.name,
      color: mapColor(p.color),
      archived: p.is_archived ? 1 : 0,
      favorite: p.is_favorite ? 1 : 0,
      order: p.child_order,
      deleted: 0,
      ...(matched ? {} : { createdAt: now }),
      updatedAt: now,
    })
  }

  for (const t of data.tasks.filter((t) => !t.is_deleted)) {
    const m = mapTask(t, projectIds.get(t.project_id) ?? null)
    if (m.unparsedRecurrence) summary.unparsedRecurrence.push(`${t.content} (${t.due?.string})`)
    summary.tasks++
    add('task', importId(t.id), { ...m.fields, updatedAt: now })
  }

  for (const f of data.filters.filter((f) => !f.is_deleted)) {
    summary.filters++
    add('filter', importId(f.id), {
      name: f.name,
      query: f.query,
      description: f.description ?? '',
      color: mapColor(f.color),
      favorite: f.is_favorite ? 1 : 0,
      order: f.item_order,
      deleted: 0,
      createdAt: now,
      updatedAt: now,
    })
  }

  return { ops, summary }
}
