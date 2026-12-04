import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/Solar-Checker/' : '/',
  plugins: [react(), tailwindcss()],
  // Local Vite forwards only the public solar endpoint. Pages calls the HTTPS service directly.
  server: { proxy: { '^/api/solar(?:\\?|$)': { target: 'https://solar-checker-five.vercel.app', changeOrigin: true } } },
}))
