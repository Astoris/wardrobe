import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { canSync } from '@/lib/credentials'
import { applySnapshot, getBlob, loadAll, putEntry, putImage, putItem, putNote, putOutfit, saveSettings } from '@/lib/db'
import { GithubError, createGithubClient } from '@/lib/github'
import { base64ToBlob, blobToBase64, parseBackup, planImport } from '@/lib/backup'
import { syncWithRemote } from '@/lib/sync'
import { uid } from '@/lib/text'
import { todayIso } from '@/lib/dates'
import {
  isActive,
  type CalendarEntry,
  type CategoryId,
  type ClothingItem,
  type ColorId,
  type DayNote,
  type ImageMeta,
  type Outfit,
  type OutfitLayer,
  type SeasonId,
  type Settings,
  type Snapshot,
  type WeatherId,
  DEFAULT_SETTINGS,
} from '@/types'

export interface SaveItemInput {
  id?: string
  name: string
  category: CategoryId
  color: ColorId | ''
  seasons: SeasonId[]
  weather: WeatherId[]
  brand: string
  size: string
  note: string
  cutout: boolean
  imageBlob?: Blob
  imageMime?: string
}

export interface SaveOutfitInput {
  id?: string
  name: string
  seasons: SeasonId[]
  weather: WeatherId[]
  occasion: string
  layers: OutfitLayer[]
  background: string
  previewBlob: Blob
  previewMime?: string
  date?: string
}

interface WardrobeValue {
  ready: boolean
  bootError: string | null
  items: ClothingItem[]
  outfits: Outfit[]
  entries: CalendarEntry[]
  notes: DayNote[]
  images: ImageMeta[]
  settings: Settings
  syncing: boolean
  online: boolean
  toast: string | null
  blobTicks: Record<string, number>
  showToast: (message: string) => void
  saveItem: (input: SaveItemInput) => Promise<void>
  deleteItem: (id: string) => Promise<void>
  saveOutfit: (input: SaveOutfitInput) => Promise<string>
  duplicateOutfit: (id: string) => Promise<void>
  deleteOutfit: (id: string) => Promise<void>
  assignOutfit: (outfitId: string, date: string) => Promise<boolean>
  removeEntry: (id: string) => Promise<void>
  saveDayNote: (date: string, note: string) => Promise<void>
  updateSettings: (patch: Partial<Settings>, options?: { sync?: boolean }) => Promise<void>
  syncNow: () => Promise<void>
  exportBackup: () => Promise<void>
  importBackup: (file: File) => Promise<void>
  readBlob: (id: string) => Promise<Blob | undefined>
}

const WardrobeContext = createContext<WardrobeValue | null>(null)

