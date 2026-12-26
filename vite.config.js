import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: [
    // Some packages write these names with a trailing slash.
    { find: /^buffer\/?$/, replacement: 'buffer/' },
    { find: /^process\/?$/, replacement: 'process/browser.js' },
  ] },
  define: { 'process.env': {}, global: 'globalThis' },
})
