import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import apiPlugin from './dev/api-plugin.js'

export default defineConfig(({ mode, command }) => {
  // Give the local API the same server-only variables Vercel provides. Without a
  // VITE_ prefix they are never exposed to browser code.
  if (command === 'serve') process.env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  return { plugins: [react(), apiPlugin()] }
})
