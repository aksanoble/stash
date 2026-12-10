import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState, type FormEvent } from 'react'
import { QuickAddForm } from './components/QuickAddForm'
import { SyncStatus } from './components/SyncStatus'
import { TaskEditor } from './components/TaskEditor'
import { TaskItem } from './components/TaskItem'
import { db, type Task } from './db'
import { formatDayHeading, todayStr } from './lib/dates'
import { addProject, deleteProject, updateProject } from './store'

type View = { kind: 'inbox' } | { kind: 'today' } | { kind: 'upcoming' } | { kind: 'project'; id: string }

interface Section {
  title: string | null
  tasks: Task[]
}

const byDue = (a: Task, b: Task) =>
  (a.due ?? '9999').localeCompare(b.due ?? '9999') ||
  (a.dueTime ?? '99').localeCompare(b.dueTime ?? '99') ||
  a.priority - b.priority ||
  a.createdAt - b.createdAt

function buildSections(view: View, tasks: Task[]): Section[] {
  const today = todayStr()
  const sorted = [...tasks].sort(byDue)
  const overdue = sorted.filter((t) => t.due !== null && t.due < today)
  switch (view.kind) {
    case 'inbox':
      return [{ title: null, tasks: sorted.filter((t) => t.projectId === null) }]
    case 'project':
      return [{ title: null, tasks: sorted.filter((t) => t.projectId === view.id) }]
    case 'today':
      return [
        { title: 'Overdue', tasks: overdue },
        { title: formatDayHeading(today), tasks: sorted.filter((t) => t.due === today) },
      ]
    case 'upcoming': {
      const groups = new Map<string, Task[]>()
      for (const t of sorted) {
        if (t.due === null || t.due < today) continue
        groups.set(t.due, [...(groups.get(t.due) ?? []), t])
      }
      return [
        { title: 'Overdue', tasks: overdue },
        ...[...groups].map(([due, ts]) => ({ title: formatDayHeading(due), tasks: ts })),
      ]
    }
  }
}

export default function App() {
  const [view, setView] = useState<View>({ kind: 'today' })
  const [quickAdd, setQuickAdd] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [newProject, setNewProject] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const tasks = useLiveQuery(() => db.tasks.where('deleted').equals(0).filter((t) => !t.completed).toArray(), []) ?? []
  const projects = useLiveQuery(() => db.projects.where('deleted').equals(0).sortBy('order'), []) ?? []

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'q') {
        e.preventDefault()
        setQuickAdd(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => setConfirmDelete(false), [view])

  const today = todayStr()
  const project = view.kind === 'project' ? projects.find((p) => p.id === view.id) : undefined
  const projectNames = new Map(projects.map((p) => [p.id, p.name]))
  const sections = buildSections(view, tasks).filter((s) => s.tasks.length || s.title === null)
  const title = { inbox: 'Inbox', today: 'Today', upcoming: 'Upcoming', project: project?.name ?? '' }[view.kind]
  const showProject = view.kind !== 'project' && view.kind !== 'inbox'
  const counts = {
    inbox: tasks.filter((t) => t.projectId === null).length,
    today: tasks.filter((t) => t.due !== null && t.due <= today).length,
  }

  const submitProject = async (e: FormEvent) => {
    e.preventDefault()
    const name = newProject?.trim()
    setNewProject(null)
    if (name) setView({ kind: 'project', id: await addProject(name) })
  }

  const nav = (v: View, label: string, count?: number) => {
    const active = v.kind === view.kind && (v.kind !== 'project' || (view.kind === 'project' && v.id === view.id))
    return (
      <button key={v.kind === 'project' ? v.id : v.kind} className={active ? 'nav active' : 'nav'} onClick={() => setView(v)}>
        <span>{label}</span>
        {count ? <span className="count">{count}</span> : null}
      </button>
    )
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <button className="add-task" onClick={() => setQuickAdd(true)}>
          + Add task <kbd>Q</kbd>
        </button>
        {nav({ kind: 'inbox' }, 'Inbox', counts.inbox)}
        {nav({ kind: 'today' }, 'Today', counts.today)}
        {nav({ kind: 'upcoming' }, 'Upcoming')}
        <div className="sidebar-heading">
          <span>Projects</span>
          <button className="icon" aria-label="Add project" onClick={() => setNewProject('')}>
            +
          </button>
        </div>
        {projects.map((p) =>
          nav(
            { kind: 'project', id: p.id },
            `# ${p.name}`,
            tasks.filter((t) => t.projectId === p.id).length,
          ),
        )}
        {newProject !== null && (
          <form onSubmit={submitProject}>
            <input
              className="sidebar-input"
              autoFocus
              value={newProject}
              placeholder="Project name"
              onChange={(e) => setNewProject(e.target.value)}
              onBlur={submitProject}
              onKeyDown={(e) => e.key === 'Escape' && setNewProject(null)}
            />
          </form>
        )}
        <span className="spacer" />
        <SyncStatus />
      </aside>

      <main className="main">
        <header className="main-header">
          {renaming !== null && project ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (renaming.trim()) await updateProject(project.id, { name: renaming.trim() })
                setRenaming(null)
              }}
            >
              <input className="title-input" autoFocus value={renaming} onChange={(e) => setRenaming(e.target.value)} />
            </form>
          ) : (
            <h1>{title}</h1>
          )}
          {project && renaming === null && (
            <div className="header-actions">
              <button onClick={() => setRenaming(project.name)}>Rename</button>
              <button
                className="danger"
                onClick={async () => {
                  if (!confirmDelete) return setConfirmDelete(true)
                  await deleteProject(project.id)
                  setView({ kind: 'inbox' })
                }}
              >
                {confirmDelete ? 'Delete project and its tasks?' : 'Delete'}
              </button>
            </div>
          )}
        </header>

        {sections.map((s, i) => (
          <section key={s.title ?? i}>
            {s.title && <h2 className={s.title === 'Overdue' ? 'overdue' : undefined}>{s.title}</h2>}
            <ul className="tasks">
              {s.tasks.map((t) => (
                <TaskItem
                  key={t.id}
                  task={t}
                  projectName={showProject ? (t.projectId ? projectNames.get(t.projectId) : 'Inbox') : undefined}
                  onOpen={setEditing}
                />
              ))}
            </ul>
          </section>
        ))}
        {sections.every((s) => !s.tasks.length) && <p className="empty">Nothing here. Press Q to add a task.</p>}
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
      {editing && <TaskEditor task={editing} projects={projects} onClose={() => setEditing(null)} />}
    </div>
  )
}
