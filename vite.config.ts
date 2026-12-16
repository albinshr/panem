import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { archiveData } from './scripts/vite-archive-data.mjs'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), archiveData()],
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
