/// <reference types="vitest/config" />
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

function offlineShell(): Plugin {
  return {
    name: 'multimedia-hub-offline-shell',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const assets = new Set(['index.html'])
        function collect(fileName: string) {
          if (assets.has(fileName)) return
          const asset = bundle[fileName]
          if (!asset) return
          assets.add(fileName)
          if (asset.type === 'chunk') {
            asset.imports.forEach(collect)
            asset.viteMetadata?.importedCss.forEach(collect)
          }
        }
        for (const asset of Object.values(bundle)) {
          if (asset.type === 'chunk' && asset.isEntry) collect(asset.fileName)
        }
        assets.add('favicon.svg')
        for (const demo of readdirSync(new URL('./public/demo/', import.meta.url), { withFileTypes: true })) {
          if (demo.isFile()) assets.add(`demo/${demo.name}`)
        }
        const version = createHash('sha256')
        const source = readFileSync(new URL('./scripts/offline-worker.js', import.meta.url), 'utf8')
        version.update(source)
        for (const path of [...assets].sort()) {
          const asset = bundle[path]
          version.update(path)
          version.update(asset
            ? asset.type === 'asset' ? asset.source : asset.code
            : readFileSync(new URL(`./public/${path}`, import.meta.url)))
        }
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: source
            .replace('__CACHE_VERSION__', JSON.stringify(version.digest('hex').slice(0, 20)))
            .replace('__PRECACHE_URLS__', JSON.stringify([...assets].map((path) => `/${path}`).sort())),
        })
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), offlineShell()],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        // Keep the large Supabase SDK in its own long-cached chunk.
        manualChunks(id: string) {
          if (id.includes('node_modules/@supabase')) return 'supabase'
          if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react'
          if (id.includes('node_modules/@tanstack')) return 'query'
          return undefined
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
