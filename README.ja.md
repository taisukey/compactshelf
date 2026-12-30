<p align="center">
  <img src="public/logo.svg" width="64" height="64" alt="compactshelf のロゴ" />
</p>

<h1 align="center">compactshelf</h1>

<p align="center">
  <strong>Cloudflare Workers で動く小さな部品棚 — Vue 3 + Hono + 読み取り専用の MCP サーバ。</strong>
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>日本語</strong> · <a href="CONTRIBUTING.md">貢献の手引き</a> · <a href="SUPPORT.md">サポート</a> · <a href="https://studiotico.com/">studiotico.com</a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="ライセンス: MIT" /></a>
  <a href="https://github.com/taisukey/compactshelf/actions/workflows/ci.yml"><img src="https://github.com/taisukey/compactshelf/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://github.com/taisukey/compactshelf/actions/workflows/codeql.yml"><img src="https://github.com/taisukey/compactshelf/actions/workflows/codeql.yml/badge.svg" alt="CodeQL" /></a>
</p>

<p align="center">
  <a href="https://shelf.studiotico.com"><img src="docs/demo-button.svg" alt="compactshelf をブラウザで試す" /></a>
</p>

---

動かして、読めて、AI にも聞ける、小さな部品棚です。架空の IoT 部品について、どこに置いてあるか・どの状態か・どれとどれが親子かを、画面と API と読み取り専用の MCP が、1つの棚を共有して扱います。

Studio Tico の**仕事見本**です。全体が一度に読める小ささで作ってあります。

**データはすべて見本です。** 見本の部品は一般的な IoT 部品で、ゲートウェイとセンサーノード、その中身のモジュールです。実在のお客さん、仕入れ先、カタログのデータは入っていません。Studio Tico の作り方を見たい方も、自分の棚の出発点にしたい方も、このリポジトリをクローンして試せます。

部品コード、または品名で探し、状態と置き場所を確認してから次へ進め、子部品を1段目まで見られます。

**まず見てほしい所：** GWY-100 のカードを開いてみてください。状態・置き場所・系譜1段が、右のドロワー1枚に集まっています。一覧の上の「系譜（系図）マップ」ボタンで現れ、隣の「棚の立面図」で棚が正面からひと目で見られます。

![compactshelf の画面](docs/screenshot-jp.png)

Issue や Pull Request などの対応は**できる範囲で**行います。

## できること

