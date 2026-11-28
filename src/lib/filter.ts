import type { CategoryId, ClothingItem, ColorId, Outfit, SeasonId, WeatherId } from '@/types'
import { CATEGORIES, COLORS, isActive, labelOf } from '@/types'

export interface ItemFilters {
  query: string
  categories: CategoryId[]
  seasons: SeasonId[]
  weather: WeatherId[]
  colors: ColorId[]
}

export interface OutfitFilters {
  query: string
  seasons: SeasonId[]
  weather: WeatherId[]
}

export function filterItems(items: readonly ClothingItem[], filters: ItemFilters): ClothingItem[] {
  const query = filters.query.trim().toLocaleLowerCase('ru')
  return items
    .filter((item) => isActive(item))
    .filter((item) => (filters.categories.length ? filters.categories.includes(item.category) : true))
    .filter((item) => (filters.seasons.length ? item.seasons.some((season) => filters.seasons.includes(season)) : true))
    .filter((item) => (filters.weather.length ? item.weather.some((weather) => filters.weather.includes(weather)) : true))
    .filter((item) => (filters.colors.length ? item.color !== '' && filters.colors.includes(item.color) : true))
    .filter((item) => {
      if (!query) return true
      const haystack = [item.name, item.brand, item.note, item.size, labelOf(CATEGORIES, item.category), labelOf(COLORS, item.color)]
        .join(' ')
        .toLocaleLowerCase('ru')
      return haystack.includes(query)
    })
    .sort((a, b) => b.createdAt - a.createdAt)
}

export function filterOutfits(outfits: readonly Outfit[], filters: OutfitFilters): Outfit[] {
  const query = filters.query.trim().toLocaleLowerCase('ru')
  return outfits
    .filter((outfit) => isActive(outfit))
    .filter((outfit) => (filters.seasons.length ? outfit.seasons.some((season) => filters.seasons.includes(season)) : true))
    .filter((outfit) => (filters.weather.length ? outfit.weather.some((weather) => filters.weather.includes(weather)) : true))
    .filter((outfit) => {
      if (!query) return true
      return `${outfit.name} ${outfit.occasion}`.toLocaleLowerCase('ru').includes(query)
    })
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

export function activeFilterCount(filters: ItemFilters): number {
  return filters.categories.length + filters.seasons.length + filters.weather.length + filters.colors.length
}
