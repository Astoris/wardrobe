import { useState } from 'react'
import { useImageUrl } from '@/components/useImageUrl'
import { Button, ConfirmDialog, RatioFrame, Screen } from '@/components/ui'
import { formatLong, todayIso } from '@/lib/dates'
import { paths } from '@/lib/routes'
import { plural } from '@/lib/text'
import { itemInsights } from '@/lib/wear'
import { CATEGORIES, COLORS, SEASONS, WEATHER, isActive, labelOf } from '@/types'
import { useWardrobe } from '@/store/WardrobeContext'

export function ItemPage({ id, push }: { id: string; push: (hash: string) => void }) {
  const { items, outfits, entries, deleteItem } = useWardrobe()
  const item = items.find((entry) => entry.id === id && isActive(entry))
  const url = useImageUrl(item?.imageId)
  const [confirm, setConfirm] = useState(false)
  if (!item) {
    return (
      <Screen screen="item" title="Вещь не найдена" onBack={() => push(paths.wardrobe)}>
        <p className="text-sm text-muted">Её больше нет в гардеробе.</p>
      </Screen>
    )
  }
  const insights = itemInsights(item.id, outfits, entries, todayIso())
  const color = COLORS.find((entry) => entry.id === item.color)
  const title = item.name || labelOf(CATEGORIES, item.category) || 'Вещь'
  const wornText = insights.worn === 0 ? 'Пока не носили' : `Носили ${insights.worn} ${plural(insights.worn, 'раз', 'раза', 'раз')}`

  return (
    <Screen
      screen="item"
      title={title}
      onBack={() => push(paths.wardrobe)}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => push(paths.editItem(item.id))}>
            Изменить
          </Button>
          <Button variant="danger" onClick={() => setConfirm(true)}>
            Удалить
          </Button>
        </div>
      }
    >
      <RatioFrame className="rounded-[28px] bg-studio">
        {url ? <img src={url} alt={title} className="absolute inset-0 h-full w-full object-contain p-4" /> : <div className="absolute inset-0 animate-pulse" />}
      </RatioFrame>
      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        <span className="rounded-full bg-card px-3 py-1 ring-1 ring-line">{labelOf(CATEGORIES, item.category)}</span>
        {color ? <span className="rounded-full bg-card px-3 py-1 ring-1 ring-line">{color.label}</span> : null}
        {item.cutout ? <span className="rounded-full bg-card px-3 py-1 ring-1 ring-line">Фон убран</span> : null}
      </div>
      <dl className="mt-5 space-y-3 text-sm">
        <Fact label="Сезон" value={item.seasons.map((season) => labelOf(SEASONS, season)).filter(Boolean).join(', ')} />
        <Fact label="Погода" value={item.weather.map((kind) => labelOf(WEATHER, kind)).filter(Boolean).join(', ')} />
        <Fact label="Бренд" value={item.brand} />
        <Fact label="Размер" value={item.size} />
        <Fact label="Заметка" value={item.note} />
      </dl>
      <section className="mt-6 rounded-[24px] bg-card p-4 ring-1 ring-line">
        <h2 className="font-serif text-2xl font-medium">Носка</h2>
        <p className="mt-1 text-sm">{wornText}</p>
        {insights.planned > 0 ? <p className="text-sm text-muted">В планах: {insights.planned}</p> : null}
      </section>
      <section className="mt-4">
        <h2 className="font-serif text-2xl font-medium">В образах</h2>
        {insights.outfits.length === 0 ? <p className="mt-2 text-sm text-muted">Пока не входит ни в один образ.</p> : (
          <div className="mt-2 space-y-2">
            {insights.outfits.map((outfit) => (
              <button key={outfit.id} type="button" onClick={() => push(paths.editOutfit(outfit.id))} className="flex w-full items-center justify-between rounded-2xl bg-card px-4 py-3 text-left ring-1 ring-line">
                <span className="font-medium">{outfit.name}</span>
                <span className="text-sm text-muted">Открыть</span>
              </button>
            ))}
          </div>
        )}
        {insights.dates.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {insights.dates.slice(0, 8).map((date) => (
              <button key={date} type="button" onClick={() => push(paths.calendar(date))} className="rounded-full bg-studio px-3 py-1 text-xs">
                {formatLong(date)}
              </button>
            ))}
          </div>
        ) : null}
      </section>
      <ConfirmDialog
        open={confirm}
        title="Удалить вещь?"
        body="Она пропадёт из гардероба. Уже собранные образы сохранят её фото."
        confirmLabel="Удалить"
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false)
          void deleteItem(item.id).then(() => push(paths.wardrobe))
        }}
      />
    </Screen>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  if (!value) return null
  return (
    <div className="flex gap-4">
      <dt className="w-24 shrink-0 text-muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
