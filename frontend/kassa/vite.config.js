import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Kassa (POS) ilovasi
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5175,
    host: true,
  },
})
