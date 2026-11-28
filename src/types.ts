export const CATEGORIES = [
  { id: 'top', label: 'Верх' },
  { id: 'bottom', label: 'Низ' },
  { id: 'dress', label: 'Платья' },
  { id: 'outerwear', label: 'Верхняя одежда' },
  { id: 'shoes', label: 'Обувь' },
  { id: 'bag', label: 'Сумки' },
  { id: 'accessory', label: 'Аксессуары' },
  { id: 'hat', label: 'Головные уборы' },
] as const

export type CategoryId = (typeof CATEGORIES)[number]['id']

export const SEASONS = [
  { id: 'spring', label: 'Весна' },
  { id: 'summer', label: 'Лето' },
  { id: 'autumn', label: 'Осень' },
  { id: 'winter', label: 'Зима' },
] as const

export type SeasonId = (typeof SEASONS)[number]['id']

export const WEATHER = [
  { id: 'hot', label: 'Жара' },
  { id: 'warm', label: 'Тепло' },
  { id: 'cool', label: 'Прохладно' },
  { id: 'cold', label: 'Холод' },
  { id: 'rain', label: 'Дождь' },
] as const

export type WeatherId = (typeof WEATHER)[number]['id']

export const COLORS = [
  { id: 'white', label: 'Белый', swatch: '#F4F4F1' },
  { id: 'black', label: 'Чёрный', swatch: '#1A1A1A' },
  { id: 'gray', label: 'Серый', swatch: '#9A9A96' },
  { id: 'beige', label: 'Бежевый', swatch: '#D9C7A8' },
  { id: 'brown', label: 'Коричневый', swatch: '#7A5340' },
  { id: 'red', label: 'Красный', swatch: '#A63D3D' },
  { id: 'pink', label: 'Розовый', swatch: '#E4A8B5' },
  { id: 'orange', label: 'Оранжевый', swatch: '#E08A45' },
  { id: 'yellow', label: 'Жёлтый', swatch: '#E4C15A' },
  { id: 'green', label: 'Зелёный', swatch: '#5E8A62' },
  { id: 'blue', label: 'Синий', swatch: '#3D5E8C' },
  { id: 'lightblue', label: 'Голубой', swatch: '#8FB8D6' },
  { id: 'purple', label: 'Фиолетовый', swatch: '#7A5A8A' },
  { id: 'multi', label: 'Разноцветный', swatch: 'conic-gradient(#a63d3d, #e4c15a, #5e8a62, #3d5e8c, #a63d3d)' },
] as const

export type ColorId = (typeof COLORS)[number]['id']

export const BACKGROUNDS = [
  { id: 'ivory', label: 'Слоновая кость', value: '#F7F1E8' },
  { id: 'sand', label: 'Песок', value: '#E7D3BC' },
  { id: 'stone', label: 'Камень', value: '#D7D1CB' },
  { id: 'mist', label: 'Туман', value: '#E3E6EA' },
  { id: 'blush', label: 'Пудра', value: '#F0D5D0' },
  { id: 'sage', label: 'Шалфей', value: '#D5DDD4' },
  { id: 'ink', label: 'Чернила', value: '#2A2623' },
  { id: 'white', label: 'Белый', value: '#FFFFFF' },
] as const

export interface ClothingItem {
  id: string
  name: string
  category: CategoryId
  color: ColorId | ''
  seasons: SeasonId[]
  weather: WeatherId[]
  brand: string
  size: string
  note: string
  imageId: string
  cutout: boolean
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export interface OutfitLayer {
  id: string
  itemId: string
  x: number
  y: number
  scale: number
  rotation: number
  z: number
}

export interface Outfit {
  id: string
  name: string
  seasons: SeasonId[]
  weather: WeatherId[]
  occasion: string
  layers: OutfitLayer[]
  background: string
  previewImageId: string
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export interface CalendarEntry {
  id: string
  date: string
  outfitId: string
  note: string
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export interface DayNote {
  id: string
  date: string
  note: string
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

export interface ImageMeta {
  id: string
  mime: string
  updatedAt: number
  deletedAt: number | null
}

export interface Snapshot {
  items: ClothingItem[]
  outfits: Outfit[]
  entries: CalendarEntry[]
  notes: DayNote[]
  images: ImageMeta[]
}

export interface Settings {
  owner: string
  repo: string
  branch: string
  token: string
  autoSync: boolean
  removeBackgroundByDefault: boolean
  lastSyncAt: number | null
  lastSyncError: string | null
  lastSyncWarning: string | null
  authBlocked: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  owner: 'Astoris',
  repo: 'wardrobe-data',
  branch: 'main',
  token: '',
  autoSync: true,
  removeBackgroundByDefault: true,
  lastSyncAt: null,
  lastSyncError: null,
  lastSyncWarning: null,
  authBlocked: false,
}

export function applySettingsDefaults(stored?: Partial<Settings> | null): Settings {
  const merged: Settings = { ...DEFAULT_SETTINGS, ...(stored ?? {}) }
  return {
    ...merged,
    owner: merged.owner.trim() || DEFAULT_SETTINGS.owner,
    repo: merged.repo.trim() || DEFAULT_SETTINGS.repo,
    branch: merged.branch.trim() || DEFAULT_SETTINGS.branch,
  }
}

export function emptySnapshot(): Snapshot {
  return { items: [], outfits: [], entries: [], notes: [], images: [] }
}

export function isActive<T extends { deletedAt: number | null }>(row: T): boolean {
  return row.deletedAt == null
}

export function labelOf(list: readonly { id: string; label: string }[], id: string): string {
  return list.find((item) => item.id === id)?.label ?? ''
}
