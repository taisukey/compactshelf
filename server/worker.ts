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

export class ShelfDO {
  private app: Hono<{ Variables: { demoMode?: boolean } }>

  constructor() {
    const shelf: Part[] = sampleParts.map((p) => ({ ...p }))
    const demo = new Hono<{ Variables: { demoMode?: boolean } }>()
    demo.use('*', async (c, next) => {
      c.set('demoMode', true)
      await next()
    })
    demo.route('/', buildApp(shelf))
    this.app = demo
  }

  async fetch(request: Request): Promise<Response> {
    return this.app.fetch(request)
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
