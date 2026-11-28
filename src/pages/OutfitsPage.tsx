import { useMemo, useState } from 'react'
import { OutfitCard } from '@/components/ItemCard'
import { PlusIcon } from '@/components/Icons'
import { Button, Chip, ChipRow, ConfirmDialog, EmptyState, IconButton, Screen, Sheet, TextInput } from '@/components/ui'
import { filterOutfits, type OutfitFilters } from '@/lib/filter'
import { formatLong, todayIso } from '@/lib/dates'
import { paths } from '@/lib/routes'
import { toggleIn } from '@/lib/text'
import { SEASONS, WEATHER, labelOf, type Outfit } from '@/types'
import { useWardrobe } from '@/store/WardrobeContext'

export function OutfitsPage({ push }: { push: (hash: string) => void }) {
  const { outfits, duplicateOutfit, deleteOutfit, assignOutfit } = useWardrobe()
  const [filters, setFilters] = useState<OutfitFilters>({ query: '', seasons: [], weather: [] })
  const [menu, setMenu] = useState<Outfit | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)
  const [date, setDate] = useState(todayIso())
  const visible = useMemo(() => filterOutfits(outfits, filters), [outfits, filters])
  const total = outfits.filter((outfit) => !outfit.deletedAt).length

  return (
    <Screen
      screen="outfits"
      large
      title="Образы"
      subtitle={total ? `${total} в коллекции` : 'Коллекция пуста'}
      action={
        <IconButton label="Новый образ" onClick={() => push(paths.newOutfit())}>
          <PlusIcon className="h-5 w-5" />
        </IconButton>
      }
    >
      <div className="sticky top-0 z-10 -mx-4 bg-paper/95 px-4 pb-3 backdrop-blur">
        <input
          type="search"
          value={filters.query}
          onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))}
          placeholder="Поиск по названию и поводу"
          aria-label="Поиск по названию и поводу"
          className="h-11 w-full rounded-full bg-card px-4 ring-1 ring-line outline-none placeholder:text-muted/70"
        />
        <div className="mt-3">
          <ChipRow>
            {SEASONS.map((season) => (
              <Chip key={season.id} pressed={filters.seasons.includes(season.id)} onClick={() => setFilters((current) => ({ ...current, seasons: toggleIn(current.seasons, season.id) }))}>
                {season.label}
              </Chip>
            ))}
            {WEATHER.map((kind) => (
              <Chip key={kind.id} pressed={filters.weather.includes(kind.id)} onClick={() => setFilters((current) => ({ ...current, weather: toggleIn(current.weather, kind.id) }))}>
                {kind.label}
              </Chip>
            ))}
          </ChipRow>
        </div>
      </div>
      {visible.length === 0 ? (
        <EmptyState
          title={total === 0 ? 'Образов пока нет' : 'Ничего не нашлось'}
          text={total === 0 ? 'Соберите первый образ: разложите вещи на холсте, как на полу.' : 'Попробуйте другой сезон или снимите фильтр.'}
          action={total === 0 ? <Button onClick={() => push(paths.newOutfit())}>Собрать первый образ</Button> : <Button variant="secondary" onClick={() => setFilters({ query: '', seasons: [], weather: [] })}>Сбросить</Button>}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((outfit) => (
            <OutfitCard
              key={outfit.id}
              name={outfit.name}
              imageId={outfit.previewImageId}
              subtitle={[...outfit.seasons.map((season) => labelOf(SEASONS, season)), outfit.occasion].filter(Boolean).join(' · ')}
              onClick={() => setMenu(outfit)}
            />
          ))}
        </div>
      )}

      <Sheet open={Boolean(menu) && !assignOpen} title={menu?.name ?? 'Образ'} onClose={() => setMenu(null)}>
        {menu ? (
          <div className="grid gap-2">
            <Button onClick={() => push(paths.editOutfit(menu.id))}>Изменить</Button>
            <Button variant="secondary" onClick={() => { void duplicateOutfit(menu.id); setMenu(null) }}>Дублировать</Button>
            <Button variant="secondary" onClick={() => { setDate(todayIso()); setAssignOpen(true) }}>Назначить на день</Button>
            <Button variant="danger" onClick={() => setConfirm(true)}>Удалить</Button>
          </div>
        ) : null}
      </Sheet>

      <Sheet open={assignOpen} title="Назначить на день" onClose={() => setAssignOpen(false)}>
        <TextInput label="Дата" type="date" value={date} onChange={setDate} />
        <p className="mt-2 text-sm text-muted">{formatLong(date)}</p>
        <Button className="mt-4" full onClick={() => { if (!menu) return; void assignOutfit(menu.id, date).then(() => { setAssignOpen(false); setMenu(null) }) }}>
          Назначить
        </Button>
      </Sheet>

      <ConfirmDialog
        open={confirm}
        title="Удалить образ?"
        body="Записи календаря с этим образом тоже будут убраны. Вещи в гардеробе останутся."
        confirmLabel="Удалить"
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          if (!menu) return
          setConfirm(false)
          void deleteOutfit(menu.id)
          setMenu(null)
        }}
      />
    </Screen>
  )
}
