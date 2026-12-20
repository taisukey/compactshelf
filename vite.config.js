import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// Local trial: Vite serves the SPA, Hono serves /api on port 8787.
// On Cloudflare, the same Hono app runs on Workers and the built
// SPA is served as static assets (see wrangler.jsonc).
export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
})
