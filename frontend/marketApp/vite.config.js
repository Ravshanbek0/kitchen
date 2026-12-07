import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Mijoz (marketApp) ilovasi
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
})
