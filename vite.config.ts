import { SITE_NAME, SITE_DESCRIPTION } from './src/config/site.ts'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fanIndex } from './scripts/vite-fan-index.mjs'
import { fanCoverage } from './scripts/vite-fan-coverage.mjs'
import { theoryIndex } from './scripts/vite-theory-index.mjs'
import { archiveData } from './scripts/vite-archive-data.mjs'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), archiveData(), fanIndex(), fanCoverage(), theoryIndex(), {
    name: 'site-identity',
    transformIndexHtml: html => html.replaceAll('{{SITE_NAME}}', SITE_NAME).replaceAll('{{SITE_DESCRIPTION}}', SITE_DESCRIPTION),
  }],
  build: {
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react-vendor'
          if (id.includes('/src/features/map/')) return 'atlas-map'
        },
      },
    },
  },
})
