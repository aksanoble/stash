import type { AnyRecord, Entity, Op } from '../db'

export interface Snapshot {
  v: 2
  device: string
  records: Record<Entity, AnyRecord[]>
}

export const ENTITIES: Entity[] = ['project', 'task', 'completion', 'filter']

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
