import { useMemo, useState } from 'react'
import { useImageUrl } from '@/components/useImageUrl'
import { Button, Screen, Sheet } from '@/components/ui'
import { formatLong, monthGrid, monthTitle, shiftMonth, todayIso, WEEKDAYS } from '@/lib/dates'
import { paths } from '@/lib/routes'
import { cx } from '@/lib/cx'
import { isActive, type Outfit } from '@/types'
import { useWardrobe } from '@/store/WardrobeContext'

export function CalendarPage({ initialDate, push }: { initialDate?: string; push: (hash: string) => void }) {
  const today = todayIso()
  const start = initialDate ? new Date(initialDate) : new Date()
  const [cursor, setCursor] = useState({ year: start.getFullYear(), month: start.getMonth() })
  const [selected, setSelected] = useState<string | null>(initialDate ?? null)
  const [picking, setPicking] = useState(false)
  const [note, setNote] = useState('')
  const { entries, outfits, notes, assignOutfit, removeEntry, saveDayNote } = useWardrobe()
  const cells = useMemo(() => monthGrid(cursor.year, cursor.month), [cursor])
  const dayEntries = entries.filter((entry) => isActive(entry) && entry.date === selected)

  function openDay(date: string) {
    setSelected(date)
    setPicking(false)
    const stored = notes.find((item) => item.date === date && isActive(item))
    setNote(stored?.note ?? '')
  }

  return (
    <Screen
      screen="calendar"
      large
      title={monthTitle(cursor.year, cursor.month)}
      action={
        <div className="flex gap-2">
          <button type="button" aria-label="Предыдущий месяц" onClick={() => setCursor((current) => shiftMonth(current.year, current.month, -1))} className="grid h-10 w-10 place-items-center rounded-full bg-card ring-1 ring-line">‹</button>
          <button type="button" aria-label="Следующий месяц" onClick={() => setCursor((current) => shiftMonth(current.year, current.month, 1))} className="grid h-10 w-10 place-items-center rounded-full bg-card ring-1 ring-line">›</button>
        </div>
      }
    >
      <div className="mb-2 flex justify-end">
        <button type="button" className="text-sm text-muted" onClick={() => { const now = new Date(); setCursor({ year: now.getFullYear(), month: now.getMonth() }); openDay(today) }}>
          Сегодня
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted">
        {WEEKDAYS.map((day) => <div key={day} className="py-1">{day}</div>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((iso, index) => (
          <DayCell key={iso ?? `empty-${index}`} iso={iso} today={today} selected={selected} entries={entries} outfits={outfits} onOpen={openDay} />
        ))}
      </div>

      <Sheet
        open={Boolean(selected)}
        title={selected ? formatLong(selected) : 'День'}
        onClose={() => { setSelected(null); setPicking(false) }}
      >
        {selected ? (
          picking ? (
            <div className="space-y-2">
              <button type="button" className="text-sm text-muted" onClick={() => setPicking(false)}>К этому дню</button>
              {outfits.filter(isActive).length === 0 ? <p className="text-sm text-muted">Сначала соберите образ.</p> : outfits.filter(isActive).map((outfit) => (
                <button key={outfit.id} type="button" onClick={() => { void assignOutfit(outfit.id, selected).then((added) => { if (added) setPicking(false) }) }} className="flex w-full items-center justify-between rounded-2xl bg-card px-4 py-3 text-left ring-1 ring-line">
                  <span>{outfit.name}</span>
                  <span className="text-sm text-muted">Выбрать</span>
                </button>
              ))}
            </div>
          ) : (
            <div>
              <label className="block">
                <span className="mb-1.5 block text-sm text-muted">Заметка на день</span>
                <textarea value={note} rows={3} onChange={(event) => setNote(event.target.value)} placeholder="Погода, встреча, настроение" className="w-full resize-none rounded-2xl bg-card px-4 py-3 ring-1 ring-line outline-none" />
              </label>
              <Button className="mt-3" variant="secondary" full onClick={() => void saveDayNote(selected, note)}>
                Сохранить заметку
              </Button>
              <div className="mt-5 space-y-2">
                {dayEntries.length === 0 ? <p className="text-sm text-muted">{selected > today ? 'На этот день ничего не запланировано.' : 'На этот день ничего не надето.'}</p> : dayEntries.map((entry) => {
                  const outfit = outfits.find((item) => item.id === entry.outfitId)
                  return (
                    <div key={entry.id} className="flex items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3 ring-1 ring-line">
                      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => outfit && isActive(outfit) && push(paths.editOutfit(outfit.id, selected))}>
                        <span className="block truncate font-medium">{outfit && isActive(outfit) ? outfit.name : 'Образ удалён'}</span>
                      </button>
                      <button type="button" className="text-sm text-danger" onClick={() => void removeEntry(entry.id)}>Убрать</button>
                    </div>
                  )
                })}
              </div>
              <div className="mt-4 grid gap-2">
                <Button onClick={() => setPicking(true)}>Назначить образ</Button>
                <Button variant="secondary" onClick={() => push(paths.newOutfit(selected))}>Собрать на этот день</Button>
              </div>
            </div>
          )
        ) : null}
      </Sheet>
    </Screen>
  )
}

function DayCell({
  iso,
  today,
  selected,
  entries,
  outfits,
  onOpen,
}: {
  iso: string | null
  today: string
  selected: string | null
  entries: ReturnType<typeof useWardrobe>['entries']
  outfits: Outfit[]
  onOpen: (date: string) => void
}) {
  const dayEntries = iso ? entries.filter((entry) => isActive(entry) && entry.date === iso) : []
  const outfit = outfits.find((item) => item.id === dayEntries[0]?.outfitId && isActive(item))
  const url = useImageUrl(outfit?.previewImageId)
  if (!iso) return <div />
  const day = Number(iso.slice(-2))
  const isToday = iso === today
  const isSelected = iso === selected
  return (
    <button
      type="button"
      onClick={() => onOpen(iso)}
      aria-label={`${day}${isToday ? ', сегодня' : ''}${dayEntries.length ? `, образов: ${dayEntries.length}` : ''}`}
      className={cx('flex aspect-square flex-col items-center justify-between rounded-2xl p-1 text-xs', isSelected && 'ring-2 ring-accent', isToday && !isSelected && 'bg-card')}
    >
      <span>{day}</span>
      {url ? <img src={url} alt="" className="h-6 w-6 rounded-md object-cover" /> : dayEntries.length ? <span className="mb-1 h-1.5 w-1.5 rounded-full bg-accent" /> : <span className="h-6" />}
    </button>
  )
}
