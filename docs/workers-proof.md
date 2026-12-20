# Workers run proof (local, not a deployment)

Recorded 2026-12-20. The Workers entry (`server/worker.ts`) was run
once under the real Workers runtime, locally, to prove the tagline.
Nothing was deployed; this is `wrangler dev` on a developer machine.

- Tool: wrangler 4.176.0 (`npx wrangler dev --port 8977`)
- Config: `wrangler.jsonc` as committed (main: `server/worker.ts`,
  assets: `dist/`)

Results:

- `GET /api/parts` → 200, the full sample shelf (12 parts) with the
  status list, from the Workers runtime
- `GET /` → 200, the built SPA served as a static asset

State stays per-isolate memory, as the README's Limitations say.
Deployment itself is a separate decision and has not been made.
