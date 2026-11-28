import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { API_BASE } from './src/api/base.js'

export default defineConfig(({ mode }) => {
  const { BYOK_DEV_API } = loadEnv(mode, process.cwd(), 'BYOK_')
  const upstream = BYOK_DEV_API ? new URL(BYOK_DEV_API) : null
  const proxy = upstream ? {
    [API_BASE]: {
      target: upstream.origin,
      changeOrigin: true,
      rewrite: (path) => upstream.pathname.replace(/\/$/, '') + path.slice(API_BASE.length),
    },
  } : undefined

  return {
    base: './',
    plugins: [react()],
    server: { proxy },
    preview: { proxy },
  }
})
