// Cloudflare Workers entry point.
//
// The deployed shelf is the public demo. Its state lives in one
// Durable Object (ShelfDO below): every visitor and the MCP endpoint
// share that single shelf, instead of each isolate holding its own.
// The object keeps the shelf in its memory only — nothing is written
// to storage, so a restart puts the sample back, as the README's
// Limitations say. Static assets (the built SPA) are served by
// wrangler's assets handling; run_worker_first sends only /api/*
// and /mcp here.
//
// The demo build turns import and reset off inside buildApp itself
// (the demo argument), and the parts payload carries the flag so the
// screen can say why those two are notes instead of buttons.

import { buildApp } from './app.ts'
import { makeShelf } from './data.ts'

interface ShelfStub {
  fetch(request: Request): Promise<Response>
}
interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>
}
interface WorkerEnv {
  SHELF: { getByName(name: string): ShelfStub }
  ASSETS: { fetch(request: Request): Promise<Response> }
  RATE?: RateLimiter
}

export interface DOStorage {
  getAlarm(): Promise<number | null>
  setAlarm(scheduledTime: number): Promise<void>
}
export interface DOState {
  storage: DOStorage
}

function buildDemoApp() {
  return buildApp(makeShelf(), { demo: true })
}

export class ShelfDO {
  private app
  private state: DOState
  private windowStart = 0
  private windowCount = 0

  constructor(state: DOState) {
    this.state = state
    this.app = buildDemoApp()
  }

  async fetch(request: Request): Promise<Response> {
    // Backstop only: the per-visitor limit lives at the Worker entry
    // (below), keyed by address. This shared counter exists so a
    // flood that somehow passes the entry still meets a ceiling —
    // set well above anything the entry would let through.
    const now = Date.now()
    if (now - this.windowStart > 60_000) {
      this.windowStart = now
      this.windowCount = 0
    }
    if (++this.windowCount > 5000) {
      return Response.json({ error: 'rate limited' }, { status: 429 })
    }
    const url = new URL(request.url)
    const res = await this.app.fetch(request)
    // Self-healing, as a maximum lifetime rather than a sliding one:
    // the first successful POST to /api/* books the return to the
    // seed shelf 30 minutes out; later POSTs do not extend it,
    // failed requests never book it, and reads over /mcp do not
    // count. "Successful POST" is the honest trigger: a no-op
    // advance at the last status books it too, which is harmless —
    // the shelf still returns to the seed on the same clock.
    if (request.method === 'POST' && res.ok && url.pathname.startsWith('/api/')) {
      if ((await this.state.storage.getAlarm()) === null) {
        await this.state.storage.setAlarm(Date.now() + 30 * 60_000)
      }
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
      // Per-visitor rate limit at the door, before the object wakes:
      // one heavy visitor spends their own budget, not everyone's.
      if (env.RATE) {
        // Keyed by the visitor address Cloudflare stamps on every
        // request. Without the header (a local wrangler dev run)
        // there is no address to key on: skip, rather than folding
        // everyone into one shared 'unknown' bucket.
        const key = request.headers.get('CF-Connecting-IP')
        if (key) {
          const { success } = await env.RATE.limit({ key })
          if (!success) return Response.json({ error: 'rate limited' }, { status: 429 })
        }
      }
      return env.SHELF.getByName('main').fetch(request)
    }
    return env.ASSETS.fetch(request)
  },
}