- **最初の画面で状態が分かります** — 止まっているもの、出せるもの、誰が検品中か、どの親子が揃っていないかまで、一目で伝わります。
- **検索と状態の流れ** — コードや名前で探し、受入待ち → 検品中 → 棚入れ済み → 出庫可 へ進めます（押し間違い用に1つ戻すのもあります）。
- **カードと表** — 同じ棚の2つの顔。表は並べ替えができ、選んだ分をまとめて進めたり書き出したりできます。
- **棚の立面図** — 棚を正面から段ごとに。チップを選ぶと、その部品のドロワーが開きます。
- **系譜マップ** — BOM の家族全体を小さな木で（[keifu](https://github.com/taisukey/keifu) 一家の形）。
- **読み込みと書き出し** — JSON / CSV / XLSX の両方向。棚を入れ替える前に、差分の確認が出ます。
- **AI から引けます** — 読み取り専用の MCP サーバ。公開デモでは画面と1つの棚を共有します。
- **操作履歴** — 事実として残し、表示中の言語で描き直します。
- **ローカル設定だけ** — 名前、色調、角丸はブラウザの中だけ。ログインはありません。
- **3言語** — 日本語・English・Italiano。

## 技術の構成

| 層 | 使っているもの |
| --- | --- |
| 画面 | [Vue 3](https://vuejs.org/) + [Vite](https://vite.dev/)（SPA、Nuxt なし） |
| 言語 | [TypeScript](https://www.typescriptlang.org/) |
| API | [Hono](https://hono.dev/) |
| 実行環境 | 手元は Node ≥ 22.18、[Cloudflare Workers](https://workers.cloudflare.com/) 用の入口も同梱 |
| テスト | Node 標準のテストランナー、[Playwright](https://playwright.dev/) |
| データ | メモリの中だけ（意図して）。部品はすべて架空の見本 |

**小ささの数字：** 実行時の依存は3つだけ（Vue、Hono、@hono/node-server）。ビルド後の画面は JavaScript 約137 KB（gzip で約49 KB）と CSS 約23 KB です。テストは Node 標準のテストランナーで回し、テスト用の枠組みには依存していません。`npm audit` の結果は脆弱性 0 件で、依存の全リストは SBOM（CycloneDX 形式、このリポジトリの `sbom.json`）として同梱しています。

## 手元で動かす

前提：[Node.js](https://nodejs.org/) ≥ 22.18。

```sh
npm install
npm run build   # Vue の画面を dist/ へ組み立てる
npm start       # API と画面を http://localhost:8787 で開く
```

サーバは TypeScript のソースをそのまま実行します。Node ≥ 22.18 は
.ts をそのまま動かせるので、サーバ側のビルドはありません。
`npm start` は `dist/` の中身を出すので、先に `npm run build` が
必要です。取りたて直後でこれを飛ばすと、API は応えますが画面は
404 になります。

開発中は、API と Vite を並べて動かせます。

```sh
npm run api     # 1つ目のターミナル：API（8787番）
npm run dev     # 2つ目のターミナル：Vite（/api を中継）
```

印は `public/logo.svg` です（`docs/branding.md` を見てください）。形の理由は `docs/DECISIONS.ja.md` にあります。
`wrangler.jsonc` は Cloudflare Workers 用の設定で、ライブデモ（[shelf.studiotico.com](https://shelf.studiotico.com)、見本データのみ・ログインなし）で使っています。

## 構成

```
compactshelf/
├── src/            Vue 3 の画面（App.vue、components/、io.ts、keifu.ts、webmcp.ts、style.css）
├── server/
│   ├── app.ts      Hono の API。動かす場所に依りません
│   ├── index.ts    手元用の入口（Node、組み立てた画面も出します）
│   ├── worker.ts   Workers 用の入口（Durable Object 1つが棚を持つ）
│   ├── data.ts     作り話の部品と子部品の表
│   ├── mcp.ts      読み取り専用の MCP サーバ（stdio）
│   └── cli.ts      ターミナルの顔（npm run shelf）
├── test/           API・フロント・MCP・デモモードのテストと、ブラウザの通し
├── samples/        読み込みの見本（CSV / JSON）
└── docs/           ブランド、設計判断、スクリーンショット
```

読み込みの見本は `samples/` にあり、読み込むと棚が入れ替わるので、差分確認を安全に試せます。

## コマンド

| コマンド | すること |
| --- | --- |
| `npm start` | API と組み立て済みの画面を開く |
| `npm run dev` | Vite の開発サーバ（横で `npm run api`） |
| `npm run build` | 画面を `dist/` へ組み立てる |
| `npm test` | API・フロント・MCP・デモモードのテスト |
| `npm run test:ui` | ブラウザの通し（Playwright） |
| `npm run typecheck` | 画面とサーバの型検査 |
| `npm run mcp` | 読み取り専用の MCP サーバを起動 |
| `npm run shelf -- list` | ターミナルから棚を見る（下記） |

CI は push のたびに、型検査、テスト、ブラウザの通し、ビルドを回します。

## コマンドライン

同じ棚にはターミナルの顔もあります。サーバが動いている間
（`npm start`）、CLI は画面が見ている棚をそのまま読み書きします：

```
npm run shelf -- list            # 棚の全部
npm run shelf -- show GWY-100    # 1件と、その親と子
npm run shelf -- bom GWY-100     # キットの中身
npm run shelf -- advance ANT-240 # 状態を次へ進める
npm run shelf -- qty ANT-240 +5  # 在庫を動かす
```

| コマンド | すること |
| --- | --- |
| `list` | 全ての部品：コード、名前、状態、置き場所、在庫数 |
| `show <コード>` | 1件の詳細：状態、置き場所、メモ、親と子 |
| `bom <コード>` | その部品の子と、親1つに要る個数 |
| `search <語>` | コード・名前・置き場所にその語を含む部品 |
| `advance <コード>` | 状態を1段進める |
| `retreat <コード>` | 状態を1段戻す |
| `qty <コード> <差分>` | 在庫数を整数の差分で動かす（例：`+5`、`-2`） |

書き込みは、その部品の今の状態と在庫数を添えて送ります。画面と
同じ約束で、先に誰かが動かしていたら競合として止まり、何も
変わりません。`--url` で別の棚にも向けられます（公開デモの例：
`node server/cli.ts --url https://shelf.studiotico.com list`）。

## API

| 入口 | すること |
| --- | --- |
| `GET /api/parts?q=` | コードか名前で部品を探します |
| `GET /api/parts/:code` | 部品カードを1枚出します |
| `POST /api/parts/:code/advance` | 状態を1段進めます |
| `POST /api/parts/:code/retreat` | 状態を1つ戻します（ドロワーだけ、押し間違い用） |
| `POST /api/parts/:code/qty` | 在庫数を増減します |
| `POST /api/parts/:code/location` | 置き場所（段・区画・高さ）を設定します |
| `GET /api/bom/:code` | 親と、その子部品を出します |
| `GET /api/relations` | BOM の辺を全部、平らに出します（keifu 一家の形） |
| `POST /api/import` | 送られた行で棚を入れ替えます（JSON）。`relations` 配列を付けると BOM の関係も入れ替わります |
| `POST /api/reset` | 見本を最初の状態に戻します |
| `POST /mcp` | 読み取り専用の MCP の道具を HTTP で（同じ棚） |

エラーは1つの形に揃えています。`{ error }` が常に入り、特定の部品についてのエラーには `code` が、呼び手の見ていた行が古かった場合（409 と在庫の上限）には `part`（今の行そのもの）が付くので、応答だけで同期し直せます。

## AI から引く (MCP)

読み取り専用の MCP サーバが入っています。画面をなぞる代わりに AI アシスタントが部品を引けます：

```sh
npm run mcp   # stdio サーバ: list_parts, search_parts, get_part, get_bom
```

「SEN-CO2 はどこにあって、状態は？」と聞けば、棚そのものから答えます。変更はできません（書き込みの道具自体がありません）。

つなぎ方は2つあり、道具は同じ4つです：

- **公開デモへ HTTP で** — デモの棚が `https://shelf.studiotico.com/mcp` で MCP に答えます。状態は Durable Object 1つが持つので、AI と画面が同じ棚を共有します。画面で状態を進めれば、AI にも新しい状態が見えます。

```json
{ "mcpServers": { "compactshelf": { "type": "http", "url": "https://shelf.studiotico.com/mcp" } } }
```

- **手元のコピーへ stdio で** — このリポジトリの `.mcp.json` にあります：

```json
{ "mcpServers": { "compactshelf": { "command": "node", "args": ["server/mcp.ts"] } } }
```

パスは相対指定です。クライアントはリポジトリの直下から起動してください。stdio 版が読むのはこのリポジトリの見本データなので、別に動かした棚の変更は伝わりません。

実走の1往復（2026-12-20 に記録）：「SEN-CO2」を `search_parts` で引くと、棚 C-02、段 2、区画 2、状態は棚入れ済み、在庫 32 と返りました。画面の答えと同じです。

**ブラウザの中で WebMCP として（実験的）** — ページは、ブラウザが `document.modelContext` を備えている場合に、同じ読み取り専用の4つの道具をそちらへも登録します。WebMCP は W3C のコミュニティ・グループの草案で、まだ標準ではありません。Chrome と Edge では origin trial として動いています。ブラウザ側の AI エージェントは、来訪者自身のセッションの中で、画面が見せている状態のまま、ページ経由で棚を読めます。API が無いブラウザでは何も変わりません（段階的な強化で、道具はサーバ側と同じく読み取り専用です）。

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

状態はメモリの中だけにあり、データベースはありません。公開デモでは Durable Object 1つが棚を持ち、来た人全員と MCP が同じ状態を共有します。保持はそのオブジェクトのメモリの中だけで、再起動で見本に戻ります。デモは自己回復もします。最初の変更から30分たつと（あとの変更で延びることはありません）、オブジェクトが見本の棚へ静かに戻すので、来た人が動かした棚がそのまま残り続けることはありません。手元のサーバも再起動で最初に戻ります。

BOM の関係は、見本では `server/data.ts` に初期値がありますが、データとして扱います。JSON の読み込みでは `relations` 配列（`{parent, child, qty}`）を一緒に渡せて、関係ごと入れ替わります。JSON の書き出しにも関係が入るので、棚の家族は往復で保たれます。CSV と XLSX が運ぶのは部品の行だけで、`relations` の無い読み込みでは関係はそのまま残ります。

ログインの仕組みは無く、書き込む入口は開いています。誰でも試せるようにするためです。公開デモでは2つだけ例外があります。棚ごとファイルで入れ替える「読み込み」と「最初に戻す」は止めています（どちらも手元のコピーでは使えます）。仕事見本としてはこの大きさで足りますが、元になった本格版のデータの持ち方とは違います。

## ライセンス

- MIT [LICENSE](LICENSE) | [CONTRIBUTING.md](CONTRIBUTING.md)
- 保守は [Studio Tico](https://studiotico.com/) が行っています
