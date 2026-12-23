import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function precacheAssetsPlugin() {
  return {
    name: 'ns-precache-sw-assets',
    closeBundle() {
      const distDir = path.resolve(import.meta.dirname, 'dist')
      const swPath = path.join(distDir, 'sw.js')
      const assetsDir = path.join(distDir, 'assets')
      if (!fs.existsSync(swPath) || !fs.existsSync(assetsDir)) return
      const assetFiles = fs
        .readdirSync(assetsDir)
        .filter((f) => /\.(js|css)$/i.test(f))
        .map((f) => `/assets/${f}`)
      const sw = fs.readFileSync(swPath, 'utf-8')
      const patched = sw.replace(
        /const PRECACHE_ASSETS = \[([\s\S]*?)\];/,
        (match, inner) => {
          const extras = assetFiles.map((f) => `  "${f}",`).join('\n')
          return `const PRECACHE_ASSETS = [${inner}\n${extras}\n];`
        }
      )
      // Stamp cache version per build so returning devices get updated precached bundles
      const stamped = patched.replace(
        /const CACHE_NAME = "([^"]+)";/,
        `const CACHE_NAME = "nyayasahayak-${Date.now().toString(36)}";`
      )
      fs.writeFileSync(swPath, stamped, 'utf-8')
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), precacheAssetsPlugin()],
  server: {
    proxy: {
      '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true },
    },
  },
})