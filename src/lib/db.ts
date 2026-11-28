import { openDB, type IDBPDatabase } from 'idb'
import { applySettingsDefaults, emptySnapshot, type CalendarEntry, type ClothingItem, type DayNote, type ImageMeta, type Outfit, type Settings, type Snapshot } from '@/types'

interface GarderobDB {
  items: { key: string; value: ClothingItem }
  outfits: { key: string; value: Outfit }
  entries: { key: string; value: CalendarEntry }
  notes: { key: string; value: DayNote }
  images: { key: string; value: ImageMeta }
  blobs: { key: string; value: Blob }
  kv: { key: string; value: Settings }
}

const DB_NAME = 'garderob'
const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase<GarderobDB>> | null = null

export function getDb(): Promise<IDBPDatabase<GarderobDB>> {
  if (!dbPromise) {
    dbPromise = openDB<GarderobDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('items')) db.createObjectStore('items', { keyPath: 'id' })
        if (!db.objectStoreNames.contains('outfits')) db.createObjectStore('outfits', { keyPath: 'id' })
        if (!db.objectStoreNames.contains('entries')) db.createObjectStore('entries', { keyPath: 'id' })
        if (!db.objectStoreNames.contains('notes')) db.createObjectStore('notes', { keyPath: 'id' })
        if (!db.objectStoreNames.contains('images')) db.createObjectStore('images', { keyPath: 'id' })
        if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs')
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv')
      },
    }).catch((error: unknown) => {
      dbPromise = null
      throw error
    })
  }
  return dbPromise
}

export async function resetDatabaseForTests(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise.catch(() => null)
    db?.close()
    dbPromise = null
  }
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
    request.onblocked = () => resolve()
  })
}

export async function loadAll(): Promise<{ snapshot: Snapshot; settings: Settings }> {
  const db = await getDb()
  const [items, outfits, entries, notes, images, settings] = await Promise.all([
    db.getAll('items'),
    db.getAll('outfits'),
    db.getAll('entries'),
    db.getAll('notes'),
    db.getAll('images'),
    db.get('kv', 'settings'),
  ])
  return {
    snapshot: { items, outfits, entries, notes, images },
    settings: applySettingsDefaults(settings),
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  const db = await getDb()
  await db.put('kv', settings, 'settings')
}

export async function getBlob(id: string): Promise<Blob | undefined> {
  const db = await getDb()
  return db.get('blobs', id)
}

export async function putItem(item: ClothingItem): Promise<void> {
  const db = await getDb()
  await db.put('items', item)
}

export async function putOutfit(outfit: Outfit): Promise<void> {
  const db = await getDb()
  await db.put('outfits', outfit)
}

export async function putEntry(entry: CalendarEntry): Promise<void> {
  const db = await getDb()
  await db.put('entries', entry)
}

export async function putNote(note: DayNote): Promise<void> {
  const db = await getDb()
  await db.put('notes', note)
}

export async function putImage(meta: ImageMeta, blob?: Blob): Promise<void> {
  const db = await getDb()
  const tx = db.transaction(['images', 'blobs'], 'readwrite')
  await tx.objectStore('images').put(meta)
  if (meta.deletedAt) await tx.objectStore('blobs').delete(meta.id)
  else if (blob) await tx.objectStore('blobs').put(blob, meta.id)
  await tx.done
}

export async function applySnapshot(
  snapshot: Snapshot,
  blobs: Array<{ id: string; blob: Blob }>,
  deleteBlobIds: string[],
): Promise<void> {
  const db = await getDb()
  const tx = db.transaction(['items', 'outfits', 'entries', 'notes', 'images', 'blobs'], 'readwrite')
  await rewrite(tx.objectStore('items'), snapshot.items)
  await rewrite(tx.objectStore('outfits'), snapshot.outfits)
  await rewrite(tx.objectStore('entries'), snapshot.entries)
  await rewrite(tx.objectStore('notes'), snapshot.notes)
  await rewrite(tx.objectStore('images'), snapshot.images)
  const blobStore = tx.objectStore('blobs')
  for (const id of deleteBlobIds) await blobStore.delete(id)
  for (const file of blobs) await blobStore.put(file.blob, file.id)
  await tx.done
}

async function rewrite<T extends { id: string }>(
  store: {
    getAllKeys: () => Promise<IDBValidKey[]>
    put: (value: T) => Promise<IDBValidKey>
    delete: (key: IDBValidKey) => Promise<void>
  },
  rows: T[],
): Promise<void> {
  const keys = await store.getAllKeys()
  const keep = new Set(rows.map((row) => row.id))
  for (const row of rows) await store.put(row)
  for (const key of keys) {
    if (typeof key === 'string' && !keep.has(key)) await store.delete(key)
  }
}

export function freshSnapshot(): Snapshot {
  return emptySnapshot()
}
