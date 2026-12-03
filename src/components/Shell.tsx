import { useEffect, useState } from 'react'
import { CalendarIcon, GearIcon, HangerIcon, LayersIcon } from '@/components/Icons'
import { BuilderPage } from '@/pages/BuilderPage'
import { CalendarPage } from '@/pages/CalendarPage'
import { ItemFormPage } from '@/pages/ItemFormPage'
import { ItemPage } from '@/pages/ItemPage'
import { OutfitsPage } from '@/pages/OutfitsPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { WardrobePage } from '@/pages/WardrobePage'
import { parseHash, paths, tabOf, type Route } from '@/lib/routes'
import { cx } from '@/lib/cx'
import { useWardrobe } from '@/store/WardrobeContext'

export function Shell() {
  const wardrobe = useWardrobe()
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))

  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  function push(hash: string) {
    const next = hash.startsWith('#') ? hash : `#${hash}`
    if (window.location.hash === next) {
      window.dispatchEvent(new HashChangeEvent('hashchange'))
      return
    }
    window.location.hash = next
  }

  if (!wardrobe.ready) {
    return (
      <div className="grid min-h-dvh place-items-center bg-paper px-6 text-center">
        <div>
          <p className="font-serif text-5xl font-medium italic">Гардероб</p>
          <p className="mt-3 text-sm text-muted">Открываем шкаф…</p>
        </div>
      </div>
    )
  }

  if (wardrobe.bootError) {
    return (
      <div className="grid min-h-dvh place-items-center bg-paper px-6 text-center">
        <div>
          <h1 className="font-serif text-4xl font-medium">Не открывается шкаф</h1>
          <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-muted">{wardrobe.bootError}</p>
        </div>
      </div>
    )
  }

  const showTabs = route.screen === 'wardrobe' || route.screen === 'outfits' || route.screen === 'calendar' || route.screen === 'settings'
  const page = renderPage(route, push)

  return (
    <div className="fixed inset-x-0 top-0 bg-paper text-ink" style={{ height: 'var(--app-height, 100%)' }}>
      <Toast message={wardrobe.toast} />
      {!wardrobe.online ? (
        <div className="pointer-events-none fixed inset-x-0 top-[calc(0.4rem+env(safe-area-inset-top))] z-30 flex justify-center px-4">
          <p className="rounded-full bg-accent px-3 py-1 text-xs text-paper">Нет сети — всё сохранено на устройстве</p>
        </div>
      ) : null}
      {route.screen === 'builder' ? (
        <BuilderPage key={`${route.outfitId ?? 'new'}-${route.date ?? ''}`} route={route} push={push} />
      ) : (
        <div className="mx-auto flex h-full w-full max-w-6xl flex-col">
          <div className="min-h-0 flex-1">{page}</div>
          {showTabs ? <TabBar route={route} push={push} alert={Boolean(wardrobe.settings.lastSyncError)} /> : null}
        </div>
      )}
    </div>
  )
}

function renderPage(route: Route, push: (hash: string) => void) {
  if (route.screen === 'item-new') return <ItemFormPage mode="new" push={push} />
  if (route.screen === 'item-edit') return <ItemFormPage mode="edit" id={route.id} push={push} />
  if (route.screen === 'item') return <ItemPage id={route.id} push={push} />
  if (route.screen === 'outfits') return <OutfitsPage push={push} />
  if (route.screen === 'calendar') return <CalendarPage initialDate={route.date} push={push} />
  if (route.screen === 'settings') return <SettingsPage />
  return <WardrobePage push={push} />
}

function TabBar({ route, push, alert }: { route: Route; push: (hash: string) => void; alert: boolean }) {
  const current = tabOf(route)
  const tabs = [
    { id: 'wardrobe' as const, href: paths.wardrobe, label: 'Гардероб', icon: HangerIcon },
    { id: 'outfits' as const, href: paths.outfits, label: 'Образы', icon: LayersIcon },
    { id: 'calendar' as const, href: paths.calendar(), label: 'Календарь', icon: CalendarIcon },
    { id: 'settings' as const, href: paths.settings, label: 'Настройки', icon: GearIcon },
  ]
  return (
    <nav className="border-t border-line/80 bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md" aria-label="Разделы">
      <div className="mx-auto grid w-full max-w-lg grid-cols-4">
        {tabs.map((tab) => {
          const active = current === tab.id
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => push(tab.href)}
              className={cx('relative flex flex-col items-center gap-0.5 py-2 text-[11px]', active ? 'text-ink' : 'text-muted')}
            >
              <span className={cx('grid h-8 w-12 place-items-center rounded-full', active && 'bg-studio')}>
                <Icon className="h-[22px] w-[22px]" />
              </span>
              {tab.label}
              {tab.id === 'settings' && alert ? <span className="absolute right-[28%] top-2 h-1.5 w-1.5 rounded-full bg-danger" /> : null}
            </button>
          )
        })}
      </div>
    </nav>
  )
}

function Toast({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-4">
      <p className="max-w-sm rounded-full bg-accent px-4 py-2 text-center text-sm text-paper shadow-lg">{message}</p>
    </div>
  )
}
