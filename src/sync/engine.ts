import { db, deviceId, getMeta, setMeta, tableFor, type AnyRecord, type Entity, type Op } from '../db'
import * as drive from './drive'
import { receive, tick } from './hlc'

interface OpsFile {
  v: 1
  device: string
  ops: Op[]
}

const byHlc = (a: Op, b: Op) => (a.hlc < b.hlc ? -1 : a.hlc > b.hlc ? 1 : 0)

export async function applyRemote(ops: Op[]) {
  ops.sort(byHlc)
  await db.transaction('rw', db.tasks, db.projects, db.completions, db.filters, async () => {
    for (const op of ops) {
      receive(op.hlc)
      const table = tableFor(op.entity)
      const existing = await table.get(op.id)
      const _clock = { ...existing?._clock }
      const patch: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(op.fields)) {
        if (!_clock[k] || op.hlc > _clock[k]) {
          patch[k] = v
          _clock[k] = op.hlc
        }
      }
      if (!Object.keys(patch).length) continue
      if (existing) await table.update(op.id, { ...patch, _clock })
      else await table.put({ id: op.id, ...patch, _clock } as AnyRecord)
    }
  })
}

export async function seedOutbox(all: boolean) {
  const device = await deviceId()
  const entities: Entity[] = ['project', 'task', 'completion', 'filter']
  await db.transaction('rw', db.tasks, db.projects, db.completions, db.filters, db.outbox, async () => {
    for (const entity of entities) {
      const table = tableFor(entity)
      for (const record of await table.toArray()) {
        const { id, _clock, ...fields } = record
        if (!_clock) {
          const hlc = tick(device)
          await table.update(id, { _clock: Object.fromEntries(Object.keys(fields).map((k) => [k, hlc])) })
          await db.outbox.add({ hlc, entity, id, fields })
          continue
        }
        if (!all) continue
        const groups = new Map<string, Record<string, unknown>>()
        for (const [k, v] of Object.entries(fields)) {
          const hlc = _clock[k]
          if (!hlc) continue
          groups.set(hlc, { ...groups.get(hlc), [k]: v })
        }
        for (const [hlc, f] of groups) await db.outbox.add({ hlc, entity, id, fields: f })
      }
    }
  })
}

async function pull(token: string, files: drive.DriveFile[], device: string) {
  const ops: Op[] = []
  for (const f of files) {
    if (!f.name.startsWith('ops-') || f.name.startsWith(`ops-${device}-`)) continue
    const data = await drive.download<OpsFile>(token, f.id)
    ops.push(...data.ops)
  }
  if (ops.length) await applyRemote(ops)
}

export async function syncOnce(token: string) {
  const device = await deviceId()
  await seedOutbox(false)

  let pageToken = await getMeta<string>('pageToken')
  if (!pageToken) {
    const start = await drive.startPageToken(token)
    await pull(token, await drive.listFiles(token), device)
    await setMeta('pageToken', start)
    pageToken = start
  }
  const { files, next } = await drive.listChanges(token, pageToken)
  await pull(token, files, device)
  await setMeta('pageToken', next)

  const pending = await db.outbox.toArray()
  if (!pending.length) return
  const ops = pending.map(({ seq: _seq, ...op }) => op)
  await drive.upload(token, `ops-${device}-${Date.now()}.json`, { v: 1, device, ops } satisfies OpsFile)
  await db.outbox.bulkDelete(pending.map((p) => p.seq!))
}

export async function resetSync() {
  await db.meta.delete('pageToken')
}

export async function clearLocalData() {
  await db.transaction('rw', [db.tasks, db.projects, db.completions, db.filters, db.outbox, db.meta], async () => {
    await Promise.all([db.tasks.clear(), db.projects.clear(), db.completions.clear(), db.filters.clear(), db.outbox.clear()])
    await db.meta.delete('pageToken')
  })
}
