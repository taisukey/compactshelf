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

## What is inside

- `src/` — Vue 3 SPA (search, part card, status advance, BOM one level)
- `server/` — Hono API and the fictional mock data
- `public/logo.svg` — the three-shelf mark (see `docs/branding.md`)
- `wrangler.jsonc` — draft Cloudflare Workers config (not deployed)
- `docs/` — name screening, branding, and the publishing checklist

## Licence

MIT. See [LICENSE](LICENSE). Contributions: see
[CONTRIBUTING.md](CONTRIBUTING.md).
