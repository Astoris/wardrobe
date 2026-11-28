import { decodeText, encodeText, toArrayBuffer } from '@/lib/bytes'
import type { GithubClient } from '@/lib/github'
import { GithubError } from '@/lib/github'
import { ensureImageMetas, mergeSnapshots, planImageTransfers } from '@/lib/merge'
import { imagePath, parseState, serializeState, STATE_PATH } from '@/lib/stateFile'
import type { Snapshot } from '@/types'
import { emptySnapshot } from '@/types'

const COMMIT_MESSAGE = 'Обновление гардероба'

export interface SyncOutput {
  snapshot: Snapshot
  downloaded: Array<{ id: string; blob: Blob; mime: string }>
  deletedBlobIds: string[]
  uploaded: number
  downloadedCount: number
  removed: number
  warnings: string[]
}

export async function syncWithRemote(input: {
  client: GithubClient
  local: Snapshot
  readBlob: (id: string) => Promise<Blob | null>
}): Promise<SyncOutput> {
  let lastError: unknown
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await syncOnce(input)
    } catch (error) {
      lastError = error
      if (!(error instanceof GithubError) || error.status !== 409 || attempt === 2) throw error
    }
  }
  throw lastError
}

async function syncOnce(input: {
  client: GithubClient
  local: Snapshot
  readBlob: (id: string) => Promise<Blob | null>
}): Promise<SyncOutput> {
  await input.client.checkRepo()
  const remoteFile = await input.client.getFile(STATE_PATH)
  const remote = remoteFile ? parseState(decodeText(remoteFile.bytes)) : emptySnapshot()
  const merged = ensureImageMetas(mergeSnapshots(input.local, remote))
  const plan = planImageTransfers(input.local.images, remote.images, merged.images)
  const downloadIds = [...plan.download]
  const warnings: string[] = []
  const remoteById = new Map(remote.images.map((image) => [image.id, image]))
  const mergedById = new Map(merged.images.map((image) => [image.id, image]))
  let uploaded = 0

  for (const id of plan.upload) {
    const meta = mergedById.get(id)
    if (!meta || meta.deletedAt) continue
    const blob = await input.readBlob(id)
    if (!blob) {
      const remoteMeta = remoteById.get(id)
      if (remoteMeta && !remoteMeta.deletedAt) downloadIds.push(id)
      else warnings.push('Некоторые фото не найдены на устройстве и не были отправлены.')
      continue
    }
    const bytes = new Uint8Array(await blob.arrayBuffer())
    const path = imagePath({ ...meta, mime: meta.mime || blob.type || 'image/webp' })
    let sha: string | null = null
    const remoteMeta = remoteById.get(id)
    if (remoteMeta && !remoteMeta.deletedAt) {
      const existing = await input.client.getFile(path)
      sha = existing?.sha ?? null
    }
    await input.client.putFile(path, bytes, COMMIT_MESSAGE, sha)
    uploaded += 1
  }

  let removed = 0
  for (const id of plan.removeRemote) {
    const meta = remoteById.get(id) ?? mergedById.get(id)
    if (!meta) continue
    await input.client.deleteFile(imagePath(meta), COMMIT_MESSAGE)
    removed += 1
  }

  await input.client.putFile(STATE_PATH, encodeText(serializeState(merged)), COMMIT_MESSAGE, remoteFile?.sha ?? null)

  const downloaded: SyncOutput['downloaded'] = []
  for (const id of downloadIds) {
    const meta = mergedById.get(id)
    if (!meta || meta.deletedAt) continue
    const file = await input.client.getFile(imagePath(meta))
    if (!file) {
      warnings.push('Некоторые фото не найдены в репозитории.')
      continue
    }
    downloaded.push({
      id,
      blob: new Blob([toArrayBuffer(file.bytes)], { type: meta.mime || 'image/webp' }),
      mime: meta.mime || 'image/webp',
    })
  }

  return {
    snapshot: merged,
    downloaded,
    deletedBlobIds: merged.images.filter((image) => image.deletedAt).map((image) => image.id),
    uploaded,
    downloadedCount: downloaded.length,
    removed,
    warnings: [...new Set(warnings)],
  }
}
