import { createApp } from 'vue'
import App from './App.vue'
import './style.css'
import { registerWebMcpTools } from './webmcp.ts'

createApp(App).mount('#app')

// Offer the shelf's read tools to a browser-side AI agent, where
// the browser supports WebMCP. A no-op everywhere else.
registerWebMcpTools()

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
