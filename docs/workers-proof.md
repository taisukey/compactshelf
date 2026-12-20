# Workers run proof

First recorded 2026-12-20 as a local run; the deployment followed the
same day (see the update at the end).

The Workers entry (`server/worker.ts`) was run under the real Workers
runtime, locally, to prove the tagline before anything was deployed.

- Tool: wrangler 4.176.0 (`npx wrangler dev --port 8977`)
- Config: `wrangler.jsonc` as committed (main: `server/worker.ts`,
  assets: `dist/`)

Results:

- `GET /api/parts` → 200, the full sample shelf (12 parts) with the
  status list, from the Workers runtime
- `GET /` → 200, the built SPA served as a static asset

State stays per-isolate memory, as the README's Limitations say.

## Update (2026-12-20, publication day)

The shelf is now deployed and public at
https://shelf.studiotico.com — the same Workers entry and the same
configuration that the local run above exercised. Verified after the
release: an unauthenticated `GET /` and `GET /api/parts` both return
200, with the 12 sample parts.
