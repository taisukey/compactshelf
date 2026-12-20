<p>
  <img src="public/logo.svg" width="48" height="48" alt="compactshelf のロゴ" />
</p>

# compactshelf

[English](README.md) · **日本語**

小さな部品棚アプリです。

部品コード、または品名で探し、状態と置き場所を確認してから次へ進め、子部品を1段目まで見られます。

compactshelf は Studio Tico の**簡易版サンプルアプリ**です。

Vue（Vite、Nuxt なし）、Hono、Cloudflare Workers で動く形を想定しています。

**データはすべて見本です。**

見本の部品は一般的な IoT 部品で、ゲートウェイとセンサーノード、その中身のモジュールです。

実在のお客さん、仕入れ先、カタログのデータは入っていませんので、ご自身でこのリポジトリをクローンし、ご利用ください。

**まず見てほしい所：** GWY-100 のカードを開いてみてください。状態・置き場所・系譜1段が、右のドロワー1枚に集まっています。一覧の上の「系譜（系図）マップ」ボタンで現れ、隣の「棚の立面図」で棚が正面からひと目で見られます。

![compactshelf の画面](docs/screenshot-jp.png)

Issue や Pull Request などの対応は**できる範囲で**行います。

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

印は `public/logo.svg` です（`docs/branding.md` を見てください）。形の理由は `docs/DECISIONS.ja.md` にあります。
`wrangler.jsonc` は Cloudflare Workers 用の設定の下書きで、既定では何も公開されません。

## AI から引く (MCP)

読み取り専用の MCP サーバが入っています。画面をなぞる代わりに AI アシスタントが部品を引けます：

```sh
npm run mcp   # stdio サーバ: list_parts, search_parts, get_part, get_bom
```

「SEN-CO2 はどこにあって、状態は？」と聞けば、画面と同じ API から答えます。変更はできません。

<details>
<summary><strong>作り</strong></summary>

- `src/` — Vue 3 の画面です（検索、部品カード、状態を進める、
  子部品1段、系譜マップ、棚の立面図、見本を戻す）
- `server/app.ts` — Hono の API です。動かす場所に依りません
- `server/index.ts` — 手元用の入口です（Node、組み立てた画面も出します）
- `server/worker.ts` — Cloudflare Workers 用の入口です（同じ API です）
- `server/data.ts` — 作り話の部品と子部品の表です
- `test/` — API とフロント側の考え方のテストです（`npm test`、Node 標準の道具）。ブラウザで通しで確かめる20本は `npm run test:ui`（Playwright）です

| 入口 | すること |
| --- | --- |
| `GET /api/parts?q=` | コードか名前で部品を探します |
| `GET /api/parts/:code` | 部品カードを1枚出します |
| `POST /api/parts/:code/retreat` | 状態を1つ戻します（ドロワーだけ、押し間違い用） |
| `POST /api/parts/:code/advance` | 状態を1段進めます |
| `POST /api/parts/:code/qty` | 在庫数を増減します |
| `POST /api/parts/:code/location` | 置き場所（段・区画・高さ）を設定します |
| `GET /api/relations` | BOM の辺を全部、平らに出します（keifu 一家の形） |
| `POST /api/reset` | 見本を最初の状態に戻します |
| `GET /api/bom/:code` | 親と、その子部品を出します |
| `POST /api/import` | 送られた行で棚を入れ替えます（JSON） |

画面からは JSON / CSV / XLSX の書き出しと読み込みができます。

日本語・English・Italiano の3言語で、ローカル設定はブラウザの中だけに残ります（ログインはありません）。

読み込みの見本は `samples/` にあり、読み込むと棚が入れ替わるので、差分確認を安全に試せます。

**小ささの数字：** 実行時の依存は3つだけ（Vue、Hono、@hono/node-server）。ビルド後の画面は JavaScript 約131 KB（gzip で約47 KB）と CSS 約22 KB です。テストは Node 標準のテストランナーで回し、テスト用の枠組みには依存していません。

</details>

## アクセシビリティ

- 状態を色だけで伝えません。色の点には必ず言葉が添えてあります。
- 棚全体がキーボードで操作できます。
- ダイアログは閉じるまで焦点を中へ保ち、Esc は1枚ずつ閉じます。
- 本文のコントラストは実測値です。色調3種で墨 15.6:1、紺 15.0:1、苔 15.3:1 です。
- 動きは `prefers-reduced-motion` に従います。

## あえて入れていないもの

- アカウント、ログイン、権限 — サービスではなく見本だからです。
- 価格、発注、伝票、在庫の取引記録。在庫数はカードの数字で、台帳ではありません。
- バーコードや QR の読み取り、写真検索、計測の道具。
- 仕入先やマーケットプレイスとの接続。

これらは「まだ無い機能」ではありません。本体の側にあるもので、外しておくことが、この棚を一息で読める大きさに保っています。

## 制限

状態はメモリの中だけにあります。サーバを再起動すると最初に戻り、Cloudflare Workers では実行の単位ごとに分かれて、入れ替わりの時に戻ることがあります。

ログインの仕組みもデータベースも無く、書き込む入口は開いています。誰でも試して、戻せるようにするためです。仕事見本としてはこの大きさで足りますが、元になった本格版のデータの持ち方とは違います。

## ライセンス

- MIT [LICENSE](LICENSE) | [CONTRIBUTING.md](CONTRIBUTING.md) 
