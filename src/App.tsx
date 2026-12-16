import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { CompletionRow } from './components/CompletionRow'
import { ConfirmDialog } from './components/ConfirmDialog'
import { FilterDialog } from './components/FilterDialog'
import { ImportDialog } from './components/ImportDialog'
import { InlineAdd } from './components/InlineAdd'
import { ContextMenu, Menu } from './components/Menu'
import { ProjectDialog } from './components/ProjectDialog'
import { ProfileMenu } from './components/ProfileMenu'
import { Welcome } from './components/Welcome'
import { isDesktop, syncConfigured } from './sync/auth'
import { useSync } from './sync/useSync'
import { QuickAddForm } from './components/QuickAddForm'
import { TaskItem } from './components/TaskItem'
import { TaskView } from './components/TaskView'
import { ShortcutDialog } from './components/ShortcutDialog'
import { ThemeDialog } from './components/ThemeDialog'
import { useUpdate } from './lib/useUpdate'
import { db, type Completion, type Filter, type Project, type Task } from './db'
import { colorHex } from './lib/colors'
import { applyFilter, type FilterContext } from './lib/filter'
import { addDays, formatDate, formatDayHeading, toDateStr, todayStr, type DateStr } from './lib/dates'
import {
  byManual,
  bySmart,
  countChanges,
  DEFAULT_DISPLAY,
  groupTasks,
  sortTasks,
  type Direction,
  type DisplayPrefs,
  type Grouping,
  type Sorting,
  type TaskGroup,
} from './lib/sort'
import {
  addFilter,
  addProject,
  completeTask,
  deleteFilter,
  deleteProject,
  deleteTask,
  duplicateTask,
  uncompleteTask,
  undoComplete,
  updateFilter,
  updateProject,
} from './store'
import { Icon, type IconName } from './components/Icon'

type View =
  | { kind: 'inbox' }
  | { kind: 'today' }
  | { kind: 'upcoming' }
  | { kind: 'reporting' }
  | { kind: 'search' }
  | { kind: 'projects' }
  | { kind: 'project'; id: string }
  | { kind: 'filters' }
  | { kind: 'filter'; id: string }

interface Group {
  key: string
  title: string | null
  overdue?: boolean
  error?: string
  tasks: Task[]
  completedTasks?: Task[]
  completions?: Completion[]
  add?: { projectId: string | null; due: DateStr | null }
}

interface Toast {
  text: string
  undo: () => Promise<unknown>
}

const byDue = (a: Task, b: Task) =>
  (a.due ?? '9999').localeCompare(b.due ?? '9999') ||
  (a.dueTime ?? '99').localeCompare(b.dueTime ?? '99') ||
  a.priority - b.priority ||
  orderOf(a) - orderOf(b)

const orderOf = (t: Task) => t.order ?? t.createdAt

function orderNear(list: Task[], anchor: Task, where: 'above' | 'below') {
  const i = list.findIndex((t) => t.id === anchor.id)
  const other = list[where === 'above' ? i - 1 : i + 1]
  return other ? (orderOf(anchor) + orderOf(other)) / 2 : orderOf(anchor) + (where === 'above' ? -1 : 1)
}

const byCompletedAt = (a: Task, b: Task) => (b.completedAt ?? 0) - (a.completedAt ?? 0)
const dayOf = (ms: number) => toDateStr(new Date(ms))
const viewKey = (v: View) => (v.kind === 'project' || v.kind === 'filter' ? `${v.kind}:${v.id}` : v.kind)
const sameView = (a: View, b: View) => viewKey(a) === viewKey(b)

function readDisplay(key: string): DisplayPrefs {
  try {
    const raw = localStorage.getItem(`display:${key}`)
    if (raw === 'completed') return { ...DEFAULT_DISPLAY, completed: true }
    return raw ? { ...DEFAULT_DISPLAY, ...JSON.parse(raw) } : DEFAULT_DISPLAY
  } catch {
    return DEFAULT_DISPLAY
  }
}

function writeDisplay(key: string, prefs: DisplayPrefs) {
  try {
    if (countChanges(prefs) || prefs.completed) localStorage.setItem(`display:${key}`, JSON.stringify(prefs))
    else localStorage.removeItem(`display:${key}`)
  } catch {
    // preference is optional
  }
}

const DATE_QUERY = /\b(today|tomorrow|yesterday|overdue|od|date|due|days?|no time|recurring)\b/i
const byPriorityDefault = (a: Task, b: Task) => a.priority - b.priority || bySmart(a, b)

