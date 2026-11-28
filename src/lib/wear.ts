import type { CalendarEntry, Outfit } from '@/types'
import { isActive } from '@/types'

export interface ItemInsights {
  outfits: Outfit[]
  worn: number
  planned: number
  dates: string[]
}

export function itemInsights(itemId: string, outfits: readonly Outfit[], entries: readonly CalendarEntry[], today: string): ItemInsights {
  const used = outfits.filter((outfit) => isActive(outfit) && outfit.layers.some((layer) => layer.itemId === itemId))
  const outfitIds = new Set(used.map((outfit) => outfit.id))
  const related = entries.filter((entry) => isActive(entry) && outfitIds.has(entry.outfitId))
  const dates = [...new Set(related.map((entry) => entry.date))].sort((a, b) => (a < b ? 1 : -1))
  return {
    outfits: used,
    worn: related.filter((entry) => entry.date <= today).length,
    planned: related.filter((entry) => entry.date > today).length,
    dates,
  }
}
