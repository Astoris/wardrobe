import { useMemo, useState } from 'react'
import { ItemCard } from '@/components/ItemCard'
import { PlusIcon, SlidersIcon } from '@/components/Icons'
import { Button, Chip, ChipRow, EmptyState, IconButton, Screen, Sheet } from '@/components/ui'
import { activeFilterCount, filterItems, type ItemFilters } from '@/lib/filter'
import { plural, toggleIn } from '@/lib/text'
import { paths } from '@/lib/routes'
import { CATEGORIES, COLORS, SEASONS, WEATHER, type ColorId, type SeasonId, type WeatherId } from '@/types'
import { useWardrobe } from '@/store/WardrobeContext'
import { ColorDot } from '@/components/ui'

const emptyFilters: ItemFilters = { query: '', categories: [], seasons: [], weather: [], colors: [] }

export function WardrobePage({ push }: { push: (hash: string) => void }) {
  const { items } = useWardrobe()
  const [filters, setFilters] = useState<ItemFilters>(emptyFilters)
  const [open, setOpen] = useState(false)
  const visible = useMemo(() => filterItems(items, filters), [items, filters])
  const total = items.filter((item) => !item.deletedAt).length
  const extra = activeFilterCount(filters)

  return (
    <Screen
      screen="wardrobe"
      large
      title="Гардероб"
      subtitle={`${total} ${plural(total, 'вещь', 'вещи', 'вещей')}`}
      action={
        <IconButton label="Добавить вещь" onClick={() => push(paths.newItem)}>
          <PlusIcon className="h-5 w-5" />
        </IconButton>
      }
    >
      <div className="sticky top-0 z-10 -mx-4 bg-paper/95 px-4 pb-3 backdrop-blur">
        <div className="flex gap-2">
          <input
            type="search"
            value={filters.query}
            onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))}
            placeholder="Поиск по названию и бренду"
            aria-label="Поиск по названию и бренду"
            className="h-11 min-w-0 flex-1 rounded-full bg-card px-4 ring-1 ring-line outline-none placeholder:text-muted/70"
          />
          <button type="button" onClick={() => setOpen(true)} className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card ring-1 ring-line" aria-label="Фильтры">
            <SlidersIcon className="h-5 w-5" />
            {extra ? <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] text-paper">{extra}</span> : null}
          </button>
        </div>
        <div className="mt-3">
          <ChipRow>
            {CATEGORIES.map((category) => (
              <Chip key={category.id} pressed={filters.categories.includes(category.id)} onClick={() => setFilters((current) => ({ ...current, categories: toggleIn(current.categories, category.id) }))}>
                {category.label}
              </Chip>
            ))}
          </ChipRow>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title={total === 0 ? 'Шкаф пока пуст' : 'Ничего не нашлось'}
          text={total === 0 ? 'Сфотографируйте вещь — фон можно убрать прямо на телефоне.' : 'Снимите часть фильтров или попробуйте другой запрос.'}
          action={
            total === 0 ? (
              <Button onClick={() => push(paths.newItem)}>Добавить первую вещь</Button>
            ) : (
              <Button variant="secondary" onClick={() => setFilters(emptyFilters)}>
                Сбросить фильтры
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((item) => (
            <ItemCard key={item.id} item={item} onClick={() => push(paths.item(item.id))} />
          ))}
        </div>
      )}

      <Sheet open={open} title="Фильтры" onClose={() => setOpen(false)}>
        <FilterGroup title="Сезон" options={SEASONS} selected={filters.seasons} onToggle={(id) => setFilters((current) => ({ ...current, seasons: toggleIn(current.seasons, id as SeasonId) }))} />
        <FilterGroup title="Погода" options={WEATHER} selected={filters.weather} onToggle={(id) => setFilters((current) => ({ ...current, weather: toggleIn(current.weather, id as WeatherId) }))} />
        <p className="mt-5 mb-2 text-sm text-muted">Цвет</p>
        <div className="flex flex-wrap gap-2">
          {COLORS.map((color) => {
            const pressed = filters.colors.includes(color.id)
            return (
              <button key={color.id} type="button" aria-pressed={pressed} onClick={() => setFilters((current) => ({ ...current, colors: toggleIn(current.colors, color.id as ColorId) }))} className={`inline-flex h-9 items-center gap-2 rounded-full px-3 text-sm ${pressed ? 'bg-accent text-paper' : 'bg-card ring-1 ring-line'}`}>
                <ColorDot swatch={color.swatch} className="h-3.5 w-3.5" />
                {color.label}
              </button>
            )
          })}
        </div>
        <Button className="mt-6" variant="secondary" full onClick={() => setFilters((current) => ({ ...current, categories: [], seasons: [], weather: [], colors: [] }))}>
          Сбросить
        </Button>
      </Sheet>
    </Screen>
  )
}

function FilterGroup({
  title,
  options,
  selected,
  onToggle,
}: {
  title: string
  options: readonly { id: string; label: string }[]
  selected: readonly string[]
  onToggle: (id: string) => void
}) {
  return (
    <div className="mt-4">
      <p className="mb-2 text-sm text-muted">{title}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <Chip key={option.id} pressed={selected.includes(option.id)} onClick={() => onToggle(option.id)}>
            {option.label}
          </Chip>
        ))}
      </div>
    </div>
  )
}
