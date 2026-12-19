<p>
  <img src="public/logo.svg" width="48" height="48" alt="compactshelf logo" />
</p>

# compactshelf

**English** · [日本語](README.ja.md)

A small shelf for parts: search by code or name, see the status and shelf
location, advance the status with one tap, and look at one level of BOM
(parent and its direct children).

compactshelf is a **simplified work sample** by Studio Tico. It exists so
people can see, in the open, how we build a small tool: Vue (Vite, no Nuxt)
for the screen, Hono for the API, designed to run on Cloudflare Workers.
It is not a product and it is not the full system it is modelled on.

**Mock data only.** Every part in this repository is fictional. The
sample parts are generic IoT parts — a gateway, a sensor node, and the
modules inside them. No real customer, supplier, or catalogue data is
included, and none should be added in issues or pull requests.

**Start here:** open the GWY-100 card — the drawer holds the status,
placement and one level of lineage in one place. Then press the
lineage-map button above the list for the whole family at a glance,
or the rack-elevation button beside it to see every shelf face-on.

![compactshelf screen](docs/screenshot-en.png)

Support is **best-effort**: issues are read when time allows, with no
promise of a fix or a reply date.

## Run it locally

```sh
npm install
npm run build   # build the Vue SPA into dist/
npm start       # Hono API + built SPA on http://localhost:8787
```

For development with hot reload, run the API and Vite side by side:

```sh
npm run api     # terminal 1: API on http://localhost:8787
npm run dev     # terminal 2: Vite dev server (proxies /api)
```

The mark is `public/logo.svg` (see `docs/branding.md`). Why the shelf is shaped this way: `docs/DECISIONS.md`.
`wrangler.jsonc` is a draft Cloudflare Workers config; nothing is
deployed by default.

## Ask it with an AI (MCP)

A read-only MCP server is included, so an AI assistant can look parts
up instead of scraping the screen:

```sh
npm run mcp   # stdio server: list_parts, search_parts, get_part, get_bom
```

Ask it "where is SEN-CO2 and what is its status?" and it answers from
the same API the screen uses. It cannot change anything.

## How it is put together

- `src/` — Vue 3 single-page app (search, part card, status advance,
  BOM one level, lineage map, rack elevation, sample reset)
- `server/app.js` — the Hono API routes, runtime-agnostic
- `server/index.js` — local entry point (Node, serves the built SPA)
- `server/worker.js` — Cloudflare Workers entry point (same API)
- `server/data.js` — the fictional mock parts and BOM
- `test/` — API and front-end logic tests (`npm test`, Node's built-in test runner), plus four browser golden paths (`npm run test:ui`, Playwright)

| Endpoint | What it does |
| --- | --- |
| `GET /api/parts?q=` | Search parts by code or name |
| `GET /api/parts/:code` | One part card |
| `POST /api/parts/:code/retreat` | Step the status back one (drawer only, for mis-taps) |
| `POST /api/parts/:code/advance` | Move the status one step |
| `POST /api/parts/:code/qty` | Move the stock count by a delta |
| `POST /api/parts/:code/location` | Set the placement: level, bin and height |
| `GET /api/relations` | Every BOM edge, flat (keifu-family shape) |
| `POST /api/reset` | Put the sample back to its first state |
| `GET /api/bom/:code` | Parent and its direct children |
| `POST /api/import` | Replace the shelf with posted rows (JSON) |

The screen exports and imports JSON / CSV / XLSX, speaks Japanese / English / Italiano, and keeps small local settings in the browser (no login). Small import samples live in `samples/` — import one and the shelf is replaced, so the diff confirmation can be tried safely.

**Small on purpose:** 3 runtime dependencies (Vue, Hono,
@hono/node-server). The built screen is about 131 KB of JavaScript
(47 KB gzipped) and 22 KB of CSS. Tests run on Node's built-in test
runner — no test framework dependency.

## What it deliberately does not do

- No accounts, login, or permissions — it is a sample, not a service.
- No prices, orders, invoices, or stock transactions. The stock count
  is a number on a card, not a ledger.
- No barcode or QR scanning, no photo search, no measurement tools.
- No supplier or marketplace connections.

These are not missing features waiting to be added. They belong to
the full system this sample is modelled on, and keeping them out is
what keeps this shelf small enough to read in one sitting.

## Honest limitations

State lives in memory. Restarting the server resets it, and on
Cloudflare Workers it is per-isolate memory that may reset when the
isolate is recycled. There is no authentication and no database; the
write endpoints are open so anyone can try the sample and reset it.
That is the right size for a work sample, and it is not how the full
system it is modelled on keeps its data.

## Licence

MIT. See [LICENSE](LICENSE). Contributions: see
[CONTRIBUTING.md](CONTRIBUTING.md).
