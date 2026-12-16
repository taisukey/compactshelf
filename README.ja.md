<p>
  <img src="public/logo.svg" width="48" height="48" alt="compactshelf のロゴ" />
</p>

# compactshelf

[English](README.md) · **日本語**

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
- `public/logo.svg` — 三段棚の印です（`docs/branding.md` を見てください）
- `wrangler.jsonc` — Cloudflare Workers 用の設定の下書きです（未公開）
- `docs/` — 名前の確認、ロゴと色、公開の手順です

## ライセンス

MIT です。[LICENSE](LICENSE) を見てください。参加の仕方は
[CONTRIBUTING.md](CONTRIBUTING.md) にあります。
