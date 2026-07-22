import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages project site: https://fantast-17.github.io/kontur/
  base: process.env.GITHUB_PAGES === 'true' ? '/kontur/' : '/',
  plugins: [react()],
})
