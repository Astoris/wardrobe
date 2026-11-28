import { WardrobeProvider } from '@/store/WardrobeContext'
import { Shell } from '@/components/Shell'

export function App() {
  return (
    <WardrobeProvider>
      <Shell />
    </WardrobeProvider>
  )
}
