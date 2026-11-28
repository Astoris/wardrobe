import { beforeEach, describe, expect, it } from 'vitest'
import { applySnapshot, getBlob, loadAll, putImage, putItem, resetDatabaseForTests, saveSettings } from '@/lib/db'
import { DEFAULT_SETTINGS, emptySnapshot, type ClothingItem, type ImageMeta } from '@/types'

beforeEach(async () => {
  await resetDatabaseForTests()
})

describe('локальная база', () => {
  it('хранит вещь, фото и настройки, а удаление оставляет надгробие', async () => {
    const blob = new Blob([Uint8Array.from([7, 7, 7])], { type: 'image/webp' })
    const meta: ImageMeta = { id: 'img', mime: 'image/webp', updatedAt: 5, deletedAt: null }
    await putImage(meta, blob)
    await putItem(thing('shirt', 5))
    await saveSettings({ ...DEFAULT_SETTINGS, owner: 'anya', repo: 'wardrobe', token: 'secret-token' })

    const loaded = await loadAll()
    expect(loaded.snapshot.items).toHaveLength(1)
    expect(loaded.settings.token).toBe('secret-token')
    expect(loaded.settings.removeBackgroundByDefault).toBe(true)
    const stored = await getBlob('img')
    expect(new Uint8Array(await stored!.arrayBuffer())).toEqual(Uint8Array.from([7, 7, 7]))

    await putItem({ ...thing('shirt', 8), deletedAt: 8 })
    const after = await loadAll()
    expect(after.snapshot.items[0]?.deletedAt).toBe(8)
    expect(after.snapshot.items.filter((item) => item.deletedAt == null)).toHaveLength(0)
  })

  it('применяет снимок синхронизации целиком', async () => {
    await putItem(thing('old', 1))
    const snapshot = {
      ...emptySnapshot(),
      items: [thing('fresh', 3)],
      images: [{ id: 'fresh-img', mime: 'image/webp', updatedAt: 3, deletedAt: null }],
    }
    const blob = new Blob([Uint8Array.from([1, 2])], { type: 'image/webp' })
    await applySnapshot(snapshot, [{ id: 'fresh-img', blob }], ['missing'])
    const loaded = await loadAll()
    expect(loaded.snapshot.items.map((item) => item.id)).toEqual(['fresh'])
    expect(await getBlob('fresh-img')).toBeInstanceOf(Blob)
  })
})

function thing(id: string, updatedAt: number): ClothingItem {
  return {
    id,
    name: 'Рубашка',
    category: 'top',
    color: 'white',
    seasons: ['summer'],
    weather: ['warm'],
    brand: '',
    size: 'M',
    note: '',
    imageId: `${id}-img`,
    cutout: false,
    createdAt: 1,
    updatedAt,
    deletedAt: null,
  }
}
