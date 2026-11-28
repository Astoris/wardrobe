import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

function normalizeBase(value: string | undefined): string {
  if (!value || value === '/') return '/'
  const withSlash = value.startsWith('/') ? value : `/${value}`
  return withSlash.endsWith('/') ? withSlash : `${withSlash}/`
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const base = normalizeBase(process.env.VITE_BASE || env.VITE_BASE)

  return {
    base,
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeAssets: ['favicon.svg', 'icons/*.png'],
        manifestFilename: 'manifest.webmanifest',
        manifest: {
          name: 'Гардероб',
          short_name: 'Гардероб',
          description: 'Личный гардероб, конструктор образов и календарь',
          lang: 'ru',
          dir: 'ltr',
          display: 'standalone',
          background_color: '#F3EDE6',
          theme_color: '#F3EDE6',
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,webmanifest}'],
          globIgnores: ['**/bg-remove*.js'],
          navigateFallback: 'index.html',
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        },
      }),
    ],
    optimizeDeps: {
      exclude: ['@imgly/background-removal', 'onnxruntime-web'],
    },
    build: {
      sourcemap: false,
      chunkSizeWarningLimit: 4000,
      modulePreload: {
        resolveDependencies(_filename: string, deps: string[]) {
          return deps.filter((dep) => !dep.includes('bg-remove') && !dep.includes('ort.'))
        },
      },
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('@imgly') || id.includes('onnxruntime')) return 'bg-remove'
          },
        },
      },
    },
  }
})