export function WardrobeProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [bootError, setBootError] = useState<string | null>(null)
  const [items, setItems] = useState<ClothingItem[]>([])
  const [outfits, setOutfits] = useState<Outfit[]>([])
  const [entries, setEntries] = useState<CalendarEntry[]>([])
  const [notes, setNotes] = useState<DayNote[]>([])
  const [images, setImages] = useState<ImageMeta[]>([])
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [syncing, setSyncing] = useState(false)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [toast, setToast] = useState<string | null>(null)
  const [blobTicks, setBlobTicks] = useState<Record<string, number>>({})
  const settingsRef = useRef(settings)
  const dataRef = useRef({ items, outfits, entries, notes, images })
  const syncingRef = useRef(false)
  const queuedRef = useRef(false)
  const debounceRef = useRef<number | null>(null)
  const scheduleRef = useRef<() => void>(() => {})
  const syncRef = useRef<(manual: boolean) => Promise<void>>(async () => {})
  const toastTimer = useRef<number | null>(null)
  settingsRef.current = settings
  dataRef.current = { items, outfits, entries, notes, images }

  function showToast(message: string) {
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3400)
  }

  function bump(ids: string[]) {
    if (!ids.length) return
    setBlobTicks((current) => {
      const next = { ...current }
      for (const id of ids) next[id] = (next[id] ?? 0) + 1
      return next
    })
  }

  function replaceSnapshot(snapshot: Snapshot) {
    setItems(snapshot.items)
    setOutfits(snapshot.outfits)
    setEntries(snapshot.entries)
    setNotes(snapshot.notes)
    setImages(snapshot.images)
  }

  syncRef.current = async (manual: boolean) => {
    const current = settingsRef.current
    if (!canSync(current)) {
      if (manual) showToast('Заполните владельца, репозиторий и токен')
      return
    }
    if (!navigator.onLine) {
      if (manual) showToast('Нет сети — изменения сохранены на устройстве')
      return
    }
    if (syncingRef.current) {
      queuedRef.current = true
      return
    }
    syncingRef.current = true
    setSyncing(true)
    try {
      const loaded = await loadAll()
      const output = await syncWithRemote({
        client: createGithubClient(current),
        local: loaded.snapshot,
        readBlob: async (id) => (await getBlob(id)) ?? null,
      })
      const downloadedIds = new Set(output.downloaded.map((file) => file.id))
      await applySnapshot(
        output.snapshot,
        output.downloaded,
        output.deletedBlobIds.filter((id) => !downloadedIds.has(id)),
      )
      const next: Settings = {
        ...settingsRef.current,
        lastSyncAt: Date.now(),
        lastSyncError: null,
        lastSyncWarning: output.warnings[0] ?? null,
        authBlocked: false,
      }
      await saveSettings(next)
      setSettings(next)
      replaceSnapshot(output.snapshot)
      bump([...output.downloaded.map((file) => file.id), ...output.deletedBlobIds])
      const summary =
        output.uploaded || output.downloadedCount
          ? `Синхронизировано. Отправлено фото: ${output.uploaded}, получено: ${output.downloadedCount}.`
          : 'Синхронизировано'
      showToast(output.warnings[0] ?? summary)
    } catch (error) {
      const message = error instanceof GithubError ? error.message : 'Не удалось синхронизироваться. Проверьте сеть и попробуйте ещё раз.'
      const authBlocked = error instanceof GithubError && (error.status === 401 || error.status === 403)
      const next = { ...settingsRef.current, lastSyncError: message, authBlocked }
      await saveSettings(next)
      setSettings(next)
      showToast(message)
    } finally {
      syncingRef.current = false
      setSyncing(false)
      if (queuedRef.current) {
        queuedRef.current = false
        scheduleRef.current()
      }
    }
  }

  scheduleRef.current = () => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current)
    debounceRef.current = window.setTimeout(() => {
      const current = settingsRef.current
      if (!current.autoSync || current.authBlocked || !canSync(current) || !navigator.onLine) return
      void syncRef.current(false)
    }, 2500)
  }

  useEffect(() => {
    let cancelled = false
    loadAll()
      .then(({ snapshot, settings: stored }) => {
        if (cancelled) return
        replaceSnapshot(snapshot)
        setSettings(stored)
        setReady(true)
      })
      .catch(() => {
        if (cancelled) return
        setBootError('Не удалось открыть локальную базу. Разрешите хранение данных сайта и обновите страницу.')
        setReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!ready || bootError) return
    const initial = window.setTimeout(() => scheduleRef.current(), 600)
    const onNetwork = () => {
      setOnline(navigator.onLine)
      if (navigator.onLine) scheduleRef.current()
    }
    window.addEventListener('online', onNetwork)
    window.addEventListener('offline', onNetwork)
    return () => {
      window.clearTimeout(initial)
      window.removeEventListener('online', onNetwork)
      window.removeEventListener('offline', onNetwork)
    }
  }, [ready, bootError])

  async function updateSettings(patch: Partial<Settings>, options?: { sync?: boolean }) {
    const next: Settings = { ...settingsRef.current, ...patch }
    if ('owner' in patch || 'repo' in patch || 'token' in patch || 'branch' in patch) {
      next.authBlocked = false
      next.lastSyncError = null
    }
    await saveSettings(next)
    setSettings(next)
    if (options?.sync) await syncRef.current(true)
    else if (patch.autoSync !== false) scheduleRef.current()
  }

  async function saveItem(input: SaveItemInput) {
    const now = Date.now()
    const existing = input.id ? dataRef.current.items.find((item) => item.id === input.id) : undefined
    const id = existing?.id ?? uid()
    let imageId = existing?.imageId ?? ''
    const touched: string[] = []
    if (input.imageBlob) {
      const previous = imageId
      imageId = uid()
      const meta: ImageMeta = {
        id: imageId,
        mime: input.imageMime || input.imageBlob.type || 'image/webp',
        updatedAt: now,
        deletedAt: null,
      }
      await putImage(meta, input.imageBlob)
      setImages((current) => upsert(current, meta))
      touched.push(imageId)
      if (previous) {
        const prev = dataRef.current.images.find((image) => image.id === previous)
        if (prev && !prev.deletedAt) {
          const tombstone = { ...prev, updatedAt: now, deletedAt: now }
          await putImage(tombstone)
          setImages((current) => upsert(current, tombstone))
          touched.push(previous)
        }
      }
    }
    if (!imageId) throw new Error('Добавьте фотографию')
    const item: ClothingItem = {
      id,
      name: input.name.trim(),
      category: input.category,
      color: input.color,
      seasons: input.seasons,
      weather: input.weather,
      brand: input.brand.trim(),
      size: input.size.trim(),
      note: input.note.trim(),
      imageId,
      cutout: input.cutout,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      deletedAt: null,
    }
    await putItem(item)
    setItems((current) => upsert(current, item))
    bump(touched)
    scheduleRef.current()
  }

  async function deleteItem(id: string) {
    const item = dataRef.current.items.find((entry) => entry.id === id)
    if (!item || item.deletedAt) return
    const now = Date.now()
    const tombstone = { ...item, updatedAt: now, deletedAt: now }
    await putItem(tombstone)
    setItems((current) => upsert(current, tombstone))
    showToast('Вещь удалена')
    scheduleRef.current()
  }

  async function saveOutfit(input: SaveOutfitInput) {
    const now = Date.now()
    const existing = input.id ? dataRef.current.outfits.find((outfit) => outfit.id === input.id) : undefined
    const id = existing?.id ?? uid()
    const previewImageId = uid()
    const mime = input.previewMime || input.previewBlob.type || 'image/webp'
    const preview: ImageMeta = { id: previewImageId, mime, updatedAt: now, deletedAt: null }
    await putImage(preview, input.previewBlob)
    if (existing?.previewImageId) {
      const prev = dataRef.current.images.find((image) => image.id === existing.previewImageId)
      if (prev && !prev.deletedAt) {
        await putImage({ ...prev, updatedAt: now, deletedAt: now })
        setImages((current) => upsert(current, { ...prev, updatedAt: now, deletedAt: now }))
      }
    }
    const outfit: Outfit = {
      id,
      name: input.name.trim() || 'Образ',
      seasons: input.seasons,
      weather: input.weather,
      occasion: input.occasion.trim(),
      layers: input.layers,
      background: input.background,
      previewImageId,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      deletedAt: null,
    }
    await putOutfit(outfit)
    setOutfits((current) => upsert(current, outfit))
    setImages((current) => upsert(current, preview))
    bump([previewImageId, existing?.previewImageId ?? ''].filter(Boolean))
    if (input.date) await assignOutfit(id, input.date, true)
    showToast(input.date ? 'Образ сохранён и назначен на день' : 'Образ сохранён')
    scheduleRef.current()
    return id
  }

  async function duplicateOutfit(id: string) {
    const outfit = dataRef.current.outfits.find((entry) => entry.id === id)
    if (!outfit || outfit.deletedAt) return
    const now = Date.now()
    let previewImageId = ''
    const source = outfit.previewImageId ? await getBlob(outfit.previewImageId) : undefined
    if (source) {
      previewImageId = uid()
      const meta = dataRef.current.images.find((image) => image.id === outfit.previewImageId)
      const copy: ImageMeta = { id: previewImageId, mime: meta?.mime || source.type || 'image/webp', updatedAt: now, deletedAt: null }
      await putImage(copy, source)
      setImages((current) => upsert(current, copy))
      bump([previewImageId])
    }
    const copy: Outfit = {
      ...outfit,
      id: uid(),
      name: outfit.name ? `${outfit.name} — копия` : 'Копия образа',
      layers: outfit.layers.map((layer) => ({ ...layer, id: uid() })),
      previewImageId,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    }
    await putOutfit(copy)
    setOutfits((current) => upsert(current, copy))
    showToast('Образ скопирован')
    scheduleRef.current()
  }

  async function deleteOutfit(id: string) {
    const outfit = dataRef.current.outfits.find((entry) => entry.id === id)
    if (!outfit || outfit.deletedAt) return
    const now = Date.now()
    const tombstone = { ...outfit, updatedAt: now, deletedAt: now }
    await putOutfit(tombstone)
    if (outfit.previewImageId) {
      const prev = dataRef.current.images.find((image) => image.id === outfit.previewImageId)
      if (prev && !prev.deletedAt) {
        const imageTombstone = { ...prev, updatedAt: now, deletedAt: now }
        await putImage(imageTombstone)
        setImages((current) => upsert(current, imageTombstone))
      }
    }
    const related = dataRef.current.entries.filter((entry) => isActive(entry) && entry.outfitId === id)
    for (const entry of related) await putEntry({ ...entry, updatedAt: now, deletedAt: now })
    setOutfits((current) => upsert(current, tombstone))
    setEntries((current) => current.map((entry) => (related.some((item) => item.id === entry.id) ? { ...entry, updatedAt: now, deletedAt: now } : entry)))
    showToast('Образ удалён')
    scheduleRef.current()
  }

  async function assignOutfit(outfitId: string, date: string, silent = false) {
    const exists = dataRef.current.entries.some((entry) => isActive(entry) && entry.outfitId === outfitId && entry.date === date)
    if (exists) {
      if (!silent) showToast('Этот образ уже назначен на выбранный день')
      return false
    }
    const now = Date.now()
    const entry: CalendarEntry = { id: uid(), date, outfitId, note: '', createdAt: now, updatedAt: now, deletedAt: null }
    await putEntry(entry)
    setEntries((current) => upsert(current, entry))
    if (!silent) showToast('Образ назначен')
    scheduleRef.current()
    return true
  }

  async function removeEntry(id: string) {
    const entry = dataRef.current.entries.find((item) => item.id === id)
    if (!entry || entry.deletedAt) return
    const now = Date.now()
    const tombstone = { ...entry, updatedAt: now, deletedAt: now }
    await putEntry(tombstone)
    setEntries((current) => upsert(current, tombstone))
    showToast('Убрано из дня')
    scheduleRef.current()
  }

  async function saveDayNote(date: string, note: string) {
    const text = note.trim()
    const existing = dataRef.current.notes.find((item) => item.id === date)
    if (!text && (!existing || existing.deletedAt)) return
    const now = Date.now()
    const record: DayNote = {
      id: date,
      date,
      note: text,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      deletedAt: text ? null : now,
    }
    await putNote(record)
    setNotes((current) => upsert(current, record))
    scheduleRef.current()
  }

  async function exportBackup() {
    const loaded = await loadAll()
    const blobs: Record<string, { mime: string; base64: string }> = {}
    for (const image of loaded.snapshot.images) {
      if (image.deletedAt) continue
      const blob = await getBlob(image.id)
      if (!blob) continue
      blobs[image.id] = { mime: image.mime || blob.type || 'image/webp', base64: await blobToBase64(blob) }
    }
    const json = JSON.stringify({ version: 1, exportedAt: Date.now(), ...loaded.snapshot, blobs })
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `garderob-${todayIso()}.json`
    link.click()
    URL.revokeObjectURL(url)
    showToast('Резервная копия сохранена')
  }

  async function importBackup(file: File) {
    try {
      const backup = parseBackup(await file.text())
      const loaded = await loadAll()
      const plan = planImport(loaded.snapshot, backup)
      const blobs = plan.writeBlobIds.map((id) => {
        const entry = backup.blobs[id]
        return { id, blob: base64ToBlob(entry?.base64 ?? '', entry?.mime || 'image/webp') }
      })
      const deleteBlobIds = plan.snapshot.images.filter((image) => image.deletedAt).map((image) => image.id)
      await applySnapshot(plan.snapshot, blobs, deleteBlobIds)
      replaceSnapshot(plan.snapshot)
      bump([...plan.writeBlobIds, ...deleteBlobIds])
      showToast('Резервная копия объединена с гардеробом')
      scheduleRef.current()
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Не удалось прочитать файл')
    }
  }

  const value: WardrobeValue = {
    ready,
    bootError,
    items,
    outfits,
    entries,
    notes,
    images,
    settings,
    syncing,
    online,
    toast,
    blobTicks,
    showToast,
    saveItem,
    deleteItem,
    saveOutfit,
    duplicateOutfit,
    deleteOutfit,
    assignOutfit: (outfitId, date) => assignOutfit(outfitId, date),
    removeEntry,
    saveDayNote,
    updateSettings,
    syncNow: () => syncRef.current(true),
    exportBackup,
    importBackup,
    readBlob: getBlob,
  }

  return <WardrobeContext.Provider value={value}>{children}</WardrobeContext.Provider>
}

export function useWardrobe(): WardrobeValue {
  const value = useContext(WardrobeContext)
  if (!value) throw new Error('Гардероб не инициализирован')
  return value
}

function upsert<T extends { id: string }>(rows: T[], row: T): T[] {
  const index = rows.findIndex((item) => item.id === row.id)
  if (index === -1) return [row, ...rows]
  const next = rows.slice()
  next[index] = row
  return next
}
