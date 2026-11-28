import { describe, expect, it } from 'vitest'
import { normalizeCredentials } from '@/lib/credentials'
import { applySettingsDefaults, DEFAULT_SETTINGS } from '@/types'
import { formatLong, monthGrid, monthTitle } from '@/lib/dates'
import { filterItems } from '@/lib/filter'
import { parseHash, paths } from '@/lib/routes'
import { plural } from '@/lib/text'
import { itemInsights } from '@/lib/wear'
import type { ClothingItem, Outfit } from '@/types'

describe('склонение и даты', () => {
  it('склоняет русские числительные', () => {
    expect(plural(1, 'вещь', 'вещи', 'вещей')).toBe('вещь')
    expect(plural(2, 'вещь', 'вещи', 'вещей')).toBe('вещи')
    expect(plural(5, 'вещь', 'вещи', 'вещей')).toBe('вещей')
    expect(plural(11, 'раз', 'раза', 'раз')).toBe('раз')
    expect(plural(21, 'раз', 'раза', 'раз')).toBe('раз')
    expect(plural(22, 'раз', 'раза', 'раз')).toBe('раза')
  })

  it('строит ноябрь 2026 с понедельника', () => {
    const cells = monthGrid(2026, 10)
    expect(cells[6]).toBe('2026-11-01')
    expect(cells[35]).toBe('2026-11-30')
    expect(cells.length % 7).toBe(0)
    expect(cells.filter((cell) => cell == null)).toHaveLength(12)
    expect(monthTitle(2026, 10)).toBe('Ноябрь 2026')
    expect(formatLong('2026-11-27')).toBe('27 ноября 2026')
  })
})

describe('маршруты', () => {
  it('понимает разделы и параметры', () => {
    expect(parseHash('')).toEqual({ screen: 'wardrobe' })
    expect(parseHash('#/item/new')).toEqual({ screen: 'item-new' })
    expect(parseHash('#/item/abc/edit')).toEqual({ screen: 'item-edit', id: 'abc' })
    expect(parseHash('#/builder/look-1?date=2026-11-27')).toEqual({ screen: 'builder', outfitId: 'look-1', date: '2026-11-27' })
    expect(parseHash(paths.calendar('2026-11-27'))).toEqual({ screen: 'calendar', date: '2026-11-27' })
    expect(parseHash('#/settings')).toEqual({ screen: 'settings' })
  })
})

describe('доступ к GitHub', () => {
  it('подставляет репозиторий данных, но не токен', () => {
    expect(applySettingsDefaults(null)).toMatchObject({
      owner: 'Astoris',
      repo: 'wardrobe-data',
      branch: 'main',
      token: '',
    })
    expect(applySettingsDefaults({ owner: '', repo: '   ', branch: '', token: 'github_pat_x' })).toMatchObject({
      owner: DEFAULT_SETTINGS.owner,
      repo: DEFAULT_SETTINGS.repo,
      branch: 'main',
      token: 'github_pat_x',
    })
    expect(applySettingsDefaults({ owner: 'Other', repo: 'other-data', branch: 'dev' }).owner).toBe('Other')
  })

  it('разбирает ссылку на репозиторий и чистит токен', () => {
    expect(normalizeCredentials({ owner: '', repo: 'https://github.com/Anya/my-wardrobe.git', branch: '', token: 'github_pat_abc\n' })).toEqual({
      owner: 'Anya',
      repo: 'my-wardrobe',
      branch: 'main',
      token: 'github_pat_abc',
    })
  })
})

describe('фильтры и носка', () => {
  const shirt = item({ id: 'shirt', name: 'Льняная рубашка', category: 'top', color: 'white', seasons: ['summer'], weather: ['hot'], brand: 'Local' })
  const coat = item({ id: 'coat', name: 'Пальто', category: 'outerwear', color: 'brown', seasons: ['winter'], weather: ['cold'], brand: '' })

  it('ищет и фильтрует вещи', () => {
    const found = filterItems([coat, shirt], { query: 'рубаш', categories: [], seasons: [], weather: [], colors: [] })
    expect(found.map((entry) => entry.id)).toEqual(['shirt'])
    const summer = filterItems([shirt, coat], { query: '', categories: [], seasons: ['summer'], weather: ['hot'], colors: ['white'] })
    expect(summer.map((entry) => entry.id)).toEqual(['shirt'])
  })

  it('считает носку по календарю и не трогает удалённые записи', () => {
    const outfit: Outfit = {
      id: 'look',
      name: 'Лён',
      seasons: ['summer'],
      weather: ['hot'],
      occasion: '',
      layers: [{ id: 'l1', itemId: 'shirt', x: 0.5, y: 0.5, scale: 1, rotation: 0, z: 1 }],
      background: '#fff',
      previewImageId: 'preview',
      createdAt: 1,
      updatedAt: 1,
      deletedAt: null,
    }
    const insights = itemInsights(
      'shirt',
      [outfit],
      [
        entry('a', '2026-11-01', 'look'),
        entry('b', '2026-12-01', 'look'),
        { ...entry('c', '2026-11-02', 'look'), deletedAt: 9 },
      ],
      '2026-11-27',
    )
    expect(insights.worn).toBe(1)
    expect(insights.planned).toBe(1)
    expect(insights.outfits).toHaveLength(1)
  })
})

function item(partial: Pick<ClothingItem, 'id' | 'name' | 'category' | 'color' | 'seasons' | 'weather' | 'brand'>): ClothingItem {
  return {
    ...partial,
    size: '',
    note: '',
    imageId: `${partial.id}-img`,
    cutout: false,
    createdAt: 1,
    updatedAt: 1,
    deletedAt: null,
  }
}

function entry(id: string, date: string, outfitId: string) {
  return { id, date, outfitId, note: '', createdAt: 1, updatedAt: 1, deletedAt: null }
}
