import type { Config } from '@imgly/background-removal'

export async function removeImageBackground(
  blob: Blob,
  onProgress: (label: string, percent: number | null) => void,
): Promise<Blob> {
  if (typeof WebAssembly !== 'object') {
    throw new Error('unsupported')
  }
  onProgress('Загрузка модели…', null)
  const module = await import('@imgly/background-removal')
  const removeBackground = module.removeBackground
  const config: Config = {
    debug: false,
    model: 'isnet_quint8',
    device: 'cpu',
    proxyToWorker: false,
    output: { format: 'image/png', quality: 0.9 },
    progress: (key, current, total) => {
      const percent = total > 0 ? Math.max(0, Math.min(100, Math.round((current / total) * 100))) : null
      const label = String(key).startsWith('compute') ? 'Вырезаем фон…' : 'Загрузка модели…'
      onProgress(percent == null ? label : `${label} ${percent}%`, percent)
    },
  }
  return removeBackground(blob, config)
}
