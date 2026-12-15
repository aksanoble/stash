import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import type { Op } from '../src/db'
import { buildActiveOps, TodoistClient, type TodoistFilter, type TodoistProject, type TodoistTask } from '../src/import/todoist'
import * as drive from '../src/sync/drive'
import { snapshotOps, type Snapshot } from '../src/sync/snapshot'

const DEVICE = 'todoist-import'
const upload = process.argv.includes('--upload')

function env(name: string): string {
  const line = readFileSync('.env.local', 'utf8')
    .split('\n')
    .find((l) => l.startsWith(`${name}=`))
  if (!line) throw new Error(`${name} missing from .env.local`)
  return line.slice(name.length + 1).trim()
}

async function googleToken(): Promise<string> {
  const refresh = execFileSync('security', ['find-generic-password', '-s', 'app.drivetodo.desktop', '-a', 'google-refresh-token', '-w'], {
    encoding: 'utf8',
  }).trim()
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: env('VITE_GOOGLE_CLIENT_ID'),
      client_secret: env('GOOGLE_CLIENT_SECRET'),
      refresh_token: refresh,
      grant_type: 'refresh_token',
    }),
  })
  if (!res.ok) throw new Error(`Google token refresh failed: ${res.status}`)
  return ((await res.json()) as { access_token: string }).access_token
}

async function existingState(token: string) {
  const projects = new Map<string, { name?: string; deleted?: number; clock: Record<string, string> }>()
  let maxMs = 0
  const files = (await drive.listFiles(token)).filter((f) => f.name.startsWith('ops-') || f.name.startsWith('device-'))
  for (const f of files) {
    const ops = f.name.startsWith('device-')
      ? snapshotOps(await drive.downloadGzip<Snapshot>(token, f.id))
      : (await drive.download<{ ops: Op[] }>(token, f.id)).ops
    for (const op of ops) {
      maxMs = Math.max(maxMs, Number(op.hlc.split(':')[0]))
      if (op.entity !== 'project') continue
      const p = projects.get(op.id) ?? { clock: {} }
      for (const [k, v] of Object.entries(op.fields)) {
        if (k !== 'name' && k !== 'deleted') continue
        if (p.clock[k] && p.clock[k] >= op.hlc) continue
        p.clock[k] = op.hlc
        ;(p as Record<string, unknown>)[k] = v
      }
      projects.set(op.id, p)
    }
  }
  const byName = new Map<string, string>()
  for (const [id, p] of projects) if (p.name && !p.deleted && !id.startsWith('todoist:')) byName.set(p.name.toLowerCase(), id)
  return { byName, maxMs, files: files.length }
}

async function main() {
  const todoist = new TodoistClient(readFileSync(`${homedir()}/.config/stash/todoist-token`, 'utf8').trim())
  console.log('Fetching from Todoist…')
  const data = {
    projects: await todoist.all<TodoistProject>('projects'),
    tasks: await todoist.all<TodoistTask>('tasks'),
    filters: await todoist.filters().then((f): TodoistFilter[] => f),
  }
  console.log(`Todoist calls: ${todoist.calls}`)

  const token = await googleToken()
  const state = await existingState(token)
  console.log(`Read ${state.files} existing sync files on Drive`)

  const startMs = Math.max(Date.now(), state.maxMs + 1)
  let counter = 0
  const hlc = () => `${String(startMs).padStart(15, '0')}:${String(counter++).padStart(5, '0')}:${DEVICE}`
  const { ops, summary } = buildActiveOps(data, state.byName, hlc)

  console.log(JSON.stringify(summary, null, 2))
  const name = `ops-${DEVICE}-${startMs}.json`
  const content = { v: 1, device: DEVICE, ops }
  if (!upload) {
    const out = `${process.env.OUT_DIR ?? `${homedir()}/.config/stash`}/${name}`
    writeFileSync(out, JSON.stringify(content, null, 2), { mode: 0o600 })
    console.log(`Dry run: wrote ${ops.length} ops to ${out}. Run with --upload to send them to Drive.`)
    return
  }
  const file = await drive.upload(token, name, content)
  console.log(`Uploaded ${ops.length} ops to Drive as ${name} (${file.id})`)
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
})
