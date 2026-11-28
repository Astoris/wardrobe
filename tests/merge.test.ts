import { describe, expect, it } from 'vitest'
import { ensureImageMetas, mergeSnapshots, pickNewer, planImageTransfers } from '@/lib/merge'
import { emptySnapshot, type ClothingItem, type ImageMeta, type Snapshot } from '@/types'

describe('слияние записей', () => {
  it('оставляет более новую версию и не стирает уникальные записи', () => {
    const local = snapshot({
      items: [thing('a', 10, 'локальная'), thing('b', 5, 'только здесь')],
    })
    const remote = snapshot({
      items: [thing('a', 20, 'удалённая'), thing('c', 8, 'только там')],
    })
    const merged = mergeSnapshots(local, remote)
    const byId = new Map(merged.items.map((item) => [item.id, item.name]))
    expect(byId.get('a')).toBe('удалённая')
    expect(byId.get('b')).toBe('только здесь')
    expect(byId.get('c')).toBe('только там')
  })

  it('более новая пометка удаления побеждает старую правку', () => {
    const alive = thing('a', 10, 'ещё есть')
    const gone = thing('a', 12, 'ещё есть', 12)
    expect(pickNewer(gone, alive).deletedAt).toBe(12)
    expect(pickNewer(alive, gone).deletedAt).toBe(12)
  })

  it('более новая правка восстанавливает запись после старого удаления', () => {
    const gone = thing('a', 10, 'старая', 10)
    const edited = thing('a', 15, 'снова нужна')
    expect(pickNewer(edited, gone).deletedAt).toBeNull()
    expect(pickNewer(edited, gone).name).toBe('снова нужна')
  })
})

describe('план фотографий', () => {
  it('отправляет новое локальное фото и скачивает более новое удалённое', () => {
    const local = [image('local-photo', 5), image('old', 1)]
    const remote = [image('remote-photo', 8), image('old', 1)]
    const merged = [image('local-photo', 5), image('remote-photo', 8), image('old', 1)]
    expect(planImageTransfers(local, remote, merged)).toEqual({
      upload: ['local-photo'],
      download: ['remote-photo'],
      removeRemote: [],
    })
  })

  it('удаляет файл на GitHub, если победила локальная пометка удаления', () => {
    const local = [{ ...image('photo', 9), deletedAt: 9 }]
    const remote = [image('photo', 4)]
    const merged = [{ ...image('photo', 9), deletedAt: 9 }]
    expect(planImageTransfers(local, remote, merged).removeRemote).toEqual(['photo'])
  })

  it('не перезаписывает более новое удалённое фото', () => {
    const plan = planImageTransfers([image('photo', 2)], [image('photo', 7)], [image('photo', 7)])
    expect(plan.upload).toEqual([])
    expect(plan.download).toEqual(['photo'])
  })
})

describe('восстановление ссылок на фото', () => {
  it('добавляет метаданные, если вещь ссылается на снимок без записи', () => {
    const healed = ensureImageMetas(snapshot({ items: [thing('a', 4, 'рубашка')] }))
    expect(healed.images).toEqual([{ id: 'a-img', mime: 'image/webp', updatedAt: 4, deletedAt: null }])
  })
})

function thing(id: string, updatedAt: number, name: string, deletedAt: number | null = null): ClothingItem {
  return {
    id,
    name,
    category: 'top' as const,
    color: '' as const,
    seasons: [],
    weather: [],
    brand: '',
    size: '',
    note: '',
    imageId: `${id}-img`,
    cutout: false,
    createdAt: 1,
    updatedAt,
    deletedAt,
  }
}

function image(id: string, updatedAt: number): ImageMeta {
  return { id, mime: 'image/webp', updatedAt, deletedAt: null }
}

function snapshot(partial: Partial<Snapshot>): Snapshot {
  return { ...emptySnapshot(), ...partial }
}
