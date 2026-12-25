import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { buffer: 'buffer/', process: 'process/browser' } },
  define: { 'process.env': {}, global: 'globalThis' },
})
