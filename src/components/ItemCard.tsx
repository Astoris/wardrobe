import { useImageUrl } from '@/components/useImageUrl'
import { ColorDot, RatioFrame } from '@/components/ui'
import { CATEGORIES, COLORS, labelOf, type ClothingItem } from '@/types'

export function ItemCard({ item, onClick }: { item: ClothingItem; onClick: () => void }) {
  const url = useImageUrl(item.imageId)
  const color = COLORS.find((entry) => entry.id === item.color)
  const title = item.name || labelOf(CATEGORIES, item.category) || 'Вещь'
  return (
    <button type="button" onClick={onClick} className="text-left active:scale-[0.99]">
      <RatioFrame className="rounded-[22px] bg-studio shadow-[0_16px_30px_-24px_rgba(40,30,20,0.7)]">
        {url ? <img src={url} alt={title} className="absolute inset-0 h-full w-full object-contain p-2" draggable={false} /> : <div className="absolute inset-0 animate-pulse bg-studio" />}
        {color ? <ColorDot swatch={color.swatch} className="absolute bottom-2.5 left-2.5 h-3.5 w-3.5" /> : null}
      </RatioFrame>
      <div className="px-0.5 pt-2">
        <div className="truncate text-sm font-semibold">{title}</div>
        <div className="truncate text-xs text-muted">{labelOf(CATEGORIES, item.category) || 'Вещь'}</div>
      </div>
    </button>
  )
}

export function OutfitCard({ name, subtitle, imageId, onClick }: { name: string; subtitle: string; imageId: string; onClick: () => void }) {
  const url = useImageUrl(imageId)
  return (
    <button type="button" onClick={onClick} className="text-left active:scale-[0.99]">
      <RatioFrame ratio="100%" className="rounded-[22px] bg-studio shadow-[0_16px_30px_-24px_rgba(40,30,20,0.7)]">
        {url ? <img src={url} alt={name} className="absolute inset-0 h-full w-full object-cover" draggable={false} /> : <div className="absolute inset-0 animate-pulse" />}
      </RatioFrame>
      <div className="px-0.5 pt-2">
        <div className="truncate text-sm font-semibold">{name}</div>
        {subtitle ? <div className="truncate text-xs text-muted">{subtitle}</div> : null}
      </div>
    </button>
  )
}
