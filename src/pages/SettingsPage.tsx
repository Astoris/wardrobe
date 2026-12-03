import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button, Screen, Switch, TextInput } from '@/components/ui'
import { canSync, normalizeCredentials } from '@/lib/credentials'
import { formatSyncTime } from '@/lib/dates'
import { useWardrobe } from '@/store/WardrobeContext'

export function SettingsPage() {
  const { settings, syncing, updateSettings, syncNow, exportBackup, importBackup } = useWardrobe()
  const [owner, setOwner] = useState(settings.owner)
  const [repo, setRepo] = useState(settings.repo)
  const [branch, setBranch] = useState(settings.branch || 'main')
  const [token, setToken] = useState(settings.token)
  const [showToken, setShowToken] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const ready = canSync({ owner, repo, branch, token })

  async function save(event: FormEvent) {
    event.preventDefault()
    const next = normalizeCredentials({ owner, repo, branch, token })
    setOwner(next.owner)
    setRepo(next.repo)
    setBranch(next.branch)
    setToken(next.token)
    await updateSettings({ owner: next.owner, repo: next.repo, branch: next.branch, token: next.token }, { sync: true })
  }

  return (
    <Screen screen="settings" large title="Настройки" subtitle="Телефон и ваш приватный GitHub">
      <p className="text-sm leading-relaxed text-muted">Фото и записи живут на этом устройстве. Облако нужно только чтобы ничего не потерять при смене iPhone.</p>

      <section className="mt-5 rounded-[28px] bg-card p-4 ring-1 ring-line">
        <h2 className="font-serif text-[1.7rem] font-medium leading-none">Синхронизация</h2>
        <p className="mt-2 text-sm text-muted">
          {settings.lastSyncAt ? `Синхронизировано ${formatSyncTime(settings.lastSyncAt)}` : 'Ещё не синхронизировали'}
        </p>
        {!canSync(settings) ? <p className="mt-2 text-sm">Пока облако не подключено — данные только на этом устройстве.</p> : null}
        {settings.lastSyncError ? <p className="mt-2 text-sm text-danger">{settings.lastSyncError}</p> : null}
        {settings.lastSyncWarning ? <p className="mt-2 text-sm text-muted">{settings.lastSyncWarning}</p> : null}
        <Button className="mt-4" full disabled={syncing || !canSync(settings)} onClick={() => void syncNow()}>
          {syncing ? 'Синхронизируем…' : 'Синхронизировать сейчас'}
        </Button>
      </section>

      <form className="mt-4 space-y-3" onSubmit={(event) => void save(event)}>
        <TextInput label="Владелец" value={owner} onChange={setOwner} placeholder="username" autoComplete="off" />
        <TextInput label="Приватный репозиторий" value={repo} onChange={setRepo} placeholder="my-wardrobe" autoComplete="off" />
        <TextInput label="Ветка" value={branch} onChange={setBranch} placeholder="main" autoComplete="off" />
        <label className="block">
          <span className="mb-1.5 block text-sm text-muted">Токен доступа</span>
          <div className="flex gap-2">
            <input value={token} type={showToken ? 'text' : 'password'} autoComplete="off" onChange={(event) => setToken(event.target.value)} placeholder="github_pat_…" className="h-12 min-w-0 flex-1 rounded-2xl bg-card px-4 ring-1 ring-line outline-none" />
            <button type="button" onClick={() => setShowToken((value) => !value)} className="h-12 shrink-0 rounded-full bg-card px-4 text-sm ring-1 ring-line">
              {showToken ? 'Скрыть' : 'Показать'}
            </button>
          </div>
        </label>
        <Button type="submit" full disabled={!ready || syncing}>
          Сохранить и синхронизировать
        </Button>
      </form>

      <section className="mt-4 space-y-4 rounded-[28px] bg-card p-4 ring-1 ring-line">
        <Switch checked={settings.autoSync} onChange={(value) => void updateSettings({ autoSync: value })} label="Синхронизировать автоматически" hint="Через пару секунд после сохранения вещи, образа или дня." />
        <Switch checked={settings.removeBackgroundByDefault} onChange={(value) => void updateSettings({ removeBackgroundByDefault: value })} label="Убирать фон по умолчанию" hint="Для каждой новой фотографии. Перед сохранением можно оставить исходник." />
      </section>

      <section className="mt-4 rounded-[28px] bg-card p-4 ring-1 ring-line">
        <h2 className="font-serif text-[1.7rem] font-medium leading-none">Как подключить свой GitHub</h2>
        <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm leading-relaxed">
          <li>Создайте на GitHub новый <strong>приватный</strong> репозиторий. Это не сайт приложения, а личный сейф для фото и записей. Имя может быть любым, например my-wardrobe. Ветку оставьте main.</li>
          <li>Откройте GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens и нажмите Generate new token.</li>
          <li>В доступе к репозиториям выберите Only select repositories и укажите только этот репозиторий.</li>
          <li>В правах репозитория найдите Contents и поставьте Read and write — чтение и запись. Другие права не нужны.</li>
          <li>Создайте токен и сразу скопируйте его: GitHub показывает строку только один раз.</li>
          <li>Впишите владельца, репозиторий, ветку и токен выше и нажмите «Сохранить и синхронизировать». В репозитории появятся файл data/state.json и папка images.</li>
          <li>На новом iPhone откройте Гардероб и введите те же данные. Если старый токен уже не действует, выпустите новый для того же репозитория. После синхронизации шкаф, образы и фото скачаются.</li>
        </ol>
        <p className="mt-3 text-sm leading-relaxed text-muted">Токен хранится только на устройстве и не записывается в репозиторий. Оставьте на iPhone автоматические дату и время: синхронизация сравнивает, какая версия записи новее, и не затирает её.</p>
      </section>

      <section className="mt-4 rounded-[28px] bg-card p-4 ring-1 ring-line">
        <h2 className="font-serif text-[1.7rem] font-medium leading-none">Резервная копия</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">Файл содержит вещи, образы, календарь и фото. Импорт объединяет его с тем, что уже есть, и не затирает более новые записи.</p>
        <div className="mt-4 grid gap-2">
          <Button variant="secondary" onClick={() => void exportBackup()}>Экспорт резервной копии</Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>Импорт</Button>
        </div>
        <input ref={fileRef} className="hidden" type="file" accept="application/json,.json" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importBackup(file); event.target.value = '' }} />
      </section>

      <section className="mt-4 mb-2 rounded-[28px] bg-studio p-4">
        <h2 className="font-serif text-[1.7rem] font-medium leading-none">На экран «Домой»</h2>
        <p className="mt-2 text-sm leading-relaxed">В Safari нажмите «Поделиться», затем «На экран Домой». Гардероб откроется как приложение и будет работать без сети.</p>
      </section>
      <ScreenInfo />
    </Screen>
  )
}

function ScreenInfo() {
  const [info, setInfo] = useState('')
  useEffect(() => {
    const probe = document.createElement('div')
    probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)'
    document.body.appendChild(probe)
    const cs = getComputedStyle(probe)
    const nav = window.navigator as Navigator & { standalone?: boolean }
    const navRect = document.querySelector('nav[aria-label="Разделы"]')?.getBoundingClientRect()
    setInfo(
      `v2 · экран ${window.screen.width}×${window.screen.height} · окно ${window.innerWidth}×${window.innerHeight} · ` +
        `отступы ${parseFloat(cs.paddingTop)}/${parseFloat(cs.paddingBottom)} · ` +
        `app ${getComputedStyle(document.documentElement).getPropertyValue('--app-height') || '—'} · ` +
        `панель ${navRect ? Math.round(navRect.top) + '–' + Math.round(navRect.bottom) : '?'} · ${nav.standalone ? 'домой' : 'safari'}`,
    )
    probe.remove()
  }, [])
  return <p className="mt-3 mb-2 text-center text-[10px] text-muted/70">{info}</p>
}
