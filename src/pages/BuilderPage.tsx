import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useImageUrl } from '@/components/useImageUrl'
import { Button, Chip, Screen, Sheet } from '@/components/ui'
import { compressImage, renderOutfitPreview } from '@/lib/images'
import { paths, type Route } from '@/lib/routes'
import { toggleIn, uid } from '@/lib/text'
import { BACKGROUNDS, CATEGORIES, SEASONS, WEATHER, isActive, labelOf, type ClothingItem, type OutfitLayer, type SeasonId, type WeatherId } from '@/types'
import { useWardrobe } from '@/store/WardrobeContext'

export function BuilderPage({ route, push }: { route: Extract<Route, { screen: 'builder' }>; push: (hash: string) => void }) {
  const { items, outfits, saveOutfit, readBlob, showToast } = useWardrobe()
  const existing = route.outfitId ? outfits.find((outfit) => outfit.id === route.outfitId && isActive(outfit)) : undefined
  if (route.outfitId && !existing) {
    return (
      <div className="fixed inset-0 bg-paper">
        <Screen screen="builder" title="Образ не найден" onBack={() => push(paths.outfits)}>
          <p className="text-sm text-muted">Возможно, он уже удалён.</p>
        </Screen>
      </div>
    )
  }
  return <Builder existingId={existing?.id} initialLayers={existing?.layers ?? []} initialName={existing?.name ?? ''} initialSeasons={existing?.seasons ?? []} initialWeather={existing?.weather ?? []} initialOccasion={existing?.occasion ?? ''} initialBackground={existing?.background ?? BACKGROUNDS[0].value} date={route.date} items={items} push={push} saveOutfit={saveOutfit} readBlob={readBlob} showToast={showToast} />
}

