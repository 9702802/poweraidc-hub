# poweraidc-hub

PE.LAB (Power Electronics Lab) — power electronics × AI data center engineering hub.

> Site name is **PE.LAB** (renamed from PowerAIDC Hub on 2026-12-11). The repo, Cloudflare Pages project and domain keep the `poweraidc-hub` name. Brand assets live in `public/brand/`.

規格見 [SPEC.md](SPEC.md)。

```bash
npm install
npx vitest run                    # 計算器驗收測試 + 驗證器測試
npx tsx scripts/validate/validate-content.ts --offline   # 驗證每日內容（不檢查網址）
npm run fingerprint -- src/content/daily/<item>.md data/snapshots/<hash>.txt
```

`src/lib/` 的計算器目前是 stub，`tests/calc/` 是它們的規格；實作完成前這些測試會失敗。

首頁「本週焦點趨勢」由 dot 編輯 src/data/weekly.json，一筆含 title、source（公開來源 HTTPS URL）、start 與 end（台北日期 YYYY-MM-DD，含首尾），metric 可省略。數字請附 IC 原廠公開資料；產學趨勢可直接以標題呈現。建置時僅列出有效期間內的項目，空陣列會隱藏整區。

## Dot 自動抓資料、自動更新（`scripts/collect/`）

每天 14:00（台北）`daily.yml` 的 collect job 會跑 `scripts/collect/collect.ts`：

1. 讀 `scripts/collect/sources.yml`（只收**原廠／標準組織官方**來源，媒體轉寫不收），抓 RSS/Atom，取最近 `lookbackDays` 天、還沒發布過的文章。
2. 抓文章頁面 → 轉純文字 → 存成快照 `data/snapshots/<sha256>.txt`。最後網址必須在該來源的 `allowHosts` 內。
3. 把快照交給 Dot（模型由 `DOT_MODEL` 指定）寫成一則 `src/content/daily/*.md`。Dot 也可以判斷「不值得發」而略過。
4. 先在本地用驗證器檢查；數字不在快照裡等問題會退回給 Dot 重寫一次，還不過就丟掉。
5. 之後照原本流程：publish job 再用獨立驗證器（含線上網址檢查）→ build → deploy → 讀回 → commit。

被擋的來源（401/403/429、Cloudflare 驗證頁、逾時）**只記錄、跳過，不會讓整個 run 失敗**，會出現在 Job Summary 和 `run-status.json` 的 `sourcesBlocked`。ERCOT 已在 `sources.yml` 停用。沒有快照就不發布。

開關（GitHub → Settings → Secrets and variables → Actions）：

| 名稱 | 種類 | 說明 |
|---|---|---|
| `DOT_MODE` | Variable | `off`（預設，什麼都不做）/ `dry-run`（只產生預覽 artifact `dot-dry-run-preview`，不上線）/ `publish`（驗證通過就自動上線） |
| `DOT_MODEL` | Variable | Dot 使用的模型 ID |
| `OPENAI_API_KEY` | Secret | 只給 collect job（唯讀、沒有 Cloudflare secrets） |
| `DOT_API_BASE` | Variable | 選填，預設 `https://api.openai.com/v1` |

本機試跑（不會上線）：`DOT_MODE=dry-run DOT_DRYRUN_DIR=/tmp/dot OPENAI_API_KEY=… DOT_MODEL=… npx tsx scripts/collect/collect.ts --report /tmp/dot/report.json`

## 繁中 / English（`public/i18n/`）

- 網站原文是繁體中文。訪客第一次來時依瀏覽器語言決定：`zh-*` → 繁中，其他 → English；右上角「繁中 / EN」按鈕可切換，選擇會記住（localStorage `pelab-lang`）。網址加 `?lang=en` 或 `?lang=zh` 可直接指定。
- 英文是瀏覽器端依字典 `public/i18n/en.js` 替換畫面文字（包含首頁 app 動態產生的文字與 canvas 標籤），不改動原始檔。字典沒涵蓋的句子保持中文，不會半中半英。
- Dot 的每日快訊內文、標題與摘要有指紋驗證，用 `data-no-i18n` 排除，英文模式下仍顯示中文原文並加註說明。
- 匯入新版首頁後執行 `npm run i18n:check`，會列出還沒有英文的中文字串，補進 `en.js` 即可。
