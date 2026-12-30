<p align="center">
  <img src="public/logo.svg" width="64" height="64" alt="compactshelf logo" />
</p>

<h1 align="center">compactshelf</h1>

<p align="center">
  <strong>A small parts shelf on Cloudflare Workers — Vue 3 + Hono + a read-only MCP server.</strong>
</p>

<p align="center">
  <strong>English</strong> · <a href="README.ja.md">日本語</a> · <a href="CONTRIBUTING.md">Contributing</a> · <a href="SUPPORT.md">Support</a> · <a href="https://studiotico.com/">studiotico.com</a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT" /></a>
  <a href="https://github.com/taisukey/compactshelf/actions/workflows/ci.yml"><img src="https://github.com/taisukey/compactshelf/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://github.com/taisukey/compactshelf/actions/workflows/codeql.yml"><img src="https://github.com/taisukey/compactshelf/actions/workflows/codeql.yml/badge.svg" alt="CodeQL" /></a>
</p>

<p align="center">
  <a href="https://shelf.studiotico.com"><img src="docs/demo-button.svg" alt="Try compactshelf in your browser" /></a>
</p>

---

A small parts shelf you can run, read, and ask questions of. It
tracks fictional IoT parts — where each one sits, what state it is
in, and which parts belong together — through a screen, an API and a
read-only MCP server that share one shelf.

This is a **work sample** by Studio Tico, small enough to read in
one sitting. **All data is sample data**: a gateway, a sensor node,
and the modules inside them. No real customer, supplier, or
catalogue data is included. If you are looking at how Studio Tico
builds, or want a starting point for a shelf of your own, clone this
repository and try it yourself.

Search by part code or name, check the status and shelf location,
advance it to the next step, and look at one level of child parts.

**Start here:** open the GWY-100 card. The drawer holds the status,
placement and one level of lineage in one place. The lineage-map button
above the list shows the whole family, and the rack-elevation button
beside it shows every shelf face-on.

![compactshelf screen](docs/screenshot-en.png)

Issues and pull requests are handled on a **best-effort** basis.

## Features

