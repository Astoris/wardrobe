import type { OutfitLayer } from '@/types'

const TARGET_BYTES = 180 * 1024
const MAX_EDGE = 1280

export async function compressImage(source: Blob, options: { preserveAlpha: boolean }): Promise<{ blob: Blob; mime: string }> {
  const bitmap = await createImageBitmap(source)
  try {
    const longest = Math.max(bitmap.width, bitmap.height)
    const initialScale = longest > MAX_EDGE ? MAX_EDGE / longest : 1
    let width = Math.max(1, Math.round(bitmap.width * initialScale))
    let height = Math.max(1, Math.round(bitmap.height * initialScale))
    const canvas = document.createElement('canvas')
    const mime = await drawAndEncode(canvas, bitmap, width, height, options.preserveAlpha, 0.82)
    let blob = mime.blob
    let quality = 0.82
    while (blob.size > TARGET_BYTES && quality > 0.46 && blob.type !== 'image/png') {
      quality -= 0.08
      blob = await canvasToBlob(canvas, blob.type, quality)
    }
    let guard = 0
    while (blob.size > 220 * 1024 && guard < 4 && Math.max(width, height) > 520) {
      guard += 1
      width = Math.max(1, Math.round(width * 0.8))
      height = Math.max(1, Math.round(height * 0.8))
      const encoded = await drawAndEncode(canvas, bitmap, width, height, options.preserveAlpha, Math.max(quality, 0.55))
      blob = encoded.blob
    }
    return { blob, mime: blob.type || (options.preserveAlpha ? 'image/png' : 'image/jpeg') }
  } finally {
    bitmap.close()
  }
}

async function drawAndEncode(
  canvas: HTMLCanvasElement,
  bitmap: ImageBitmap,
  width: number,
  height: number,
  preserveAlpha: boolean,
  quality: number,
): Promise<{ blob: Blob }> {
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Не удалось обработать фотографию')
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  if (preserveAlpha) context.clearRect(0, 0, width, height)
  else {
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
  }
  context.drawImage(bitmap, 0, 0, width, height)
  const preferred = 'image/webp'
  let blob = await canvasToBlob(canvas, preferred, quality)
  if (blob.type !== 'image/webp') {
    blob = await canvasToBlob(canvas, preserveAlpha ? 'image/png' : 'image/jpeg', quality)
  }
  return { blob }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Не удалось сжать изображение'))
      },
      type,
      quality,
    )
  })
}

export async function renderOutfitPreview(options: {
  layers: readonly OutfitLayer[]
  images: ReadonlyMap<string, Blob>
  background: string
  size?: number
}): Promise<Blob> {
  const size = options.size ?? 900
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Не удалось собрать изображение образа')
  context.fillStyle = options.background
  context.fillRect(0, 0, size, size)
  const layers = [...options.layers].sort((a, b) => a.z - b.z)
  for (const layer of layers) {
    const source = options.images.get(layer.itemId)
    if (!source) continue
    const bitmap = await createImageBitmap(source)
    try {
      const width = size * 0.42 * layer.scale
      const height = width * (bitmap.height / Math.max(bitmap.width, 1))
      context.save()
      context.translate(layer.x * size, layer.y * size)
      context.rotate((layer.rotation * Math.PI) / 180)
      context.drawImage(bitmap, -width / 2, -height / 2, width, height)
      context.restore()
    } finally {
      bitmap.close()
    }
  }
  return canvasToBlob(canvas, 'image/webp', 0.84)
}
