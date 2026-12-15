import { db, deviceId, getMeta, setMeta, tableFor, type AnyRecord, type Entity, type Op } from '../db'
import * as drive from './drive'
import { receive, tick } from './hlc'

interface OpsFile {
  v: 1
  device: string
  ops: Op[]
}

export interface Snapshot {
  v: 2
  device: string
  records: Record<Entity, AnyRecord[]>
}

const ENTITIES: Entity[] = ['project', 'task', 'completion', 'filter']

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

export async function seedOutbox() {
  const device = await deviceId()
  await db.transaction('rw', db.tasks, db.projects, db.completions, db.filters, db.outbox, async () => {
    for (const entity of ENTITIES) {
      const table = tableFor(entity)
      for (const { id, _clock, ...fields } of await table.toArray()) {
        if (_clock) continue
        const hlc = tick(device)
        await table.update(id, { _clock: Object.fromEntries(Object.keys(fields).map((k) => [k, hlc])) })
        await db.outbox.add({ hlc, entity, id, fields })
      }
    }
  })
}

export function snapshotOps(snapshot: Snapshot): Op[] {
  const ops: Op[] = []
  for (const entity of ENTITIES)
    for (const { id, _clock = {}, ...fields } of snapshot.records[entity] ?? []) {
      const groups = new Map<string, Record<string, unknown>>()
      for (const [k, v] of Object.entries(fields)) if (_clock[k]) groups.set(_clock[k], { ...groups.get(_clock[k]), [k]: v })
      for (const [hlc, f] of groups) ops.push({ hlc, entity, id, fields: f })
    }
  return ops
}

async function readFile(token: string, f: drive.DriveFile): Promise<Op[]> {
  try {
    if (f.name.startsWith('device-')) return snapshotOps(await drive.downloadGzip<Snapshot>(token, f.id))
    if (f.name.startsWith('ops-')) return (await drive.download<OpsFile>(token, f.id)).ops
  } catch (e) {
    if (!(e instanceof drive.NotFoundError)) throw e
  }
  return []
}

export async function syncOnce(token: string) {
  const device = await deviceId()
  const own = `device-${device}.json`
  await seedOutbox()

  const cursor = await getMeta<string>('cursor')
  let files: drive.DriveFile[]
  let next: string
  if (cursor) ({ files, next } = await drive.listChanges(token, cursor))
  else {
    next = await drive.startPageToken(token)
    files = await drive.listFiles(token)
  }

  let fileId = await getMeta<string>('fileId')
  const legacy: string[] = []
  const ops: Op[] = []
  for (const f of new Map(files.map((f) => [f.id, f])).values()) {
    if (f.name === own) {
      fileId = f.id
      if (cursor) continue
    }
    if (f.name.startsWith('ops-')) legacy.push(f.id)
    ops.push(...(await readFile(token, f)))
  }
  if (ops.length) await applyRemote(ops)
  await db.meta.bulkPut([
    { key: 'cursor', value: next },
    { key: 'fileId', value: fileId },
  ])

  if (fileId && !legacy.length && !(await db.outbox.count())) return
  const { records, seqs } = await db.transaction('r', db.tasks, db.projects, db.completions, db.filters, db.outbox, async () => {
    const records = {} as Snapshot['records']
    for (const entity of ENTITIES) records[entity] = await tableFor(entity).toArray()
    return { records, seqs: await db.outbox.toCollection().primaryKeys() }
  })
  const snapshot: Snapshot = { v: 2, device, records }
  try {
    if (fileId) await drive.updateGzip(token, fileId, snapshot)
  } catch (e) {
    if (!(e instanceof drive.NotFoundError)) throw e
    fileId = undefined
  }
  if (!fileId) await setMeta('fileId', (await drive.createGzip(token, own, snapshot)).id)
  await db.outbox.bulkDelete(seqs)
  for (const id of legacy) await drive.remove(token, id)
}

export async function resetSync() {
  await db.meta.bulkDelete(['cursor', 'fileId', 'pageToken'])
}

export async function clearLocalData() {
  await db.transaction('rw', [db.tasks, db.projects, db.completions, db.filters, db.outbox, db.meta], async () => {
    await Promise.all([db.tasks.clear(), db.projects.clear(), db.completions.clear(), db.filters.clear(), db.outbox.clear()])
    await db.meta.bulkDelete(['cursor', 'fileId', 'pageToken'])
  })
}
