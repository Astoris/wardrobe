import { useEffect, type ReactNode } from 'react'
import { cx } from '@/lib/cx'
import { ChevronLeftIcon, CloseIcon } from '@/components/Icons'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

export function Button({
  children,
  onClick,
  type = 'button',
  variant = 'primary',
  disabled,
  className,
  full,
}: {
  children: ReactNode
  onClick?: () => void
  type?: 'button' | 'submit'
  variant?: ButtonVariant
  disabled?: boolean
  className?: string
  full?: boolean
}) {
  const styles: Record<ButtonVariant, string> = {
    primary: 'bg-accent text-paper',
    secondary: 'bg-card text-ink ring-1 ring-line',
    ghost: 'bg-transparent text-ink',
    danger: 'bg-danger text-white',
  }
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cx(
        'inline-flex h-12 items-center justify-center rounded-full px-5 text-[15px] font-semibold transition active:scale-[0.98] disabled:opacity-45',
        full && 'w-full',
        styles[variant],
        className,
      )}
    >
      {children}
    </button>
  )
}

export function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-paper active:scale-95">
      {children}
    </button>
  )
}

export function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" aria-label="Назад" onClick={onClick} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-card text-ink ring-1 ring-line">
      <ChevronLeftIcon className="h-5 w-5" />
    </button>
  )
}

export function Screen({
  title,
  subtitle,
  large,
  onBack,
  action,
  children,
  footer,
  screen,
}: {
  title: string
  subtitle?: string
  large?: boolean
  onBack?: () => void
  action?: ReactNode
  children: ReactNode
  footer?: ReactNode
  screen: string
}) {
  return (
    <section data-screen={screen} className="flex h-full min-h-0 flex-col">
      <header className="px-4 pb-2 pt-[calc(0.7rem+env(safe-area-inset-top))]">
        <div className="flex items-center gap-3">
          {onBack ? <BackButton onClick={onBack} /> : null}
          <div className="min-w-0 flex-1">
            <h1 className={cx('font-serif font-medium tracking-tight text-ink', large ? 'text-[2.45rem] leading-none' : 'line-clamp-2 text-[1.7rem] leading-tight')}>{title}</h1>
            {subtitle ? <p className="mt-1 text-sm text-muted">{subtitle}</p> : null}
          </div>
          {action}
        </div>
      </header>
      <div className="scroll-area min-h-0 flex-1 overflow-y-auto px-4 pb-6">{children}</div>
      {footer ? <div className="px-4 pb-[calc(0.8rem+env(safe-area-inset-bottom))]">{footer}</div> : null}
    </section>
  )
}

export function TextInput({
  value,
  onChange,
  placeholder,
  type = 'text',
  label,
  autoComplete,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
  label: string
  autoComplete?: string
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-muted">{label}</span>
      <input
        value={value}
        type={type}
        placeholder={placeholder}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
        className="h-12 w-full rounded-2xl bg-card px-4 text-ink ring-1 ring-line outline-none placeholder:text-muted/70 focus:ring-2 focus:ring-ink/20"
      />
    </label>
  )
}

export function TextArea({
  value,
  onChange,
  placeholder,
  label,
  rows = 3,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  label: string
  rows?: number
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-muted">{label}</span>
      <textarea
        value={value}
        rows={rows}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full resize-none rounded-2xl bg-card px-4 py-3 text-ink ring-1 ring-line outline-none placeholder:text-muted/70 focus:ring-2 focus:ring-ink/20"
      />
    </label>
  )
}

export function Chip({ pressed, children, onClick }: { pressed: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cx('h-9 shrink-0 rounded-full px-3.5 text-sm transition active:scale-[0.98]', pressed ? 'bg-accent text-paper' : 'bg-card text-ink ring-1 ring-line')}
    >
      {children}
    </button>
  )
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">{children}</div>
}

export function Switch({ checked, label, hint, onChange }: { checked: boolean; label: string; hint?: string; onChange: (value: boolean) => void }) {
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium">{label}</div>
        {hint ? <p className="mt-0.5 text-xs leading-relaxed text-muted">{hint}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cx('relative h-7 w-12 shrink-0 rounded-full transition', checked ? 'bg-accent' : 'bg-line')}
      >
        <span className={cx('absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition', checked ? 'left-5' : 'left-0.5')} />
      </button>
    </div>
  )
}

export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center">
      <button type="button" className="absolute inset-0 bg-ink/35" aria-label="Закрыть" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative z-10 max-h-[86dvh] w-full max-w-3xl overflow-y-auto rounded-t-[28px] bg-paper px-4 pb-[calc(1.2rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-serif text-[1.8rem] font-medium leading-none">{title}</h2>
          <button type="button" aria-label="Закрыть" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-card ring-1 ring-line">
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  body: string
  confirmLabel: string
  onConfirm: () => void
  onClose: () => void
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center px-6">
      <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Закрыть" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative w-full max-w-sm rounded-[28px] bg-card p-5 ring-1 ring-line">
        <h2 className="font-serif text-[1.8rem] font-medium leading-none">{title}</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">{body}</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onClose}>
            Отмена
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="mx-auto mt-10 max-w-sm text-center">
      <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-studio text-ink">
        <span className="font-serif text-4xl italic">Г</span>
      </div>
      <h2 className="mt-4 font-serif text-3xl font-medium">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

export function RatioFrame({ ratio = '133.333%', className, children }: { ratio?: string; className?: string; children: ReactNode }) {
  return (
    <div className={cx('relative w-full overflow-hidden', className)}>
      <div aria-hidden="true" style={{ paddingBottom: ratio }} />
      {children}
    </div>
  )
}

export function ColorDot({ swatch, className }: { swatch: string; className?: string }) {
  return <span className={cx('inline-block rounded-full ring-1 ring-ink/15', className)} style={{ background: swatch }} />
}
