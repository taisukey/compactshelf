# Workers 実走の記録（手元の実行で、デプロイではない）

2026-12-20 に記録。タグラインの裏付けとして、Workers 用の入口
（`server/worker.ts`）を本物の Workers 実行環境で1回だけ手元で
動かした記録です。デプロイはしていません（`wrangler dev`）。

- 道具：wrangler 4.176.0（`npx wrangler dev --port 8977`）
- 設定：コミット済みの `wrangler.jsonc`（入口 `server/worker.ts`、
  静的ファイルは `dist/`）

結果：

- `GET /api/parts` → 200。見本の棚ぜんぶ（12件）と状態の表が
  Workers の実行環境から返った
- `GET /` → 200。組み立て済みの画面が静的ファイルとして返った

状態は実行の単位ごとのメモリのままです（README の「制限」の
とおり）。デプロイ自体は別の判断で、まだしていません。
