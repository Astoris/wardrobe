export type Route =
  | { screen: 'wardrobe' }
  | { screen: 'item-new' }
  | { screen: 'item'; id: string }
  | { screen: 'item-edit'; id: string }
  | { screen: 'outfits' }
  | { screen: 'builder'; outfitId?: string; date?: string }
  | { screen: 'calendar'; date?: string }
  | { screen: 'settings' }

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '')
  const pathAndQuery = raw.startsWith('/') ? raw.slice(1) : raw
  const [pathPart, queryPart = ''] = pathAndQuery.split('?')
  const parts = pathPart.split('/').filter(Boolean)
  const query = new URLSearchParams(queryPart)
  const head = parts[0] ?? ''

  if (head === 'settings') return { screen: 'settings' }
  if (head === 'outfits') return { screen: 'outfits' }
  if (head === 'calendar') return { screen: 'calendar', date: query.get('date') ?? undefined }
  if (head === 'builder') {
    return {
      screen: 'builder',
      outfitId: parts[1] ? safeDecode(parts[1]) : undefined,
      date: query.get('date') ?? undefined,
    }
  }
  if (head === 'item' && parts[1] === 'new') return { screen: 'item-new' }
  if (head === 'item' && parts[1] && parts[2] === 'edit') {
    return { screen: 'item-edit', id: safeDecode(parts[1]) }
  }
  if (head === 'item' && parts[1]) return { screen: 'item', id: safeDecode(parts[1]) }
  return { screen: 'wardrobe' }
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export const paths = {
  wardrobe: '#/',
  outfits: '#/outfits',
  calendar: (date?: string) => (date ? `#/calendar?date=${encodeURIComponent(date)}` : '#/calendar'),
  settings: '#/settings',
  newItem: '#/item/new',
  item: (id: string) => `#/item/${encodeURIComponent(id)}`,
  editItem: (id: string) => `#/item/${encodeURIComponent(id)}/edit`,
  newOutfit: (date?: string) => (date ? `#/builder?date=${encodeURIComponent(date)}` : '#/builder'),
  editOutfit: (id: string, date?: string) =>
    `#/builder/${encodeURIComponent(id)}${date ? `?date=${encodeURIComponent(date)}` : ''}`,
}

export function tabOf(route: Route): 'wardrobe' | 'outfits' | 'calendar' | 'settings' {
  if (route.screen === 'outfits' || route.screen === 'builder') return 'outfits'
  if (route.screen === 'calendar') return 'calendar'
  if (route.screen === 'settings') return 'settings'
  return 'wardrobe'
}
