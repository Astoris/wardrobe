import { describe, expect, it } from 'vitest'
import { parseBackup, planImport, serializeBackup } from '@/lib/backup'
import { bytesToBase64 } from '@/lib/bytes'
import { emptySnapshot, type ClothingItem, type ImageMeta, type Snapshot } from '@/types'

describe('резервная копия', () => {
  it('отклоняет случайный файл', () => {
    expect(() => parseBackup('не json')).toThrow(/резервная копия/)
    expect(() => parseBackup(JSON.stringify({ version: 2, items: [] }))).toThrow(/резервная копия/)
  })

  it('объединяет импорт и не затирает более новое локальное фото', () => {
    const local = snapshot({
      items: [thing('a', 10, 'новая локальная')],
      images: [image('a-img', 10)],
    })
    const backup = parseBackup(serializeBackup(snapshot({
      items: [thing('a', 4, 'старая'), thing('b', 6, 'из файла')],
      images: [image('a-img', 4), image('b-img', 6)],
    }), {
      'a-img': { mime: 'image/webp', base64: bytesToBase64(Uint8Array.from([1])) },
      'b-img': { mime: 'image/webp', base64: bytesToBase64(Uint8Array.from([2])) },
    }))
    const plan = planImport(local, backup)
    expect(plan.snapshot.items.map((item) => item.name).sort()).toEqual(['из файла', 'новая локальная'])
    expect(plan.writeBlobIds).toEqual(['b-img'])
  })
})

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
    cutout: true,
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
