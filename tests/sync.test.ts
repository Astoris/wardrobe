import { describe, expect, it } from 'vitest'
import { decodeText, encodeText } from '@/lib/bytes'
import { GithubError, type GithubClient, type StoredFile } from '@/lib/github'
import { syncWithRemote } from '@/lib/sync'
import { parseState, STATE_PATH } from '@/lib/stateFile'
import { emptySnapshot, type ClothingItem, type ImageMeta, type Snapshot } from '@/types'

describe('синхронизация с GitHub', () => {
  it('не затирает более новые удалённые данные и подтягивает их вместе с фото', async () => {
    const remote = new MemoryGitHub()
    const remoteItem = thing('shared', 50, 'новая с другого телефона')
    const remoteImage = image('shared-img', 50)
    remote.seed(snapshot({ items: [remoteItem, thing('remote-only', 20, 'только там')], images: [remoteImage, image('remote-only-img', 20)] }))
    remote.files.set('images/shared-img.webp', { sha: 'r1', bytes: Uint8Array.from([9, 9, 9]) })
    remote.files.set('images/remote-only-img.webp', { sha: 'r2', bytes: Uint8Array.from([8, 8]) })

    const localItem = thing('shared', 10, 'старая')
    const localOnly = thing('local-only', 12, 'только здесь')
    const blobs = new Map<string, Blob>([
      ['shared-img', new Blob([Uint8Array.from([1, 1, 1])], { type: 'image/webp' })],
      ['local-only-img', new Blob([Uint8Array.from([2, 2])], { type: 'image/webp' })],
    ])
    const output = await syncWithRemote({
      client: remote,
      local: snapshot({
        items: [localItem, localOnly],
        images: [image('shared-img', 10), image('local-only-img', 12)],
      }),
      readBlob: async (id) => blobs.get(id) ?? null,
    })

    const names = new Map(output.snapshot.items.map((item) => [item.id, item.name]))
    expect(names.get('shared')).toBe('новая с другого телефона')
    expect(names.get('local-only')).toBe('только здесь')
    expect(names.get('remote-only')).toBe('только там')
    expect(output.uploaded).toBe(1)
    expect(output.downloaded.map((file) => file.id).sort()).toEqual(['remote-only-img', 'shared-img'])
    expect(remote.files.get('images/shared-img.webp')?.bytes).toEqual(Uint8Array.from([9, 9, 9]))
    const state = parseState(decodeText(remote.files.get(STATE_PATH)!.bytes))
    expect(state.items.map((item) => item.id).sort()).toEqual(['local-only', 'remote-only', 'shared'])
    expect(JSON.stringify(state)).not.toContain('token')
  })

  it('распространяет удаление и убирает файл фото', async () => {
    const remote = new MemoryGitHub()
    remote.seed(snapshot({ items: [thing('shirt', 2, 'рубашка')], images: [image('shirt-img', 2)] }))
    remote.files.set('images/shirt-img.webp', { sha: 's1', bytes: Uint8Array.from([4]) })
    const output = await syncWithRemote({
      client: remote,
      local: snapshot({
        items: [{ ...thing('shirt', 9, 'рубашка'), deletedAt: 9 }],
        images: [{ ...image('shirt-img', 9), deletedAt: 9 }],
      }),
      readBlob: async () => null,
    })
    expect(output.snapshot.items[0]?.deletedAt).toBe(9)
    expect(output.removed).toBe(1)
    expect(remote.files.has('images/shirt-img.webp')).toBe(false)
    expect(output.deletedBlobIds).toContain('shirt-img')
  })

  it('после конфликта повторяет слияние и сохраняет чужую запись', async () => {
    const remote = new MemoryGitHub()
    remote.failNextStatePut = true
    const output = await syncWithRemote({
      client: remote,
      local: snapshot({ items: [thing('mine', 3, 'моя')] }),
      readBlob: async () => null,
    })
    expect(output.snapshot.items.map((item) => item.id).sort()).toEqual(['foreign', 'mine'])
  })
})

class MemoryGitHub implements GithubClient {
  files = new Map<string, StoredFile>()
  failNextStatePut = false
  private seq = 1

  seed(state: Snapshot) {
    this.files.set(STATE_PATH, { sha: `sha-${this.seq++}`, bytes: encodeText(JSON.stringify({ version: 1, ...state }, null, 2)) })
  }

  async checkRepo() {}

  async getFile(path: string) {
    return this.files.get(path) ?? null
  }

  async putFile(path: string, bytes: Uint8Array, _message: string, sha: string | null) {
    const existing = this.files.get(path)
    if (existing && sha !== existing.sha) throw new GithubError(409, 'conflict')
    if (path === STATE_PATH && this.failNextStatePut) {
      this.failNextStatePut = false
      const current = parseState(decodeText(bytes))
      current.items.push(thing('foreign', 4, 'чужая'))
      this.files.set(path, { sha: `sha-${this.seq++}`, bytes: encodeText(JSON.stringify({ version: 1, ...current }, null, 2)) })
      throw new GithubError(409, 'conflict')
    }
    this.files.set(path, { sha: `sha-${this.seq++}`, bytes })
  }

  async deleteFile(path: string) {
    this.files.delete(path)
  }
}

function thing(id: string, updatedAt: number, name: string): ClothingItem {
  return {
    id,
    name,
    category: 'top',
    color: '',
    seasons: [],
    weather: [],
    brand: '',
    size: '',
    note: '',
    imageId: `${id}-img`,
    cutout: false,
    createdAt: 1,
    updatedAt,
    deletedAt: null,
  }
}

function image(id: string, updatedAt: number): ImageMeta {
  return { id, mime: 'image/webp', updatedAt, deletedAt: null }
}

function snapshot(partial: Partial<Snapshot>): Snapshot {
  return { ...emptySnapshot(), ...partial }
}
