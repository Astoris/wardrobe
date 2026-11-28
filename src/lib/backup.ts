import { base64ToBytes, bytesToBase64, toArrayBuffer } from '@/lib/bytes'
import { ensureImageMetas, mergeSnapshots } from '@/lib/merge'
import { parseState, serializeState, STATE_VERSION } from '@/lib/stateFile'
import type { ImageMeta, Snapshot } from '@/types'

export interface BackupBundle extends Snapshot {
  version: number
  exportedAt: number
  blobs: Record<string, { mime: string; base64: string }>
}

export function serializeBackup(snapshot: Snapshot, blobs: Record<string, { mime: string; base64: string }>, exportedAt = Date.now()): string {
  const bundle: BackupBundle = {
    version: STATE_VERSION,
    exportedAt,
    ...snapshot,
    blobs,
  }
  return JSON.stringify(bundle)
}

export function parseBackup(text: string): BackupBundle {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Это не резервная копия Гардероба.')
  }
  if (typeof data !== 'object' || data == null) throw new Error('Это не резервная копия Гардероба.')
  const record = data as { version?: unknown; blobs?: unknown; exportedAt?: unknown }
  if (record.version !== STATE_VERSION) throw new Error('Это не резервная копия Гардероба.')
  const snapshot = parseState(JSON.stringify({ ...(data as object), version: STATE_VERSION }))
  const blobs: BackupBundle['blobs'] = {}
  if (record.blobs && typeof record.blobs === 'object') {
    for (const [id, value] of Object.entries(record.blobs as Record<string, unknown>)) {
      if (!value || typeof value !== 'object') continue
      const entry = value as { mime?: unknown; base64?: unknown }
      if (typeof entry.base64 !== 'string') continue
      blobs[id] = { mime: typeof entry.mime === 'string' ? entry.mime : 'image/webp', base64: entry.base64 }
    }
  }
  return {
    version: STATE_VERSION,
    exportedAt: typeof record.exportedAt === 'number' ? record.exportedAt : Date.now(),
    ...snapshot,
    blobs,
  }
}

export function planImport(local: Snapshot, backup: BackupBundle): { snapshot: Snapshot; writeBlobIds: string[] } {
  const incoming: Snapshot = {
    items: backup.items,
    outfits: backup.outfits,
    entries: backup.entries,
    notes: backup.notes,
    images: backup.images,
  }
  const snapshot = ensureImageMetas(mergeSnapshots(local, incoming))
  const localImages = new Map(local.images.map((image) => [image.id, image]))
  const incomingImages = new Map(backup.images.map((image) => [image.id, image]))
  const writeBlobIds = snapshot.images
    .filter((image) => shouldWriteBlob(image, localImages.get(image.id), incomingImages.get(image.id), backup))
    .map((image) => image.id)
  return { snapshot, writeBlobIds }
}

function shouldWriteBlob(
  image: ImageMeta,
  local: ImageMeta | undefined,
  incoming: ImageMeta | undefined,
  backup: BackupBundle,
): boolean {
  if (image.deletedAt || !incoming || incoming.deletedAt) return false
  if (!backup.blobs[image.id]?.base64) return false
  if (local && !local.deletedAt && local.updatedAt >= image.updatedAt) return false
  return incoming.updatedAt >= image.updatedAt
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  return bytesToBase64(bytes)
}

export function base64ToBlob(base64: string, mime: string): Blob {
  return new Blob([toArrayBuffer(base64ToBytes(base64))], { type: mime })
}

export function stateRoundTrip(snapshot: Snapshot): Snapshot {
  return parseState(serializeState(snapshot))
}
