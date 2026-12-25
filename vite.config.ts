import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import offline from './scripts/offline-plugin.ts'

// BASE_PATH lets the same build run at the site root (Vercel/Netlify) or in a
// sub-folder such as GitHub Pages (/mindgames/).
// https://vite.dev/config/
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react(), tailwindcss(), offline()],
})
