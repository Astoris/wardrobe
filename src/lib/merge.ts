import type { ImageMeta, Snapshot } from '@/types'
import { emptySnapshot } from '@/types'

export interface Syncable {
  id: string
  updatedAt: number
  deletedAt: number | null
}

export function pickNewer<T extends Syncable>(local: T, remote: T): T {
  if (local.updatedAt !== remote.updatedAt) return local.updatedAt > remote.updatedAt ? local : remote
  const localDeleted = local.deletedAt ?? 0
  const remoteDeleted = remote.deletedAt ?? 0
  if (localDeleted !== remoteDeleted) return localDeleted > remoteDeleted ? local : remote
  return local
}

export function mergeRecords<T extends Syncable>(local: readonly T[], remote: readonly T[]): T[] {
  const map = new Map<string, T>()
  for (const record of remote) map.set(record.id, record)
  for (const record of local) {
    const other = map.get(record.id)
    map.set(record.id, other ? pickNewer(record, other) : record)
  }
  return [...map.values()]
}

export function mergeSnapshots(local: Snapshot, remote: Snapshot): Snapshot {
  return {
    items: mergeRecords(local.items, remote.items),
    outfits: mergeRecords(local.outfits, remote.outfits),
    entries: mergeRecords(local.entries, remote.entries),
    notes: mergeRecords(local.notes, remote.notes),
    images: mergeRecords(local.images, remote.images),
  }
}

export interface ImageTransferPlan {
  upload: string[]
  download: string[]
  removeRemote: string[]
}

export function planImageTransfers(
  localImages: readonly ImageMeta[],
  remoteImages: readonly ImageMeta[],
  mergedImages: readonly ImageMeta[],
): ImageTransferPlan {
  const local = new Map(localImages.map((image) => [image.id, image]))
  const remote = new Map(remoteImages.map((image) => [image.id, image]))
  const upload: string[] = []
  const download: string[] = []
  const removeRemote: string[] = []

  for (const image of mergedImages) {
    const localMeta = local.get(image.id)
    const remoteMeta = remote.get(image.id)
    const remoteAlive = Boolean(remoteMeta && !remoteMeta.deletedAt)
    if (image.deletedAt) {
      if (remoteAlive) removeRemote.push(image.id)
      continue
    }
    const localAlive = Boolean(localMeta && !localMeta.deletedAt)
    const localAt = localAlive ? localMeta!.updatedAt : null
    const remoteAt = remoteAlive ? remoteMeta!.updatedAt : null
    if (localAt != null && localAt >= image.updatedAt && (remoteAt == null || remoteAt < image.updatedAt)) {
      upload.push(image.id)
    } else if ((localAt == null || localAt < image.updatedAt) && remoteAt != null && remoteAt >= image.updatedAt) {
      download.push(image.id)
    }
  }

  return { upload, download, removeRemote }
}

export function ensureImageMetas(snapshot: Snapshot): Snapshot {
  const images = [...snapshot.images]
  const known = new Set(images.map((image) => image.id))
  const touch = (id: string, updatedAt: number) => {
    if (!id || known.has(id)) return
    known.add(id)
    images.push({ id, mime: 'image/webp', updatedAt, deletedAt: null })
  }
  for (const item of snapshot.items) {
    if (!item.deletedAt) touch(item.imageId, item.updatedAt)
  }
  for (const outfit of snapshot.outfits) {
    if (!outfit.deletedAt) touch(outfit.previewImageId, outfit.updatedAt)
  }
  return { ...snapshot, images }
}

export function blankSnapshot(): Snapshot {
  return emptySnapshot()
}