function Builder({
  existingId,
  initialLayers,
  initialName,
  initialSeasons,
  initialWeather,
  initialOccasion,
  initialBackground,
  date,
  items,
  push,
  saveOutfit,
  readBlob,
  showToast,
}: {
  existingId?: string
  initialLayers: OutfitLayer[]
  initialName: string
  initialSeasons: SeasonId[]
  initialWeather: WeatherId[]
  initialOccasion: string
  initialBackground: string
  date?: string
  items: ClothingItem[]
  push: (hash: string) => void
  saveOutfit: ReturnType<typeof useWardrobe>['saveOutfit']
  readBlob: ReturnType<typeof useWardrobe>['readBlob']
  showToast: (message: string) => void
}) {
  const [layers, setLayers] = useState(initialLayers)
  const [selected, setSelected] = useState<string | null>(null)
  const [background, setBackground] = useState(initialBackground)
  const [category, setCategory] = useState<string>('all')
  const [sheet, setSheet] = useState(false)
  const [name, setName] = useState(initialName)
  const [seasons, setSeasons] = useState(initialSeasons)
  const [weather, setWeather] = useState(initialWeather)
  const [occasion, setOccasion] = useState(initialOccasion)
  const [assignDate, setAssignDate] = useState(Boolean(date))
  const [busy, setBusy] = useState(false)
  const canvasRef = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const drag = useRef<{ id: string; px: number; py: number } | null>(null)
  const pinch = useRef<{ id: string; dist: number; scale: number } | null>(null)
  const active = items.filter(isActive)
  const strip = category === 'all' ? active : active.filter((item) => item.category === category)
  const current = layers.find((layer) => layer.id === selected) ?? null

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!selected || (event.key !== 'Delete' && event.key !== 'Backspace')) return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      setLayers((list) => list.filter((layer) => layer.id !== selected))
      setSelected(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected])

  function addItem(itemId: string) {
    const id = uid()
    setLayers((list) => {
      const z = list.reduce((max, layer) => Math.max(max, layer.z), 0) + 1
      return [...list, { id, itemId, x: clamp(0.5 + (Math.random() - 0.5) * 0.08, 0.2, 0.8), y: clamp(0.46 + (Math.random() - 0.5) * 0.06, 0.2, 0.8), scale: 1, rotation: 0, z }]
    })
    setSelected(id)
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const host = (event.target as HTMLElement).closest('[data-layer]')
    const id = host?.getAttribute('data-layer')
    if (!id) {
      if (pointers.current.size === 1) setSelected(null)
      return
    }
    setSelected(id)
    if (pointers.current.size >= 2) {
      const [first, second] = [...pointers.current.values()]
      const dist = Math.max(Math.hypot((first?.x ?? 0) - (second?.x ?? 0), (first?.y ?? 0) - (second?.y ?? 0)), 1)
      const layer = layers.find((item) => item.id === id)
      pinch.current = { id, dist, scale: layer?.scale ?? 1 }
      drag.current = null
      return
    }
    drag.current = { id, px: event.clientX, py: event.clientY }
    pinch.current = null
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.current.size >= 2 && pinch.current) {
      const [first, second] = [...pointers.current.values()]
      const dist = Math.max(Math.hypot((first?.x ?? 0) - (second?.x ?? 0), (first?.y ?? 0) - (second?.y ?? 0)), 1)
      const scale = clamp(pinch.current.scale * (dist / pinch.current.dist), 0.25, 3)
      const id = pinch.current.id
      setLayers((list) => list.map((layer) => (layer.id === id ? { ...layer, scale } : layer)))
      return
    }
    const moving = drag.current
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!moving || !rect) return
    const dx = (event.clientX - moving.px) / rect.width
    const dy = (event.clientY - moving.py) / rect.height
    moving.px = event.clientX
    moving.py = event.clientY
    setLayers((list) => list.map((layer) => (layer.id === moving.id ? { ...layer, x: clamp(layer.x + dx, 0.04, 0.96), y: clamp(layer.y + dy, 0.04, 0.96) } : layer)))
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) pinch.current = null
    if (pointers.current.size === 0) drag.current = null
  }

  function reorder(id: string, direction: -1 | 1) {
    setLayers((list) => {
      const sorted = [...list].sort((a, b) => a.z - b.z)
      const index = sorted.findIndex((layer) => layer.id === id)
      const target = index + direction
      if (index < 0 || target < 0 || target >= sorted.length) return list
      const next = sorted.slice()
      const [layer] = next.splice(index, 1)
      if (!layer) return list
      next.splice(target, 0, layer)
      return next.map((item, position) => ({ ...item, z: position + 1 }))
    })
  }

  async function commit() {
    if (!layers.length) {
      showToast('Добавьте хотя бы одну вещь на холст')
      return
    }
    setBusy(true)
    try {
      const images = new Map<string, Blob>()
      for (const layer of layers) {
        const item = items.find((entry) => entry.id === layer.itemId)
        if (!item) continue
        const blob = await readBlob(item.imageId)
        if (blob) images.set(layer.itemId, blob)
      }
      const preview = await renderOutfitPreview({ layers, images, background })
      const compressed = await compressImage(preview, { preserveAlpha: false })
      await saveOutfit({
        id: existingId,
        name,
        seasons,
        weather,
        occasion,
        layers,
        background,
        previewBlob: compressed.blob,
        previewMime: compressed.mime,
        date: assignDate ? date : undefined,
      })
      push(date ? paths.calendar(date) : paths.outfits)
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Не удалось сохранить образ')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div data-screen="builder" className="fixed inset-0 flex flex-col bg-paper text-ink">
      <header className="flex items-center gap-3 px-4 pb-2 pt-[calc(0.7rem+env(safe-area-inset-top))]">
        <button type="button" aria-label="Назад" onClick={() => push(date ? paths.calendar(date) : paths.outfits)} className="grid h-10 w-10 place-items-center rounded-full bg-card ring-1 ring-line">
          <span className="font-serif text-2xl leading-none">‹</span>
        </button>
        <h1 className="min-w-0 flex-1 truncate font-serif text-[1.7rem] font-medium">{existingId ? 'Правка образа' : 'Новый образ'}</h1>
        <Button onClick={() => (layers.length ? setSheet(true) : showToast('Добавьте хотя бы одну вещь на холст'))}>Сохранить</Button>
      </header>
      <div className="min-h-0 flex-1 px-4">
        <div
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onContextMenu={(event) => event.preventDefault()}
          className="relative h-full min-h-[220px] overflow-hidden rounded-[28px] touch-none"
          style={{ background }}
        >
          {layers.length === 0 ? <p className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-sm leading-relaxed text-ink/60">Нажмите на вещь внизу, чтобы положить её на холст. Перетаскивайте, меняйте размер щипком или ползунком.</p> : null}
          {[...layers].sort((a, b) => a.z - b.z).map((layer) => (
            <LayerView key={layer.id} layer={layer} item={items.find((entry) => entry.id === layer.itemId)} selected={layer.id === selected} />
          ))}
        </div>
      </div>
      <div className="px-4 pt-3 pb-[calc(0.7rem+env(safe-area-inset-bottom))]">
        {current ? (
          <div className="mb-3 space-y-2">
            <label className="flex items-center gap-3 text-xs text-muted">
              Размер
              <input aria-label="Размер" type="range" min={0.25} max={3} step={0.01} value={current.scale} onChange={(event) => setLayers((list) => list.map((layer) => (layer.id === current.id ? { ...layer, scale: Number(event.target.value) } : layer)))} />
            </label>
            <label className="flex items-center gap-3 text-xs text-muted">
              Поворот
              <input aria-label="Поворот" type="range" min={-180} max={180} step={1} value={wrap(current.rotation)} onChange={(event) => setLayers((list) => list.map((layer) => (layer.id === current.id ? { ...layer, rotation: Number(event.target.value) } : layer)))} />
            </label>
            <div className="no-scrollbar flex gap-2 overflow-x-auto">
              <SmallButton label="Повернуть влево" onClick={() => setLayers((list) => list.map((layer) => (layer.id === current.id ? { ...layer, rotation: wrap(layer.rotation - 15) } : layer)))}>↺</SmallButton>
              <SmallButton label="Повернуть вправо" onClick={() => setLayers((list) => list.map((layer) => (layer.id === current.id ? { ...layer, rotation: wrap(layer.rotation + 15) } : layer)))}>↻</SmallButton>
              <SmallButton label="На задний план" onClick={() => reorder(current.id, -1)}>Назад</SmallButton>
              <SmallButton label="На передний план" onClick={() => reorder(current.id, 1)}>Вперёд</SmallButton>
              <SmallButton label="Убрать с холста" onClick={() => { setLayers((list) => list.filter((layer) => layer.id !== current.id)); setSelected(null) }}>Убрать</SmallButton>
            </div>
          </div>
        ) : (
          <p className="mb-3 text-center text-xs text-muted">Выберите вещь на холсте, чтобы менять размер и порядок.</p>
        )}
        <div className="mb-3 flex gap-2">
          {BACKGROUNDS.map((tone) => (
            <button key={tone.id} type="button" aria-label={tone.label} onClick={() => setBackground(tone.value)} className="h-7 w-7 rounded-full ring-1 ring-ink/15" style={{ background: tone.value, outline: background === tone.value ? '2px solid #241E1B' : undefined, outlineOffset: 2 }} />
          ))}
        </div>
        <div className="no-scrollbar mb-2 flex gap-2 overflow-x-auto">
          <Chip pressed={category === 'all'} onClick={() => setCategory('all')}>Все</Chip>
          {CATEGORIES.map((item) => (
            <Chip key={item.id} pressed={category === item.id} onClick={() => setCategory(item.id)}>
              {item.label}
            </Chip>
          ))}
        </div>
        {active.length === 0 ? (
          <button type="button" onClick={() => push(paths.newItem)} className="text-sm text-ink underline">
            Сначала добавьте вещи в гардероб
          </button>
        ) : (
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {strip.map((item) => (
              <StripItem key={item.id} item={item} onClick={() => addItem(item.id)} />
            ))}
            {strip.length === 0 ? <p className="py-6 text-sm text-muted">В этой категории пусто.</p> : null}
          </div>
        )}
      </div>
      <Sheet open={sheet} title="Сохранить образ" onClose={() => setSheet(false)}>
        <label className="block">
          <span className="mb-1.5 block text-sm text-muted">Название</span>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Лён и молоко" className="h-12 w-full rounded-2xl bg-card px-4 ring-1 ring-line outline-none" />
        </label>
        <p className="mt-4 mb-2 text-sm text-muted">Сезон</p>
        <div className="flex flex-wrap gap-2">
          {SEASONS.map((item) => (
            <Chip key={item.id} pressed={seasons.includes(item.id)} onClick={() => setSeasons((current) => toggleIn(current, item.id))}>{item.label}</Chip>
          ))}
        </div>
        <p className="mt-4 mb-2 text-sm text-muted">Погода</p>
        <div className="flex flex-wrap gap-2">
          {WEATHER.map((item) => (
            <Chip key={item.id} pressed={weather.includes(item.id)} onClick={() => setWeather((current) => toggleIn(current, item.id))}>{item.label}</Chip>
          ))}
        </div>
        <label className="mt-4 block">
          <span className="mb-1.5 block text-sm text-muted">Повод</span>
          <input value={occasion} onChange={(event) => setOccasion(event.target.value)} placeholder="Прогулка, офис, ужин" className="h-12 w-full rounded-2xl bg-card px-4 ring-1 ring-line outline-none" />
        </label>
        {date ? (
          <label className="mt-4 flex items-center gap-3 text-sm">
            <input type="checkbox" checked={assignDate} onChange={(event) => setAssignDate(event.target.checked)} />
            Назначить на этот день
          </label>
        ) : null}
        <Button className="mt-5" full disabled={busy} onClick={() => void commit()}>
          {busy ? 'Сохраняем…' : 'Сохранить образ'}
        </Button>
      </Sheet>
    </div>
  )
}

function LayerView({ layer, item, selected }: { layer: OutfitLayer; item?: ClothingItem; selected: boolean }) {
  const url = useImageUrl(item?.imageId)
  const title = item?.name || (item ? labelOf(CATEGORIES, item.category) : 'Вещь')
  return (
    <div
      data-layer={layer.id}
      className="absolute"
      style={{
        left: `${layer.x * 100}%`,
        top: `${layer.y * 100}%`,
        width: '42%',
        zIndex: layer.z,
        transform: `translate(-50%, -50%) rotate(${layer.rotation}deg) scale(${layer.scale})`,
        outline: selected ? '2px solid rgba(28,25,23,0.85)' : undefined,
        outlineOffset: 6,
        borderRadius: 12,
      }}
    >
      {url ? <img src={url} alt={title} draggable={false} className="pointer-events-none w-full select-none" /> : <div className="aspect-[3/4] rounded-xl bg-white/40" />}
    </div>
  )
}

function StripItem({ item, onClick }: { item: ClothingItem; onClick: () => void }) {
  const url = useImageUrl(item.imageId)
  const title = item.name || labelOf(CATEGORIES, item.category) || 'Вещь'
  return (
    <button type="button" onClick={onClick} className="w-16 shrink-0 text-center">
      <span className="block aspect-[3/4] overflow-hidden rounded-2xl bg-studio">
        {url ? <img src={url} alt="" className="h-full w-full object-contain" /> : null}
      </span>
      <span className="mt-1 block truncate text-[11px]">{title}</span>
    </button>
  )
}

function SmallButton({ children, label, onClick }: { children: string; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="h-9 shrink-0 rounded-full bg-card px-3 text-sm ring-1 ring-line">
      {children}
    </button>
  )
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function wrap(value: number): number {
  return ((value + 180) % 360 + 360) % 360 - 180
}
