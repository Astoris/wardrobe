import { useEffect, useState } from 'react'
import { getBlob } from '@/lib/db'
import { useWardrobe } from '@/store/WardrobeContext'

export function useImageUrl(id?: string | null): string | null {
  const { blobTicks } = useWardrobe()
  const tick = id ? (blobTicks[id] ?? 0) : 0
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!id) {
      setUrl(null)
      return
    }
    let cancelled = false
    let created: string | null = null
    void getBlob(id).then((blob) => {
      if (!blob) return
      const next = URL.createObjectURL(blob)
      if (cancelled) {
        URL.revokeObjectURL(next)
        return
      }
      created = next
      setUrl(next)
    })
    return () => {
      cancelled = true
      if (created) URL.revokeObjectURL(created)
    }
  }, [id, tick])

  return url
}
