import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fanIndex } from './scripts/vite-fan-index.mjs'
import { archiveData } from './scripts/vite-archive-data.mjs'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), archiveData(), fanIndex()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react-vendor'
        },
      },
    },
  },
})
