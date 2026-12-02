import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// Satu sumber instruksi peran bot, dipakai server dan mode langsung di browser
import { SYSTEM_PROMPT } from '../server/systemPrompt.js'

// base './' agar bisa di-host di GitHub Pages dengan nama repo apa pun
export default defineConfig({
  base: './',
  plugins: [react()],
  define: { __SYSTEM_PROMPT__: JSON.stringify(SYSTEM_PROMPT) },
  server: { proxy: { '/api': 'http://localhost:3001' } },
})
