import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// Local trial: Vite serves the SPA, Hono serves /api on port 8787.
// On Cloudflare, the same Hono app would run on Workers and the built
// SPA would be served as static assets (see wrangler.jsonc, draft only).
export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
})
