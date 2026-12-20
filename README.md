<p>
  <img src="public/logo.svg" width="48" height="48" alt="compactshelf logo" />
</p>

# compactshelf

**English** · [日本語](README.ja.md)

A small parts-shelf app.

Search by part code or name, check the status and shelf location,
advance it to the next step, and look at one level of child parts.

compactshelf is a **simplified sample app** by Studio Tico.

It is built with Vue (Vite, no Nuxt) and Hono, designed to run on
Cloudflare Workers.

**All data is sample data.**

The sample parts are generic IoT parts — a gateway, a sensor node, and
the modules inside them.

No real customer, supplier, or catalogue data is included. Clone this
repository and try it yourself.

**Start here:** open the GWY-100 card. The drawer holds the status,
placement and one level of lineage in one place. The lineage-map button
above the list shows the whole family, and the rack-elevation button
beside it shows every shelf face-on.

![compactshelf screen](docs/screenshot-en.png)

Issues and pull requests are handled on a **best-effort** basis.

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

<details>
<summary><strong>How it is put together</strong></summary>

- `src/` — Vue 3 single-page app (search, part card, status advance,
  BOM one level, lineage map, rack elevation, sample reset)
- `server/app.js` — the Hono API routes, runtime-agnostic
- `server/index.js` — local entry point (Node, serves the built SPA)
- `server/worker.js` — Cloudflare Workers entry point (same API)
- `server/data.js` — the fictional mock parts and BOM
- `test/` — API and front-end logic tests (`npm test`, Node's built-in test runner), plus 20 browser golden paths (`npm run test:ui`, Playwright)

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

The screen exports and imports JSON / CSV / XLSX.

It speaks Japanese / English / Italiano, and keeps small local settings
in the browser (no login).

Small import samples live in `samples/`. Import one and the shelf is
replaced, so the diff confirmation can be tried safely.

**Small on purpose:** 3 runtime dependencies (Vue, Hono,
@hono/node-server). The built screen is about 131 KB of JavaScript
(47 KB gzipped) and 22 KB of CSS. Tests run on Node's built-in test
runner — no test framework dependency.

</details>

## Accessibility

- Status is never carried by colour alone: every coloured dot sits
  next to its word.
- The whole shelf works from the keyboard.
- Dialogs keep focus inside until they close, and Esc closes one
  layer at a time.
- Body text contrast is measured: 15.6:1 (ink), 15.0:1 (navy) and
  15.3:1 (moss) across the three tones.
- Motion respects `prefers-reduced-motion`.

## What it deliberately does not do

- No accounts, login, or permissions — it is a sample, not a service.
- No prices, orders, invoices, or stock transactions. The stock count
  is a number on a card, not a ledger.
- No barcode or QR scanning, no photo search, no measurement tools.
- No supplier or marketplace connections.

These are not missing features waiting to be added. They belong to
the full system this sample is modelled on, and keeping them out is
what keeps this shelf small enough to read in one sitting.

## Limitations

State lives in memory. Restarting the server resets it, and on
Cloudflare Workers it is per-isolate memory that may reset when the
isolate is recycled.

There is no authentication and no database; the write endpoints are
open so anyone can try the sample and reset it. That is the right size
for a work sample, and it is not how the full system it is modelled on
keeps its data.

## Licence

- MIT [LICENSE](LICENSE) | [CONTRIBUTING.md](CONTRIBUTING.md)
