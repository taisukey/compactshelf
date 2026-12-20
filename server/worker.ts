// Cloudflare Workers entry point.
//
// The deployed shelf is the public demo. Its state lives in one
// Durable Object (ShelfDO below): every visitor and the MCP endpoint
// share that single shelf, instead of each isolate holding its own.
// The object keeps the shelf in its memory only — nothing is written
// to storage, so a restart puts the sample back, as the README's
// Limitations say. Static assets (the built SPA) are served by
// wrangler's assets handling; only /api/* and /mcp reach the object.
//
// The demo also marks requests demoMode: POST /api/import (the one
// route that replaces the whole shelf with a visitor's file) and
// POST /api/reset answer 403, and the parts payload carries the flag
// so the screen can say why those two are notes instead of buttons.
// Everything else stays usable.

import { Hono } from 'hono'
import { buildApp } from './app.ts'
import { parts as sampleParts, type Part } from './data.ts'

interface ShelfStub {
  fetch(request: Request): Promise<Response>
}
interface WorkerEnv {
  SHELF: { getByName(name: string): ShelfStub }
  ASSETS: { fetch(request: Request): Promise<Response> }
}

interface DOStorage {
  setAlarm(scheduledTime: number): Promise<void>
}
interface DOState {
  storage: DOStorage
}

function buildDemoApp() {
  const shelf: Part[] = sampleParts.map((p) => ({ ...p }))
  const demo = new Hono<{ Variables: { demoMode?: boolean } }>()
  demo.use('*', async (c, next) => {
    c.set('demoMode', true)
    await next()
  })
  demo.route('/', buildApp(shelf))
  return demo
}

export class ShelfDO {
  private app: Hono<{ Variables: { demoMode?: boolean } }>
  private state?: DOState
  private windowStart = 0
  private windowCount = 0

  constructor(state?: DOState) {
    this.state = state
    this.app = buildDemoApp()
  }

  async fetch(request: Request): Promise<Response> {
    // Every demo request funnels through this one object, so a plain
    // fixed window here is a real rate limit for the whole demo.
    const now = Date.now()
    if (now - this.windowStart > 60_000) {
      this.windowStart = now
      this.windowCount = 0
    }
    if (++this.windowCount > 600) return new Response('rate limited', { status: 429 })
    const res = await this.app.fetch(request)
    // Self-healing: reset is off on the demo, so after the last write
    // the object books its own return to the seed shelf, 30 minutes
    // later. The alarm is a timer only — the shelf data itself is
    // still never written to storage.
    if (request.method === 'POST' && this.state) {
      await this.state.storage.setAlarm(Date.now() + 30 * 60_000)
    }
    return res
  }

  async alarm(): Promise<void> {
    this.app = buildDemoApp()
  }
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/') || url.pathname === '/mcp') {
      return env.SHELF.getByName('main').fetch(request)
    }
    return env.ASSETS.fetch(request)
  },
}
