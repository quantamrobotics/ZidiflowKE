import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('node_modules/firebase/auth') ||
            id.includes('node_modules/@firebase/auth')
          ) {
            return 'firebase-auth'
          }

          if (
            id.includes('node_modules/firebase/firestore') ||
            id.includes('node_modules/@firebase/firestore')
          ) {
            return 'firebase-firestore'
          }

          if (
            id.includes('node_modules/firebase/app') ||
            id.includes('node_modules/@firebase/app') ||
            id.includes('node_modules/@firebase/component') ||
            id.includes('node_modules/@firebase/logger') ||
            id.includes('node_modules/@firebase/util')
          ) {
            return 'firebase-core'
          }

          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/')
          ) {
            return 'react-vendor'
          }

          if (id.includes('node_modules/xlsx')) {
            return 'xlsx-vendor'
          }

          if (
            id.includes('node_modules/jspdf') ||
            id.includes('node_modules/jspdf-autotable')
          ) {
            return 'jspdf-vendor'
          }

          if (id.includes('node_modules/lucide-react')) {
            return 'lucide-vendor'
          }
        },
      },
    },
  },
})
