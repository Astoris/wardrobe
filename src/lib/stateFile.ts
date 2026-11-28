import type { CalendarEntry, CategoryId, ClothingItem, ColorId, DayNote, ImageMeta, Outfit, OutfitLayer, SeasonId, Snapshot, WeatherId } from '@/types'
import { emptySnapshot } from '@/types'

export const STATE_PATH = 'data/state.json'
export const STATE_VERSION = 1

interface StateFile extends Snapshot {
  version: number
}

export function extensionForMime(mime: string): string {
  if (mime === 'image/png') return 'png'
  if (mime === 'image/jpeg' || mime === 'image/jpg') return 'jpg'
  return 'webp'
}

export function imagePath(image: Pick<ImageMeta, 'id' | 'mime'>): string {
  return `images/${image.id}.${extensionForMime(image.mime)}`
}

export function serializeState(snapshot: Snapshot): string {
  const file: StateFile = { version: STATE_VERSION, ...snapshot }
  return JSON.stringify(file, null, 2)
}

export function parseState(text: string): Snapshot {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Файл data/state.json повреждён. Локальные данные не изменены.')
  }
  if (!isRecord(data) || data.version !== STATE_VERSION) {
    throw new Error('Файл data/state.json повреждён. Локальные данные не изменены.')
  }
  return {
    items: readList(data.items, 'вещь', readItem),
    outfits: readList(data.outfits, 'образ', readOutfit),
    entries: readList(data.entries, 'день', readEntry),
    notes: Array.isArray(data.notes) ? readList(data.notes, 'заметка', readNote) : [],
    images: readList(data.images, 'фото', readImage),
  }
}

function readItem(raw: unknown): ClothingItem {
  const record = expectRecord(raw, 'вещь')
  return {
    id: record.id,
    name: text(record.name),
    category: (typeof record.category === 'string' ? record.category : 'top') as CategoryId,
    color: (typeof record.color === 'string' ? record.color : '') as ColorId | '',
    seasons: strings(record.seasons) as SeasonId[],
    weather: strings(record.weather) as WeatherId[],
    brand: text(record.brand),
    size: text(record.size),
    note: text(record.note),
    imageId: text(record.imageId),
    cutout: Boolean(record.cutout),
    createdAt: number(record.createdAt, record.updatedAt),
    updatedAt: record.updatedAt,
    deletedAt: stamp(record.deletedAt),
  }
}

function readOutfit(raw: unknown): Outfit {
  const record = expectRecord(raw, 'образ')
  return {
    id: record.id,
    name: text(record.name) || 'Образ',
    seasons: strings(record.seasons) as SeasonId[],
    weather: strings(record.weather) as WeatherId[],
    occasion: text(record.occasion),
    layers: Array.isArray(record.layers) ? record.layers.map(readLayer).filter((layer) => layer != null) : [],
    background: text(record.background) || '#F7F1E8',
    previewImageId: text(record.previewImageId),
    createdAt: number(record.createdAt, record.updatedAt),
    updatedAt: record.updatedAt,
    deletedAt: stamp(record.deletedAt),
  }
}

function readLayer(raw: unknown): OutfitLayer | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.itemId !== 'string') return null
  return {
    id: raw.id,
    itemId: raw.itemId,
    x: number(raw.x, 0.5),
    y: number(raw.y, 0.5),
    scale: number(raw.scale, 1),
    rotation: number(raw.rotation, 0),
    z: number(raw.z, 1),
  }
}

function readEntry(raw: unknown): CalendarEntry {
  const record = expectRecord(raw, 'день')
  return {
    id: record.id,
    date: text(record.date),
    outfitId: text(record.outfitId),
    note: text(record.note),
    createdAt: number(record.createdAt, record.updatedAt),
    updatedAt: record.updatedAt,
    deletedAt: stamp(record.deletedAt),
  }
}

function readNote(raw: unknown): DayNote {
  const record = expectRecord(raw, 'заметка')
  const date = text(record.date) || record.id
  return {
    id: record.id || date,
    date,
    note: text(record.note),
    createdAt: number(record.createdAt, record.updatedAt),
    updatedAt: record.updatedAt,
    deletedAt: stamp(record.deletedAt),
  }
}

function readImage(raw: unknown): ImageMeta {
  const record = expectRecord(raw, 'фото')
  return {
    id: record.id,
    mime: text(record.mime) || 'image/webp',
    updatedAt: record.updatedAt,
    deletedAt: stamp(record.deletedAt),
  }
}

function readList<T>(value: unknown, label: string, map: (raw: unknown) => T): T[] {
  if (!Array.isArray(value)) throw new Error(`Файл data/state.json содержит повреждённый список (${label}).`)
  return value.map(map)
}

function expectRecord(raw: unknown, label: string): Record<string, unknown> & { id: string; updatedAt: number } {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.updatedAt !== 'number') {
    throw new Error(`Файл data/state.json содержит повреждённую запись (${label}).`)
  }
  return raw as Record<string, unknown> & { id: string; updatedAt: number }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value != null && !Array.isArray(value)
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function number(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function stamp(value: unknown): number | null {
  return typeof value === 'number' ? value : null
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

export function safeEmpty(): Snapshot {
  return emptySnapshot()
}
