import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' agar bisa di-host di GitHub Pages dengan nama repo apa pun
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3001' } },
})
