import { useRef, useState, type FormEvent } from 'react'
import { CameraIcon, ImageIcon } from '@/components/Icons'
import { useImageUrl } from '@/components/useImageUrl'
import { Button, Chip, RatioFrame, Screen, Switch } from '@/components/ui'
import { removeImageBackground } from '@/lib/background'
import { compressImage } from '@/lib/images'
import { paths } from '@/lib/routes'
import { toggleIn } from '@/lib/text'
import { CATEGORIES, COLORS, SEASONS, WEATHER, type CategoryId, type ClothingItem, type ColorId, type SeasonId, type WeatherId } from '@/types'
import { useWardrobe } from '@/store/WardrobeContext'
import { ColorDot } from '@/components/ui'

type Photo = { blob: Blob; mime: string; url: string }

export function ItemFormPage({ mode, id, push }: { mode: 'new' | 'edit'; id?: string; push: (hash: string) => void }) {
  const { items, settings, saveItem } = useWardrobe()
  const existing = mode === 'edit' ? items.find((item) => item.id === id && !item.deletedAt) : undefined
  if (mode === 'edit' && !existing) {
    return (
      <Screen screen="item-form" title="Вещь не найдена" onBack={() => push(paths.wardrobe)}>
        <p className="text-sm text-muted">Возможно, она уже удалена.</p>
      </Screen>
    )
  }
  return <ItemForm existing={existing} push={push} removeByDefault={settings.removeBackgroundByDefault} saveItem={saveItem} />
}