- **A status band that tells the story** — what is stopped, what can go out, who is being inspected and which kits are not ready yet, all in the first screen.
- **Search and a status flow** — find a part by code or name, then move it through waiting → inspecting → shelved → ready (and one step back for mis-taps).
- **Cards and a table** — the same shelf two ways. The table sorts, and advances or exports a selection in bulk.
- **Rack elevation** — every shelf face-on, level by level; a chip opens that part's drawer.
- **Lineage map** — the whole BOM family as a small tree, in the [keifu](https://github.com/taisukey/keifu) family's shape.
- **Import and export** — JSON / CSV / XLSX both ways, with a diff confirmation before the shelf is replaced.
- **Ask it with an AI** — a read-only MCP server; on the live demo it shares the one shelf with the screen.
- **Operation history** — kept as facts and re-rendered in the current display language.
- **Local settings only** — name, colour tone and corner radius live in the browser. No login.
- **Three languages** — Japanese / English / Italiano.

## Tech stack

| Layer | Technology |
| --- | --- |
| Front | [Vue 3](https://vuejs.org/) + [Vite](https://vite.dev/) (SPA, no Nuxt) |
| Language | [TypeScript](https://www.typescriptlang.org/) |
| API | [Hono](https://hono.dev/) |
| Runtime | Node ≥ 22.18 locally; [Cloudflare Workers](https://workers.cloudflare.com/) entry included |
| Tests | Node's built-in test runner, [Playwright](https://playwright.dev/) |
| Data | In memory, on purpose — fictional sample parts |

**Small on purpose:** 3 runtime dependencies (Vue, Hono,
@hono/node-server). The built screen is about 137 KB of JavaScript
(49 KB gzipped) and 23 KB of CSS. Tests run on Node's built-in test
runner — no test framework dependency. `npm audit` reports 0
vulnerabilities, and the full dependency list ships as an SBOM
(CycloneDX, `sbom.json` in this repository).

## Getting started

Prerequisite: [Node.js](https://nodejs.org/) ≥ 22.18.

```sh
npm install
npm run build   # build the Vue SPA into dist/
npm start       # Hono API + built SPA on http://localhost:8787
```

The server runs the TypeScript sources directly — Node ≥ 22.18
executes .ts files natively, so there is no server build step.
`npm start` serves whatever is in `dist/`, so run `npm run build`
first; on a fresh clone without it, the API answers but the page
itself is a 404.

For development with hot reload, run the API and Vite side by side:

```sh
npm run api     # terminal 1: API on http://localhost:8787
npm run dev     # terminal 2: Vite dev server (proxies /api)
```

The mark is `public/logo.svg` (see `docs/branding.md`). Why the shelf
is shaped this way: `docs/DECISIONS.md`. `wrangler.jsonc` is the
Cloudflare Workers config for the live demo at
[shelf.studiotico.com](https://shelf.studiotico.com) (sample data only,
no login).

## Project structure

```
compactshelf/
├── src/            Vue 3 SPA (App.vue, components/, io.ts, keifu.ts, webmcp.ts, style.css)
├── server/
│   ├── app.ts      Hono API routes, runtime-agnostic
│   ├── index.ts    local entry (Node, serves the built SPA)
│   ├── worker.ts   Workers entry: one Durable Object holds the shelf
│   ├── data.ts     the fictional mock parts and BOM
│   ├── mcp.ts      read-only MCP server (stdio)
│   └── cli.ts      the terminal face (npm run shelf)
├── test/           API, front, MCP and demo-mode tests, plus browser golden paths
├── samples/        small import samples (CSV / JSON)
└── docs/           branding, decisions, screenshots
```

Small import samples live in `samples/`. Import one and the shelf is
replaced, so the diff confirmation can be tried safely.

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Serve the API and the built screen |
| `npm run dev` | Vite dev server (with `npm run api` beside it) |
| `npm run build` | Build the screen into `dist/` |
| `npm test` | API, front-end logic, MCP and demo-mode tests |
| `npm run test:ui` | Browser golden paths (Playwright) |
| `npm run typecheck` | Type-check the screen and the server |
| `npm run mcp` | Start the read-only MCP server |
| `npm run shelf -- list` | The shelf from a terminal (see below) |

CI runs the type check, the tests, the browser paths and the build
on every push.

## Command line

The same shelf has a terminal face. With the server running
(`npm start`), the CLI reads and writes the shelf the screen shows:

```
npm run shelf -- list            # the whole shelf
npm run shelf -- show GWY-100    # one part, its parents and children
npm run shelf -- bom GWY-100     # what a kit is made of
npm run shelf -- advance ANT-240 # move a part one step on
npm run shelf -- qty ANT-240 +5  # adjust the count
```

| Command | What it does |
| --- | --- |
| `list` | Every part: code, name, status, shelf, quantity |
| `show <code>` | One part in detail — status, placement, note, its parents and children |
| `bom <code>` | The part's children, with the quantity each parent needs |
| `search <text>` | Parts whose code, name or shelf contains the text |
| `advance <code>` | Move a part one status step on |
| `retreat <code>` | Move a part one status step back |
| `qty <code> <delta>` | Adjust the count by an integer delta, e.g. `+5` or `-2` |

Writes carry the part's current status and count as the
expectation, the same promise the screen makes — if the shelf
moved under you, the answer is a conflict and nothing changes.
`--url` points it at another shelf, for example the public demo:
`node server/cli.ts --url https://shelf.studiotico.com list`.

## API

| Endpoint | What it does |
| --- | --- |
| `GET /api/parts?q=` | Search parts by code or name |
| `GET /api/parts/:code` | One part card |
| `POST /api/parts/:code/advance` | Move the status one step |
| `POST /api/parts/:code/retreat` | Step the status back one (drawer only, for mis-taps) |
| `POST /api/parts/:code/qty` | Move the stock count by a delta |
| `POST /api/parts/:code/location` | Set the placement: level, bin and height |
| `GET /api/bom/:code` | Parent and its direct children |
| `GET /api/relations` | Every BOM edge, flat (keifu-family shape) |
| `POST /api/import` | Replace the shelf with posted rows (JSON); an optional `relations` array replaces the BOM relations |
| `POST /api/reset` | Put the sample back to its first state |
| `POST /mcp` | The read-only MCP tools over HTTP (same shelf) |

Every error is one envelope: `{ error }`, plus `code` when the
error names a part, plus `part` (the row as it stands) when the
caller's view of that row was stale — the 409 answers and the qty
ceiling — so a client can resync from the response itself.

## Ask it with an AI (MCP)

A read-only MCP server is included, so an AI assistant can look parts
up instead of scraping the screen:

```sh
npm run mcp   # stdio server: list_parts, search_parts, get_part, get_bom
```

Ask it "where is SEN-CO2 and what is its status?" and it answers
from the shelf itself. It cannot change anything: the server has no
write tools at all.

There are two ways in, with the same four tools:

- **The live demo, over HTTP** — the deployed shelf answers MCP at
  `https://shelf.studiotico.com/mcp`. Its state lives in one Durable
  Object, so the AI and the screen share the same shelf: advance a
  part on the screen and the AI sees the new state.

```json
{ "mcpServers": { "compactshelf": { "type": "http", "url": "https://shelf.studiotico.com/mcp" } } }
```

- **A local copy, over stdio** — this repository carries `.mcp.json`:

```json
{ "mcpServers": { "compactshelf": { "command": "node", "args": ["server/mcp.ts"] } } }
```

The path is relative: start the client from the repository root.
The stdio server reads the sample data in this repository, so a
local shelf you run separately does not share its changes with it.

One real round trip, recorded 2026-12-20: `search_parts` for
"SEN-CO2" returned zone C-02, level 2, bin 2, status Shelved,
quantity 32 — the same answer the screen gives.

**In the browser, as WebMCP (experimental)** — the page also
registers the same four read tools with `document.modelContext`
where a browser offers it. WebMCP is a W3C Community Group draft,
not a finished standard; Chrome and Edge run it as an origin
trial. A browser-side agent can then read the shelf through the
page itself, in the visitor's own session, in the state the
screen shows. Where the API is absent, nothing changes — this
is progressive enhancement, and the tools are read-only, like
the server's.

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

State lives in memory — there is no database. On the deployed
demo, one Durable Object holds the shelf, so every visitor and the
MCP endpoint share the same state; the object keeps it in memory
only, and its restart puts the sample back. The demo also restores
itself: 30 minutes after the first change, the object quietly puts
the seed shelf back (later changes do not extend the timer), so a
shelf a visitor rearranged does not stay
rearranged. A local server resets when it restarts.

The sample's BOM relations start in `server/data.ts`, and they
are data: a JSON import may carry a `relations` array
(`{parent, child, qty}`) that replaces them, and the JSON export
includes them, so a shelf keeps its family through a round trip.
CSV and XLSX carry part rows only; an import without a `relations`
key leaves the relations as they are.

There is no authentication; the write endpoints are open so anyone
can try the sample. Two exceptions on the public demo: import (the
one route that replaces the whole shelf with a visitor's file) and
reset are turned off there; both work in a local copy. That is the
right size for a work sample, and it is not how the full system it
is modelled on keeps its data.

## Licence

- MIT [LICENSE](LICENSE) | [CONTRIBUTING.md](CONTRIBUTING.md)
- Maintained by [Studio Tico](https://studiotico.com/)