export default function App() {
  const sync = useSync()
  const [view, setView] = useState<View>({ kind: 'today' })
  const [quickAdd, setQuickAdd] = useState(false)
  const [openTaskId, setOpenTaskId] = useState<string | null>(null)
  const [projectDialog, setProjectDialog] = useState<{ project?: Project; order?: number } | null>(null)
  const [deletingProject, setDeletingProject] = useState<Project | null>(null)
  const [archivingProject, setArchivingProject] = useState<Project | null>(null)
  const [projectQuery, setProjectQuery] = useState('')
  const [themeOpen, setThemeOpen] = useState(false)
  const [shortcutOpen, setShortcutOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const update = useUpdate()
  const [archivedOnly, setArchivedOnly] = useState(false)
  const [projectCtx, setProjectCtx] = useState<{ project: Project; x: number; y: number } | null>(null)
  const [deletingTask, setDeletingTask] = useState<Task | null>(null)
  const [filterDialog, setFilterDialog] = useState<{ filter?: Filter; order?: number } | null>(null)
  const [deletingFilter, setDeletingFilter] = useState<Filter | null>(null)
  const [insert, setInsert] = useState<{ anchorId: string; where: 'above' | 'below' } | null>(null)
  const [displayPrefs, setDisplayPrefs] = useState<Record<string, DisplayPrefs>>({})
  const [query, setQuery] = useState('')
  const [searchCompleted, setSearchCompleted] = useState(false)
  const [reportProject, setReportProject] = useState('all')
  const [toast, setToast] = useState<Toast | null>(null)
  const toastRef = useRef<Toast | null>(null)
  const toastTimer = useRef<number>(undefined)

  const tasks = useLiveQuery(() => db.tasks.where('deleted').equals(0).toArray(), []) ?? []
  const allProjects = useLiveQuery(() => db.projects.where('deleted').equals(0).sortBy('order'), []) ?? []
  const completions = useLiveQuery(() => db.completions.where('deleted').equals(0).toArray(), []) ?? []
  const filters = useLiveQuery(() => db.filters.where('deleted').equals(0).sortBy('order'), []) ?? []

  const projects = allProjects.filter((p) => !p.archived)
  const archived = allProjects.filter((p) => p.archived)
  const archivedIds = new Set(archived.map((p) => p.id))
  const visible = tasks.filter((t) => t.title !== undefined && !(t.projectId && archivedIds.has(t.projectId)))
  const active = visible.filter((t) => !t.completed).sort(byDue)
  const completedTasks = visible.filter((t) => t.completed).sort(byCompletedAt)
  const projectMeta = new Map(allProjects.map((p) => [p.id, { name: p.name, color: colorHex(p.color) }]))
  const inboxMeta = { name: 'Inbox', color: colorHex(undefined) }
  const filterCtx: FilterContext = {
    now: new Date(),
    projectName: (id) => (id ? (projectMeta.get(id)?.name ?? '') : 'Inbox'),
  }
  const runFilter = (f: Filter) => applyFilter(f.query, active, filterCtx)
  const filterCount = (f: Filter) => {
    const r = runFilter(f)
    return r.lists ? new Set(r.lists.flatMap((l) => l.tasks.map((t) => t.id))).size : 0
  }

  const showToast = (t: Toast | null) => {
    window.clearTimeout(toastTimer.current)
    toastRef.current = t
    setToast(t)
    if (t) {
      toastTimer.current = window.setTimeout(() => {
        toastRef.current = null
        setToast(null)
      }, 5000)
    }
  }

  const undo = async () => {
    const t = toastRef.current
    if (!t) return
    showToast(null)
    await t.undo()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      const typing = !!el.closest('input, textarea, select')
      if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !typing && toastRef.current) {
        e.preventDefault()
        undo()
        return
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey || openTaskId) return
      if (e.key === 'q') {
        e.preventDefault()
        setQuickAdd(true)
      } else if (e.key === '/') {
        e.preventDefault()
        setView({ kind: 'search' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const toggle = async (task: Task) => {
    if (task.completed) return uncompleteTask(task.id)
    const done = await completeTask(task)
    showToast({
      text: done.next ? `Task completed · next ${formatDate(done.next)}` : 'Task completed',
      undo: () => undoComplete(task, done),
    })
  }

  const today = todayStr()
  const display = displayPrefs[viewKey(view)] ?? readDisplay(viewKey(view))
  const setDisplay = (patch: Partial<DisplayPrefs>) => {
    const next = patch === DEFAULT_DISPLAY ? DEFAULT_DISPLAY : { ...display, ...patch }
    setDisplayPrefs((d) => ({ ...d, [viewKey(view)]: next }))
    writeDisplay(viewKey(view), next)
  }
  const showCompleted = display.completed
  const sorted = (list: Task[], base: (a: Task, b: Task) => number) => sortTasks(list, display.sorting, display.direction, base)
  const grouped = (list: Task[], base: (a: Task, b: Task) => number, add?: (g: TaskGroup) => Group['add']): Group[] | null =>
    display.grouping === 'none'
      ? null
      : groupTasks(list, display.grouping, today).map((g) => ({
          ...g,
          tasks: sorted(g.tasks, base),
          add: add?.(g),
        }))
  const project = view.kind === 'project' ? allProjects.find((p) => p.id === view.id) : undefined
  const filter = view.kind === 'filter' ? filters.find((f) => f.id === view.id) : undefined
  const todaysCompletions = completions.filter((c) => dayOf(c.completedAt) === today).sort((a, b) => b.completedAt - a.completedAt)

  function buildGroups(): Group[] {
    const overdue: Group = { key: 'overdue', title: 'Overdue', overdue: true, tasks: active.filter((t) => t.due !== null && t.due < today) }
    switch (view.kind) {
      case 'inbox':
      case 'project': {
        const projectId = view.kind === 'project' ? view.id : null
        if (project?.archived) {
          const open = tasks.filter((t) => t.projectId === projectId && !t.completed && !t.deleted).sort(byManual)
          return [{ key: 'list', title: null, tasks: open }]
        }
        const list = active.filter((t) => t.projectId === projectId)
        const byGroup = grouped(list, byManual, (g) => ({
          projectId,
          due: g.due ?? null,
        }))
        if (byGroup) return byGroup
        return [
          {
            key: 'list',
            title: null,
            tasks: sorted(list, byManual),
            completedTasks: showCompleted ? completedTasks.filter((t) => t.projectId === projectId) : undefined,
            add: { projectId, due: null },
          },
        ]
      }
      case 'today': {
        const byGroup = grouped(
          active.filter((t) => t.due !== null && t.due <= today),
          bySmart,
          (g) => (g.overdue ? undefined : { projectId: null, due: g.due ?? today }),
        )
        if (byGroup) return byGroup
        return [
          { ...overdue, tasks: sorted(overdue.tasks, bySmart) },
          {
            key: today,
            title: formatDayHeading(today),
            tasks: sorted(
              active.filter((t) => t.due === today),
              bySmart,
            ),
            completions: showCompleted ? todaysCompletions : undefined,
            add: { projectId: null, due: today },
          },
        ]
      }
      case 'upcoming': {
        const days = new Set(Array.from({ length: 7 }, (_, i) => addDays(today, i)))
        for (const t of active) if (t.due && t.due >= today) days.add(t.due)
        return [
          { ...overdue, tasks: sorted(overdue.tasks, bySmart) },
          ...[...days].sort().map((day) => ({
            key: day,
            title: formatDayHeading(day),
            tasks: sorted(
              active.filter((t) => t.due === day),
              bySmart,
            ),
            completions: showCompleted && day === today ? todaysCompletions : undefined,
            add: { projectId: null, due: day },
          })),
        ]
      }
      case 'filter': {
        if (!filter) return []
        const r = runFilter(filter)
        if (!r.lists) return [{ key: 'error', title: null, error: r.error, tasks: [] }]
        const base = DATE_QUERY.test(filter.query) ? bySmart : byPriorityDefault
        if (r.lists.length === 1) {
          const byGroup = grouped(r.lists[0].tasks, base)
          if (byGroup) return byGroup
        }
        return r.lists.map((l, i) => ({
          key: `list${i}`,
          title: r.lists.length > 1 ? l.label : null,
          tasks: sorted(l.tasks, base),
        }))
      }
      case 'search': {
        const q = query.trim().toLowerCase()
        if (!q) return []
        const match = (t: Task) => t.title.toLowerCase().includes(q) || (t.description ?? '').toLowerCase().includes(q)
        return [
          { key: 'results', title: null, tasks: active.filter(match) },
          ...(searchCompleted
            ? [
                {
                  key: 'completed',
                  title: 'Completed',
                  tasks: [],
                  completedTasks: completedTasks.filter(match),
                },
              ]
            : []),
        ]
      }
      default:
        return []
    }
  }

  const groups = buildGroups()
  const flat = groups.flatMap((g) => [...g.tasks, ...(g.completedTasks ?? [])])
  const openIndex = openTaskId ? flat.findIndex((t) => t.id === openTaskId) : -1
  const showProjectLabel = view.kind !== 'project' && view.kind !== 'inbox'
  const hasDisplay = ['inbox', 'project', 'today', 'upcoming', 'filter'].includes(view.kind) && !project?.archived
  const defaultSortLabel = view.kind === 'filter' ? 'Default' : view.kind === 'today' || view.kind === 'upcoming' ? 'Smart' : 'Manual'
  const displayChanges = countChanges(display)
  const counts = {
    inbox: active.filter((t) => t.projectId === null).length,
    today: active.filter((t) => t.due !== null && t.due <= today).length,
  }
  const title = {
    inbox: 'Inbox',
    today: 'Today',
    upcoming: 'Upcoming',
    reporting: 'Completed tasks',
    search: 'Search',
    projects: 'My Projects',
    project: project?.name ?? '',
    filters: 'Filters & Labels',
    filter: filter?.name ?? '',
  }[view.kind]

  const titleIcon = (
    { today: 'today', inbox: 'inbox', upcoming: 'upcoming', project: 'hash', filter: 'filter' } as Record<string, IconName>
  )[view.kind]

  const nav = (v: View, label: string, icon: IconName, count?: number, color?: string) => (
    <button key={viewKey(v)} className={sameView(v, view) ? 'nav active' : 'nav'} onClick={() => setView(v)}>
      <span className="nav-label">
        <span className="nav-icon" style={color ? { color } : undefined}>
          <Icon name={icon} />
        </span>
        <span className="nav-text">{label}</span>
      </span>
      {count ? <span className="count">{count}</span> : null}
    </button>
  )

  const renderTask = (t: Task, g: Group) => {
    const item = (
      <TaskItem
        key={t.id}
        task={t}
        project={showProjectLabel ? (t.projectId ? projectMeta.get(t.projectId) : inboxMeta) : undefined}
        projects={projects}
        onOpen={(task) => setOpenTaskId(task.id)}
        onToggle={toggle}
        onInsert={(task, where) => setInsert({ anchorId: task.id, where })}
        onDuplicate={(task) => duplicateTask(task, orderNear(g.tasks, task, 'below'))}
        onDelete={setDeletingTask}
        readOnly={!!project?.archived}
      />
    )
    if (insert?.anchorId !== t.id) return item
    const editor = (
      <li key={`insert:${t.id}`} className="inline-editor">
        <QuickAddForm
          variant="inline"
          defaultProjectId={g.add ? g.add.projectId : t.projectId}
          defaultDue={g.add ? g.add.due : t.due}
          order={orderNear(g.tasks, t, insert.where)}
          onDone={() => setInsert(null)}
          onCancel={() => setInsert(null)}
        />
      </li>
    )
    return insert.where === 'above' ? [editor, item] : [item, editor]
  }

  const renderReporting = () => {
    const list = completions
      .filter((c) => reportProject === 'all' || (c.projectId ?? 'inbox') === reportProject)
      .sort((a, b) => b.completedAt - a.completedAt)
    const days = new Map<string, Completion[]>()
    for (const c of list) days.set(dayOf(c.completedAt), [...(days.get(dayOf(c.completedAt)) ?? []), c])
    return (
      <>
        <div className="filters">
          <select className="field-select" value={reportProject} onChange={(e) => setReportProject(e.target.value)}>
            <option value="all">All projects</option>
            <option value="inbox">Inbox</option>
            {allProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        {[...days].map(([day, cs]) => (
          <section key={day}>
            <h2>{formatDayHeading(day)}</h2>
            <ul className="tasks">
              {cs.map((c) => (
                <CompletionRow
                  key={c.id}
                  completion={c}
                  showTime
                  projectName={c.projectId ? projectMeta.get(c.projectId)?.name : 'Inbox'}
                />
              ))}
            </ul>
          </section>
        ))}
        {!list.length && <p className="empty">No completed tasks yet.</p>}
      </>
    )
  }

  const filterOrderNear = (f: Filter, where: 'above' | 'below') => {
    const i = filters.findIndex((x) => x.id === f.id)
    const other = filters[where === 'above' ? i - 1 : i + 1]
    return other ? (f.order + other.order) / 2 : f.order + (where === 'above' ? -1 : 1)
  }

  const filterMenu = (f: Filter, close: () => void, header = false) => {
    const run = (fn: () => unknown) => () => {
      close()
      fn()
    }
    return (
      <div className="task-menu">
        {!header && (
          <>
            <button className="menu-item" onClick={run(() => setFilterDialog({ order: filterOrderNear(f, 'above') }))}>
              <span>
                <span className="mi-icon">
                  <Icon name="above" size={18} />
                </span>
                Add filter above
              </span>
            </button>
            <button className="menu-item" onClick={run(() => setFilterDialog({ order: filterOrderNear(f, 'below') }))}>
              <span>
                <span className="mi-icon">
                  <Icon name="below" size={18} />
                </span>
                Add filter below
              </span>
            </button>
            <hr />
          </>
        )}
        <button className="menu-item" onClick={run(() => setFilterDialog({ filter: f }))}>
          <span>
            <span className="mi-icon">
              <Icon name="edit" size={18} />
            </span>
            Edit
          </span>
        </button>
        <button className="menu-item" onClick={run(() => updateFilter(f.id, { favorite: f.favorite ? 0 : 1 }))}>
          <span>
            <span className="mi-icon">
              <Icon name={f.favorite ? 'heartFilled' : 'heart'} size={18} />
            </span>
            {f.favorite ? 'Remove from favorites' : 'Add to favorites'}
          </span>
        </button>
        <button
          className="menu-item"
          onClick={run(async () => {
            const { name, query, description, color, favorite } = f
            const id = await addFilter({
              name: `Copy of ${name}`,
              query,
              description,
              color,
              favorite,
              order: filterOrderNear(f, 'below'),
            })
            if (header) setView({ kind: 'filter', id })
          })}
        >
          <span>
            <span className="mi-icon">
              <Icon name="duplicate" size={18} />
            </span>
            Duplicate
          </span>
        </button>
        <hr />
        <button className="menu-item danger" onClick={run(() => setDeletingFilter(f))}>
          <span>
            <span className="mi-icon">
              <Icon name="trash" size={18} />
            </span>
            Delete
          </span>
        </button>
      </div>
    )
  }

  const renderFilters = () => (
    <section>
      <div className="list-heading">
        <h2>My Filters</h2>
        <button className="icon-btn" title="Add filter" aria-label="Add filter" onClick={() => setFilterDialog({})}>
          +
        </button>
      </div>
      <ul className="project-list">
        {filters.map((f) => (
          <li key={f.id} className="filter-row">
            <button className="nav" onClick={() => setView({ kind: 'filter', id: f.id })}>
              <span className="nav-label">
                <span className="nav-icon" style={{ color: colorHex(f.color) }}>
                  <Icon name="filter" />
                </span>
                {f.name}
              </span>
              <span className="count">{filterCount(f) || ''}</span>
            </button>
            <span className="row-actions">
              <button
                className="icon-btn"
                title={f.favorite ? 'Remove from favorites' : 'Add to favorites'}
                onClick={() => updateFilter(f.id, { favorite: f.favorite ? 0 : 1 })}
              >
                {f.favorite ? '♥' : '♡'}
              </button>
              <button className="icon-btn" title="Edit" onClick={() => setFilterDialog({ filter: f })}>
                <Icon name="edit" size={18} />
              </button>
              <Menu label={<Icon name="more" size={18} />} title="More filter actions">
                {(close) => filterMenu(f, close)}
              </Menu>
            </span>
          </li>
        ))}
      </ul>
      {!filters.length && <p className="empty">No filters yet. Add one with a query like “today & p1”.</p>}
    </section>
  )

  const projectOrderNear = (p: Project, where: 'above' | 'below') => {
    const i = projects.findIndex((x) => x.id === p.id)
    const other = projects[where === 'above' ? i - 1 : i + 1]
    return other ? (p.order + other.order) / 2 : p.order + (where === 'above' ? -1 : 1)
  }

  const projectMenu = (p: Project, close: () => void, withInsert = true) => {
    const run = (fn: () => unknown) => () => {
      close()
      fn()
    }
    if (p.archived) {
      return (
        <div className="task-menu">
          <button className="menu-item" onClick={run(() => updateProject(p.id, { archived: 0 }))}>
            <span>
              <span className="mi-icon">
                <Icon name="unarchive" size={18} />
              </span>
              Unarchive
            </span>
          </button>
          <button className="menu-item danger" onClick={run(() => setDeletingProject(p))}>
            <span>
              <span className="mi-icon">
                <Icon name="trash" size={18} />
              </span>
              Delete
            </span>
          </button>
        </div>
      )
    }
    return (
      <div className="task-menu">
        {withInsert && (
          <>
            <button className="menu-item" onClick={run(() => setProjectDialog({ order: projectOrderNear(p, 'above') }))}>
              <span>
                <span className="mi-icon">
                  <Icon name="above" size={18} />
                </span>
                Add project above
              </span>
            </button>
            <button className="menu-item" onClick={run(() => setProjectDialog({ order: projectOrderNear(p, 'below') }))}>
              <span>
                <span className="mi-icon">
                  <Icon name="below" size={18} />
                </span>
                Add project below
              </span>
            </button>
            <hr />
          </>
        )}
        <button className="menu-item" onClick={run(() => setProjectDialog({ project: p }))}>
          <span>
            <span className="mi-icon">
              <Icon name="edit" size={18} />
            </span>
            Edit
          </span>
        </button>
        <button className="menu-item" onClick={run(() => updateProject(p.id, { favorite: p.favorite ? 0 : 1 }))}>
          <span>
            <span className="mi-icon">
              <Icon name={p.favorite ? 'heartFilled' : 'heart'} size={18} />
            </span>
            {p.favorite ? 'Remove from favorites' : 'Add to favorites'}
          </span>
        </button>
        <hr />
        <button className="menu-item" onClick={run(() => setArchivingProject(p))}>
          <span>
            <span className="mi-icon">
              <Icon name="archive" size={18} />
            </span>
            Archive
          </span>
        </button>
        <button className="menu-item danger" onClick={run(() => setDeletingProject(p))}>
          <span>
            <span className="mi-icon">
              <Icon name="trash" size={18} />
            </span>
            Delete
          </span>
        </button>
      </div>
    )
  }

  const projectCount = (p: Project) => active.filter((t) => t.projectId === p.id).length

  const projectRow = (p: Project, key = p.id) => (
    <div
      key={key}
      className={projectCtx?.project.id === p.id ? 'nav-row open' : 'nav-row'}
      onContextMenu={(e) => {
        e.preventDefault()
        setProjectCtx({ project: p, x: e.clientX, y: e.clientY })
      }}
    >
      {nav({ kind: 'project', id: p.id }, p.name, 'hash', projectCount(p), colorHex(p.color))}
      <button
        className="icon-btn row-menu"
        title="More project actions"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setProjectCtx({ project: p, x: r.left, y: r.bottom + 4 })
        }}
      >
        <Icon name="more" size={18} />
      </button>
    </div>
  )

  const renderProjects = () => {
    const q = projectQuery.trim().toLowerCase()
    const list = (archivedOnly ? archived : projects).filter((p) => p.name.toLowerCase().includes(q))
    return (
      <>
        <div className="search-bar">
          <input value={projectQuery} onChange={(e) => setProjectQuery(e.target.value)} placeholder="Search projects" />
        </div>
        <div className="projects-bar">
          <label className="toggle-label">
            <input type="checkbox" className="toggle" checked={archivedOnly} onChange={(e) => setArchivedOnly(e.target.checked)} />
            Archived projects only
          </label>
          {!archivedOnly && <button onClick={() => setProjectDialog({})}>+ Add project</button>}
        </div>
        <h2>
          {list.length} {list.length === 1 ? 'project' : 'projects'}
        </h2>
        <ul className="project-list">
          {list.map((p) => (
            <li key={p.id} className="filter-row">
              <button className="nav" onClick={() => setView({ kind: 'project', id: p.id })}>
                <span className="nav-label">
                  <span className="nav-icon" style={{ color: colorHex(p.color) }}>
                    <Icon name="hash" />
                  </span>
                  {p.name}
                </span>
                {!p.archived && <span className="count">{projectCount(p) || ''}</span>}
              </button>
              <span className="row-actions">
                <Menu label={<Icon name="more" size={18} />} title="More project actions">
                  {(close) => projectMenu(p, close, false)}
                </Menu>
              </span>
            </li>
          ))}
        </ul>
        {!list.length && <p className="empty">{archivedOnly ? 'No archived projects.' : 'No projects yet.'}</p>}
      </>
    )
  }

  if (syncConfigured && !sync.mode) return <Welcome sync={sync} />

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-top">
          <ProfileMenu
            sync={sync}
            onTheme={() => setThemeOpen(true)}
            onShortcut={isDesktop ? () => setShortcutOpen(true) : undefined}
            onReporting={() => setView({ kind: 'reporting' })}
            onImport={() => setImportOpen(true)}
          />
        </div>
        <button className="add-task" onClick={() => setQuickAdd(true)}>
          <span className="plus-circle">
            <Icon name="plus" size={16} />
          </span>
          Add task
        </button>
        {nav({ kind: 'search' }, 'Search', 'search')}
        {nav({ kind: 'inbox' }, 'Inbox', 'inbox', counts.inbox)}
        {nav({ kind: 'today' }, 'Today', 'today', counts.today)}
        {nav({ kind: 'upcoming' }, 'Upcoming', 'upcoming')}
        {nav({ kind: 'filters' }, 'Filters & Labels', 'filters')}
        {nav({ kind: 'reporting' }, 'Reporting', 'reporting')}
        {(projects.some((p) => p.favorite) || filters.some((f) => f.favorite)) && (
          <>
            <div className="sidebar-heading">
              <span className="heading-link">Favorites</span>
            </div>
            {projects.filter((p) => p.favorite).map((p) => projectRow(p, `fav:${p.id}`))}
            {filters
              .filter((f) => f.favorite)
              .map((f) => nav({ kind: 'filter', id: f.id }, f.name, 'filter', filterCount(f), colorHex(f.color)))}
          </>
        )}
        <div className="sidebar-heading">
          <button className="heading-link" onClick={() => setView({ kind: 'projects' })}>
            My Projects
          </button>
          <button className="icon reveal" aria-label="Add project" title="Add project" onClick={() => setProjectDialog({})}>
            <Icon name="plus" size={18} />
          </button>
        </div>
        {projects.map((p) => projectRow(p))}
        {update.ready && (
          <button className="update-ready" onClick={update.restart}>
            <Icon name="refresh" size={16} />
            Restart to update to {update.ready}
          </button>
        )}
      </aside>

      <main className="main">
        <header className="main-header">
          <span className="spacer" />
          {hasDisplay && (
            <Menu
              label={
                <>
                  <Icon name="display" size={18} />
                  {displayChanges ? `Display: ${displayChanges}` : 'Display'}
                </>
              }
              className="header-btn"
              title="View options"
            >
              {() => (
                <div className="display-menu">
                  <div className="menu-label">Sort</div>
                  {view.kind !== 'upcoming' && (
                    <label className="menu-select">
                      <span>Grouping</span>
                      <select value={display.grouping} onChange={(e) => setDisplay({ grouping: e.target.value as Grouping })}>
                        <option value="none">None</option>
                        <option value="date">Date</option>
                        <option value="added">Date added</option>
                        <option value="priority">Priority</option>
                      </select>
                    </label>
                  )}
                  <label className="menu-select">
                    <span>Sorting</span>
                    <select value={display.sorting} onChange={(e) => setDisplay({ sorting: e.target.value as Sorting })}>
                      <option value="default">{defaultSortLabel}</option>
                      <option value="name">Name</option>
                      <option value="date">Date</option>
                      <option value="added">Date added</option>
                      <option value="priority">Priority</option>
                    </select>
                  </label>
                  {display.sorting !== 'default' && (
                    <label className="menu-select">
                      <span>Direction</span>
                      <select value={display.direction} onChange={(e) => setDisplay({ direction: e.target.value as Direction })}>
                        <option value="asc">Ascending</option>
                        <option value="desc">Descending</option>
                      </select>
                    </label>
                  )}
                  {view.kind !== 'filter' && (
                    <>
                      <hr />
                      <label className="menu-toggle">
                        <span>Completed tasks</span>
                        <input type="checkbox" checked={showCompleted} onChange={(e) => setDisplay({ completed: e.target.checked })} />
                      </label>
                    </>
                  )}
                  {displayChanges > 0 && (
                    <>
                      <hr />
                      <button className="menu-item" onClick={() => setDisplay(DEFAULT_DISPLAY)}>
                        Reset all
                      </button>
                    </>
                  )}
                </div>
              )}
            </Menu>
          )}
          {filter && (
            <Menu label={<Icon name="more" />} className="header-btn" title="More filter actions">
              {(close) => filterMenu(filter, close, true)}
            </Menu>
          )}
          {project && (
            <Menu label={<Icon name="more" />} className="header-btn" title="More project actions">
              {(close) => projectMenu(project, close, false)}
            </Menu>
          )}
        </header>
        <div className="view-head">
          <h1>
            {titleIcon && (
              <span className="title-icon" style={project ? { color: colorHex(project.color) } : undefined}>
                <Icon name={titleIcon} size={view.kind === 'project' ? 20 : 22} />
              </span>
            )}
            {title}
          </h1>
          {view.kind === 'today' && counts.today > 0 && (
            <div className="view-sub">
              <Icon name="checkCircle" size={16} />
              {counts.today} {counts.today === 1 ? 'task' : 'tasks'}
            </div>
          )}
        </div>

        {view.kind === 'search' && (
          <div className="search-bar">
            <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tasks" />
            <label className="check-label">
              <input type="checkbox" checked={searchCompleted} onChange={(e) => setSearchCompleted(e.target.checked)} />
              Search completed tasks
            </label>
          </div>
        )}

        {!!project?.archived && (
          <div className="archived-banner">
            <span>▣ This project is archived</span>
            <button className="primary" onClick={() => updateProject(project.id, { archived: 0 })}>
              Unarchive
            </button>
          </div>
        )}

        {view.kind === 'reporting' && renderReporting()}
        {view.kind === 'projects' && renderProjects()}
        {view.kind === 'filters' && renderFilters()}
        {filter?.description && (
          <p className="view-desc" onClick={() => setFilterDialog({ filter })}>
            {filter.description}
          </p>
        )}

        {groups.map((g) =>
          g.overdue && !g.tasks.length ? null : (
            <section key={g.key}>
              {g.title && <h2 className={g.overdue ? 'overdue' : undefined}>{g.title}</h2>}
              {g.error && (
                <p className="empty">
                  {g.error}.{' '}
                  <button className="link" onClick={() => filter && setFilterDialog({ filter })}>
                    Edit filter
                  </button>
                </p>
              )}
              {view.kind === 'filter' && !g.error && !g.tasks.length && <p className="empty">No tasks match this filter.</p>}
              <ul className="tasks">
                {g.tasks.map((t) => renderTask(t, g))}
                {g.completedTasks?.map((t) => renderTask(t, g))}
                {g.completions?.map((c) => (
                  <CompletionRow
                    key={c.id}
                    completion={c}
                    projectName={c.projectId ? projectMeta.get(c.projectId)?.name : 'Inbox'}
                    onUncomplete={
                      !c.recurring && tasks.find((t) => t.id === c.taskId)?.completed ? () => uncompleteTask(c.taskId) : undefined
                    }
                  />
                ))}
              </ul>
              {g.add && <InlineAdd key={`${viewKey(view)}:${g.key}`} defaultProjectId={g.add.projectId} defaultDue={g.add.due} />}
            </section>
          ),
        )}
        {view.kind === 'search' && query.trim() && !flat.length && <p className="empty">No matching tasks.</p>}
      </main>

      {quickAdd && (
        <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && setQuickAdd(false)}>
          <div className="qa-modal">
            <QuickAddForm
              defaultProjectId={view.kind === 'project' ? view.id : null}
              onDone={() => setQuickAdd(false)}
              onCancel={() => setQuickAdd(false)}
            />
          </div>
        </div>
      )}

      {openTaskId && (
        <TaskView
          taskId={openTaskId}
          projects={projects}
          onClose={() => setOpenTaskId(null)}
          onPrev={openIndex > 0 ? () => setOpenTaskId(flat[openIndex - 1].id) : undefined}
          onNext={openIndex >= 0 && openIndex < flat.length - 1 ? () => setOpenTaskId(flat[openIndex + 1].id) : undefined}
          onToggle={toggle}
        />
      )}

      {projectDialog && (
        <ProjectDialog
          project={projectDialog.project}
          onCancel={() => setProjectDialog(null)}
          onSave={async (name, color) => {
            const { project: existing, order } = projectDialog
            setProjectDialog(null)
            if (existing) await updateProject(existing.id, { name, color })
            else
              setView({
                kind: 'project',
                id: await addProject(name, color, order),
              })
          }}
        />
      )}

      {projectCtx && (
        <ContextMenu x={projectCtx.x} y={projectCtx.y} onClose={() => setProjectCtx(null)}>
          {(close) => projectMenu(projectCtx.project, close)}
        </ContextMenu>
      )}

      {themeOpen && <ThemeDialog onClose={() => setThemeOpen(false)} />}
      {shortcutOpen && <ShortcutDialog onClose={() => setShortcutOpen(false)} />}
      {importOpen && <ImportDialog onClose={() => setImportOpen(false)} />}

      {archivingProject && (
        <ConfirmDialog
          title="Archive project?"
          confirmLabel="Archive"
          onCancel={() => setArchivingProject(null)}
          onConfirm={async () => {
            const p = archivingProject
            setArchivingProject(null)
            await updateProject(p.id, { archived: 1 })
          }}
        >
          <strong>{archivingProject.name}</strong> and its tasks will be hidden from your views. You can unarchive it anytime from My
          Projects.
        </ConfirmDialog>
      )}

      {deletingProject && (
        <ConfirmDialog
          title="Delete project?"
          confirmLabel="Delete"
          onCancel={() => setDeletingProject(null)}
          onConfirm={async () => {
            const p = deletingProject
            setDeletingProject(null)
            await deleteProject(p.id)
            if (view.kind === 'project' && view.id === p.id) setView({ kind: 'inbox' })
          }}
        >
          <strong>{deletingProject.name}</strong> and all its tasks will be permanently deleted.
        </ConfirmDialog>
      )}

      {filterDialog && (
        <FilterDialog
          filter={filterDialog.filter}
          tasks={active}
          ctx={filterCtx}
          onCancel={() => setFilterDialog(null)}
          onSave={async (fields) => {
            const { filter: existing, order } = filterDialog
            setFilterDialog(null)
            if (existing) await updateFilter(existing.id, fields)
            else
              setView({
                kind: 'filter',
                id: await addFilter({ ...fields, order }),
              })
          }}
        />
      )}

      {deletingFilter && (
        <ConfirmDialog
          title="Delete filter?"
          confirmLabel="Delete"
          onCancel={() => setDeletingFilter(null)}
          onConfirm={async () => {
            const f = deletingFilter
            setDeletingFilter(null)
            await deleteFilter(f.id)
            if (view.kind === 'filter' && view.id === f.id) setView({ kind: 'filters' })
          }}
        >
          The <strong>{deletingFilter.name}</strong> filter will be permanently deleted. Your tasks are not affected.
        </ConfirmDialog>
      )}

      {deletingTask && (
        <ConfirmDialog
          title="Delete task?"
          confirmLabel="Delete"
          onCancel={() => setDeletingTask(null)}
          onConfirm={async () => {
            const t = deletingTask
            setDeletingTask(null)
            await deleteTask(t.id)
          }}
        >
          <strong>{deletingTask.title}</strong> will be permanently deleted.
        </ConfirmDialog>
      )}

      {toast && (
        <div className="toast">
          <span>{toast.text}</span>
          <button className="link" onClick={undo}>
            Undo
          </button>
        </div>
      )}
    </div>
  )
}
