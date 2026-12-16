# compactshelf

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
- `wrangler.jsonc` — draft Cloudflare Workers config (not deployed)

## Licence

MIT. See [LICENSE](LICENSE). Contributions: see
[CONTRIBUTING.md](CONTRIBUTING.md).

---

# compactshelf（日本語）

部品の小さな棚です。コードか名前で探して、状態と置き場所を見て、
1回押して状態を次へ進めて、子部品を1段目まで見られます。

compactshelf は Studio Tico の**簡易版の仕事見本**です。小さな道具を
どう作るかを見てもらうために開いています。画面は Vue（Vite、Nuxt なし）、
裏側は Hono で、Cloudflare Workers で動く形を想定しています。
製品そのものではなく、元になった本格版でもありません。

**データはすべて作り話です。** 見本の部品は一般的な IoT 部品で、
ゲートウェイとセンサーノード、その中身のモジュールです。実在の
お客さん、仕入れ先、カタログのデータは入っていません。Issue や
Pull Request にも持ち込まないでください。

対応は**できる範囲で**行います。読むことはあっても、直す約束や
返事の日付の約束はありません。

## 手元で動かす

```sh
npm install
npm run build   # Vue の画面を dist/ へ組み立てる
npm start       # API と画面を http://localhost:8787 で開く
```

開発中は、API と Vite を並べて動かせます。

```sh
npm run api     # 1つ目のターミナル：API（8787番）
npm run dev     # 2つ目のターミナル：Vite（/api を中継）
```

## 中身

- `src/` — Vue 3 の画面（検索、部品カード、状態を進める、子部品1段）
- `server/` — Hono の API と、作り話のデータ
- `wrangler.jsonc` — Cloudflare Workers 用の設定の下書き（未公開）

## ライセンス

MIT です。[LICENSE](LICENSE) を見てください。参加の仕方は
[CONTRIBUTING.md](CONTRIBUTING.md) にあります。
