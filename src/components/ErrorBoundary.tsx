import { Component, type ReactNode } from 'react'
import { Button } from '@/components/ui'

interface Props {
  children: ReactNode
}

interface State {
  failed: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="grid min-h-dvh place-items-center bg-paper px-6 text-center text-ink">
        <div>
          <h1 className="font-serif text-4xl font-medium">Что-то пошло не так</h1>
          <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-muted">Обновите страницу. Записи гардероба остаются на устройстве.</p>
          <Button className="mt-6" onClick={() => window.location.reload()}>
            Обновить
          </Button>
        </div>
      </div>
    )
  }
}
