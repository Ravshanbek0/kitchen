import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Kuryer (delivery) ilovasi
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    host: true,
  },
})