function ItemForm({
  existing,
  push,
  removeByDefault,
  saveItem,
}: {
  existing?: ClothingItem
  push: (hash: string) => void
  removeByDefault: boolean
  saveItem: ReturnType<typeof useWardrobe>['saveItem']
}) {
  const currentUrl = useImageUrl(existing?.imageId)
  const [name, setName] = useState(existing?.name ?? '')
  const [category, setCategory] = useState<CategoryId | ''>(existing?.category ?? '')
  const [color, setColor] = useState<ColorId | ''>(existing?.color ?? '')
  const [seasons, setSeasons] = useState<SeasonId[]>(existing?.seasons ?? [])
  const [weather, setWeather] = useState<WeatherId[]>(existing?.weather ?? [])
  const [brand, setBrand] = useState(existing?.brand ?? '')
  const [size, setSize] = useState(existing?.size ?? '')
  const [note, setNote] = useState(existing?.note ?? '')
  const [removeBg, setRemoveBg] = useState(removeByDefault)
  const [original, setOriginal] = useState<Photo | null>(null)
  const [cutout, setCutout] = useState<Photo | null>(null)
  const [choice, setChoice] = useState<'original' | 'cutout'>('original')
  const [preparing, setPreparing] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [progress, setProgress] = useState('Вырезаем фон…')
  const [percent, setPercent] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const requestRef = useRef(0)
  const pinRef = useRef<'original' | 'cutout' | null>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)

  async function takeFile(file: File | undefined) {
    if (!file) return
    if (file.size > 30 * 1024 * 1024) {
      setError('Слишком большой файл. Выберите фото до 30 МБ.')
      return
    }
    const request = ++requestRef.current
    pinRef.current = null
    setError(null)
    setCutout(null)
    setChoice('original')
    setPreparing(true)
    try {
      const compressed = await compressImage(file, { preserveAlpha: false })
      if (request !== requestRef.current) return
      const url = URL.createObjectURL(compressed.blob)
      setOriginal({ blob: compressed.blob, mime: compressed.mime, url })
      if (removeBg) void runRemoval(compressed.blob, request)
    } catch {
      if (request === requestRef.current) setError('Это фото не удалось открыть. Выберите JPEG или PNG.')
    } finally {
      if (request === requestRef.current) setPreparing(false)
    }
  }

  async function runRemoval(blob: Blob, request: number) {
    setRemoving(true)
    setPercent(null)
    setProgress('Загрузка модели…')
    try {
      const raw = await removeImageBackground(blob, (label, value) => {
        if (request !== requestRef.current) return
        setProgress(label)
        setPercent(value)
      })
      if (request !== requestRef.current) return
      const compressed = await compressImage(raw, { preserveAlpha: true })
      if (request !== requestRef.current) return
      setCutout({ blob: compressed.blob, mime: compressed.mime, url: URL.createObjectURL(compressed.blob) })
      if (pinRef.current !== 'original') setChoice('cutout')
    } catch {
      if (request !== requestRef.current) return
      setError('Не удалось убрать фон. Можно сохранить исходное фото.')
      setChoice('original')
      pinRef.current = 'original'
    } finally {
      if (request === requestRef.current) setRemoving(false)
    }
  }

  function toggleRemoval(next: boolean) {
    setRemoveBg(next)
    if (!next) {
      pinRef.current = 'original'
      setChoice('original')
      return
    }
    pinRef.current = 'cutout'
    if (cutout) setChoice('cutout')
    else if (original && !removing) {
      const request = requestRef.current
      void runRemoval(original.blob, request)
    }
  }

  const displayUrl = original ? (choice === 'cutout' && cutout ? cutout.url : original.url) : currentUrl
  const waitingForCutout = Boolean(original && removeBg && choice === 'cutout' && !cutout)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!category) {
      setError('Выберите категорию')
      return
    }
    if (!existing && !original) {
      setError('Добавьте фотографию')
      return
    }
    if (waitingForCutout) return
    const selected = choice === 'cutout' && cutout ? cutout : original
    setSaving(true)
    setError(null)
    try {
      await saveItem({
        id: existing?.id,
        name,
        category,
        color,
        seasons,
        weather,
        brand,
        size,
        note,
        cutout: Boolean(selected && choice === 'cutout' && cutout) || (!selected && Boolean(existing?.cutout)),
        imageBlob: selected?.blob,
        imageMime: selected?.mime,
      })
      push(paths.wardrobe)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить вещь')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Screen screen="item-form" title={existing ? 'Правка' : 'Новая вещь'} onBack={() => push(existing ? paths.item(existing.id) : paths.wardrobe)}>
      <form onSubmit={(event) => void onSubmit(event)} className="space-y-5">
        <RatioFrame className="rounded-[28px] bg-studio">
          {displayUrl ? <img src={displayUrl} alt="Фото вещи" className="absolute inset-0 h-full w-full object-contain" /> : (
            <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
              <p className="font-serif text-4xl font-medium">Фото вещи</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">Снимите на камеру или выберите снимок из галереи.</p>
            </div>
          )}
          {preparing || removing ? (
            <div className="absolute inset-x-0 bottom-0 bg-paper/92 p-3">
              <p className="text-xs text-ink">{preparing ? 'Обрабатываем фото…' : progress}</p>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-line">
                <div className="h-full bg-accent transition-all" style={{ width: percent == null ? '35%' : `${percent}%` }} />
              </div>
            </div>
          ) : null}
        </RatioFrame>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => cameraRef.current?.click()}>
            <CameraIcon className="mr-2 h-5 w-5" /> Камера
          </Button>
          <Button variant="secondary" onClick={() => galleryRef.current?.click()}>
            <ImageIcon className="mr-2 h-5 w-5" /> Галерея
          </Button>
        </div>
        <input ref={cameraRef} data-testid="photo-camera" className="hidden" type="file" accept="image/*" capture="environment" onChange={(event) => { void takeFile(event.target.files?.[0]); event.target.value = '' }} />
        <input ref={galleryRef} data-testid="photo-gallery" className="hidden" type="file" accept="image/*" onChange={(event) => { void takeFile(event.target.files?.[0]); event.target.value = '' }} />

        <Switch checked={removeBg} onChange={toggleRemoval} label="Убрать фон" hint="В первый раз модель скачивается на телефон. Если не получится — останется обычное фото." />
        {original ? (
          <div className="grid grid-cols-2 gap-2 rounded-full bg-card p-1 ring-1 ring-line">
            <button type="button" aria-pressed={choice === 'cutout'} disabled={!cutout} onClick={() => { pinRef.current = 'cutout'; setChoice('cutout') }} className={`h-10 rounded-full text-sm ${choice === 'cutout' ? 'bg-accent text-paper' : 'text-muted'} disabled:opacity-40`}>
              Вырез
            </button>
            <button type="button" aria-pressed={choice === 'original'} onClick={() => { pinRef.current = 'original'; setChoice('original') }} className={`h-10 rounded-full text-sm ${choice === 'original' ? 'bg-accent text-paper' : 'text-muted'}`}>
              Исходник
            </button>
          </div>
        ) : null}
        {error ? <p className="text-sm text-danger">{error}</p> : null}

        <label className="block">
          <span className="mb-1.5 block text-sm text-muted">Название</span>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Белая рубашка" className="h-12 w-full rounded-2xl bg-card px-4 ring-1 ring-line outline-none placeholder:text-muted/70" />
        </label>

        <div>
          <p className="mb-2 text-sm text-muted">Категория</p>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((item) => (
              <Chip key={item.id} pressed={category === item.id} onClick={() => setCategory(item.id)}>
                {item.label}
              </Chip>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm text-muted">Цвет</p>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((item) => (
              <button key={item.id} type="button" aria-pressed={color === item.id} onClick={() => setColor(color === item.id ? '' : item.id)} className={`inline-flex h-9 items-center gap-2 rounded-full px-3 text-sm ${color === item.id ? 'bg-accent text-paper' : 'bg-card ring-1 ring-line'}`}>
                <ColorDot swatch={item.swatch} className="h-3.5 w-3.5" />
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm text-muted">Сезон</p>
          <div className="flex flex-wrap gap-2">
            {SEASONS.map((item) => (
              <Chip key={item.id} pressed={seasons.includes(item.id)} onClick={() => setSeasons((current) => toggleIn(current, item.id))}>
                {item.label}
              </Chip>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm text-muted">Погода</p>
          <div className="flex flex-wrap gap-2">
            {WEATHER.map((item) => (
              <Chip key={item.id} pressed={weather.includes(item.id)} onClick={() => setWeather((current) => toggleIn(current, item.id))}>
                {item.label}
              </Chip>
            ))}
          </div>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-sm text-muted">Бренд</span>
          <input value={brand} onChange={(event) => setBrand(event.target.value)} placeholder="Название марки" className="h-12 w-full rounded-2xl bg-card px-4 ring-1 ring-line outline-none placeholder:text-muted/70" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm text-muted">Размер</span>
          <input value={size} onChange={(event) => setSize(event.target.value)} placeholder="M, 42, 38" className="h-12 w-full rounded-2xl bg-card px-4 ring-1 ring-line outline-none placeholder:text-muted/70" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm text-muted">Заметка</span>
          <textarea value={note} rows={3} onChange={(event) => setNote(event.target.value)} placeholder="Ткань, где купили, как сочетать" className="w-full resize-none rounded-2xl bg-card px-4 py-3 ring-1 ring-line outline-none placeholder:text-muted/70" />
        </label>
        <Button type="submit" full disabled={saving || preparing || waitingForCutout}>
          {saving ? 'Сохраняем…' : waitingForCutout ? 'Готовим вырез…' : 'Сохранить в гардероб'}
        </Button>
      </form>
    </Screen>
  )
}
