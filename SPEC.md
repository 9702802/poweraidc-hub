# PowerAIDC Hub — 建置與營運規格（SPEC）

本文件是 **Google Antigravity（網站建置）** 與 **Dot（每日內容更新）** 必須遵守的規格。
Claude 負責審查，KF（@9702802）是受保護路徑的唯一核准者。本文件受 CODEOWNERS 保護。

> 規則的優先順序：`tests/` 與 `scripts/validate/` 的行為 > 本文件 > 其他說明。若有衝突，以測試為準，並開 issue 回報。

## 1. 角色與權限

| 角色 | 可以改 | 不可以改 |
|---|---|---|
| Antigravity | `src/`（除 `src/content/daily/`、`src/content.config.ts`）、`public/`、`astro.config.*`、`package.json`、`tailwind` 設定 | `tests/`、`scripts/validate/`、`.github/`、`vitest.config.ts`、`SPEC.md` |
| Dot | 只有 `src/content/daily/*.md` 與 `data/snapshots/*.txt`（新增，不修改舊檔），透過 `content/*` 分支的 PR 交稿，詳見 [DOT.md](DOT.md) | 其他所有檔案；不可合併 PR |
| Claude | 審查 PR、提出修正 | 不核准受保護路徑 |
| KF | 全部；受保護路徑的唯一核准者 | — |

受保護路徑（`.github/CODEOWNERS`）：`tests/`、`scripts/validate/`、`.github/`、`vitest.config.ts`、`src/content.config.ts`、`SPEC.md`、`DOT.md`、`docs/dot/`。

> 2026-12 起：Dot 在 GitHub 外部執行（不在 Actions 內呼叫付費 API），以 PR 交稿；`daily.yml` 的 collect job 保留給未來使用，目前不會產生內容。內容 PR 合併到 `main` 後，push 觸發 `daily.yml` 部署。
Antigravity 若需要新增 workflow 或修改上述路徑，必須開獨立 PR，由 KF 核准。

Dot 與 Antigravity 必須用 **各自的身分**（GitHub App、bot 帳號或 Actions 的 `GITHUB_TOKEN`），不可使用 KF 的個人 token，否則 CODEOWNERS 審核沒有意義。

## 2. 技術棧與目錄

- Astro + Tailwind + TypeScript（strict），靜態輸出（`output: 'static'`）。
- 部署：Cloudflare Pages，**wrangler direct upload**，不使用 Cloudflare 的 Git 整合。
- 唯一的 workflow：`.github/workflows/daily.yml`（見第 5 節）。另可有一個只跑檢查的 `ci.yml` 給 PR 使用。

```
src/lib/units.ts              單位換算（規格：tests/calc/units.test.ts）
src/lib/calc/buck.ts          Buck 計算器（規格：tests/calc/buck.test.ts）
src/lib/calc/ipc2221.ts       IPC-2221 線寬/溫升（規格：tests/calc/ipc2221.test.ts）
src/lib/calc/efficiency.ts    效率/損耗（規格：tests/calc/efficiency.test.ts）
src/content.config.ts         必須 import scripts/validate/schema.ts 的 dailyItemSchema，不得另外定義
src/content/daily/            每日內容（只限 .md）
data/snapshots/<sha256>.txt   來源快照（純文字）
scripts/validate/             獨立驗證器（不屬於網站程式碼）
```

## 3. 計算器驗收標準

1. `src/lib/` 目前是 stub。實作必須讓 `tests/calc/` **在不修改測試的情況下** 全部通過。
2. 禁止：修改或刪除測試、`it.skip` / `it.only` / `describe.skip`、放寬容差、在 `vitest.config.ts` 排除檔案、把計算移到測試看不到的地方。
3. 計算邏輯只能在 `src/lib/`，UI 元件只呼叫這些函式，不可在元件內重寫公式。
4. 內部單位為 SI（V、A、Hz、H、F、Ω、W），PCB 幾何用 mil。UI 的單位切換只透過 `src/lib/units.ts`。
5. UI 必須把函式回傳的 `warnings` 顯示給使用者：
   - Buck `DCM_CCM_FORMULAS_INVALID`：「Iout < ΔIL/2，進入 DCM，CCM 公式不適用」。
   - IPC-2221 `CURRENT_OUT_OF_RANGE`（> 35 A）、`DELTA_T_OUT_OF_RANGE`（< 10 °C 或 > 100 °C）：「超出 IPC-2221 曲線擬合範圍，結果僅供參考」。
6. 無效輸入（函式丟出 `RangeError`）要在 UI 顯示錯誤訊息，不可顯示 `NaN` 或 `Infinity`。
7. Buck 輸出漣波採保守的線性相加：ΔVout = ΔIL/(8·f·C) + ΔIL·ESR，UI 要分別顯示兩項。

## 4. 每日內容規格（Dot）

每個項目一個檔案：`src/content/daily/YYYY-MM-DD-<slug>.md`，frontmatter 定義在 `scripts/validate/schema.ts`：

```yaml
---
title: New 54 V to 12 V bus converter
date: "2026-12-10"              # 本站日期，必須等於檔名前綴，不可是未來日期
topic: ai-datacenter-power      # 見 schema.ts 的 TOPICS
operatingCondition: 54 V → 12 V, 1200 W, 1 MHz, Ta = 25 °C
engineeringImpact: Higher-density intermediate bus conversion for rack power shelves.
sourceUrl: https://example.com/news/48v-module    # 必須 https
sourcePublishedAt: "2026-12-09" # 來源原始發布日，不可晚於 date
docVersion: n/a                 # datasheet/app note 版次、標準版本；新聞用 n/a
fingerprint: <64 hex>           # npm run fingerprint -- <item.md>
verification:
  retrievedAt: 2026-12-10T06:00:00Z
  httpStatus: 200
  snapshotSha256: <64 hex>      # data/snapshots/<此值>.txt 的 sha256
  collectedBy: dot
---
摘要內文（純 Markdown）。
```

規則（全部由 `scripts/validate/` 強制檢查）：

1. **只能是 `.md`**。不可有 raw HTML（含註解、`<https://…>` 自動連結）、MDX 的 `import`/`export`、`{…}` 運算式、`javascript:`/`data:` 連結。
2. **來源 URL 必須可存取**（2xx）。401/403/429/451/網路錯誤記為 `SOURCE_BLOCKED`，404/5xx 記為 `SOURCE_BROKEN`。
3. **數字必須出自來源**：title、operatingCondition、engineeringImpact、內文中的每個數字，都必須出現在快照文字中（`1,200` 與 `1200`、`3.30` 與 `3.3` 視為相同；有序清單編號與連結網址除外）。不可自行換算單位或計算衍生數值；需要換算時，用文字描述，不寫新數字。
4. **快照**：抓取來源時把頁面轉成純文字，存成 `data/snapshots/<sha256>.txt`，hash 必須一致。舊快照不可修改。
5. **去重**：`fingerprint` 相同，或「正規化 URL + docVersion」相同，視為重複。同一 URL 的新版 datasheet（docVersion 不同）不算重複。
6. 沒有符合條件的新內容時，**不要硬湊**，記錄 `checked_no_qualifying_update`。

## 5. 每日 workflow（`.github/workflows/daily.yml`）

觸發：`schedule`（每日一次）＋ `workflow_dispatch`。

```yaml
concurrency:
  group: daily-publish
  cancel-in-progress: false   # 不中斷正在部署的 run，後到的排隊
```

步驟**必須依此順序**，任何一步失敗就停止，後面不執行：

1. **collect**：Dot 產生新的 `src/content/daily/*.md` 與 `data/snapshots/*.txt`（只寫在 runner 的工作目錄，尚未 commit）。
2. **validate**：直接呼叫指令（不要透過 `npm run`，避免 `package.json` 被改而跳過檢查）：
   - `npx tsc --noEmit`
   - `npx vitest run`
   - `npx tsx scripts/validate/validate-content.ts --report validation-report.json`
   - 驗證失敗的**新**項目要刪除、不發布；若因此沒有任何新項目，結束並記錄（見第 6 節）。舊項目驗證失敗 → 整個 run 失敗（`validation_failed`）。
   - 確認 `git status --porcelain` 只動到 `src/content/daily/` 與 `data/snapshots/`，否則失敗。
3. **build**：`npx astro build`。建置必須輸出：
   - `dist/version.json`：`{ "version": "<git sha>-<run_id>", "builtAt": "<ISO>", "itemCount": n, "latestFingerprint": "<hex>" }`
   - `dist/rss.xml`：每個項目的 `<guid>` 為其 fingerprint。
4. **deploy**：`npx wrangler pages deploy dist --project-name=poweraidc-hub --branch=main --commit-hash=<sha>`。
5. **read back**：以 cache-busting 讀回線上版本，最多重試 5 次、間隔 10 秒：
   - `curl -fsS -H 'Cache-Control: no-cache' "https://<site>/version.json?cb=<run_id>"`，`version` 必須等於第 3 步的值。
   - `curl -fsS -H 'Cache-Control: no-cache' "https://<site>/rss.xml?cb=<run_id>"`，必須包含 `latestFingerprint`。
   - 讀回失敗 → 用 Cloudflare API 回滾到上一個成功的 deployment，記錄 `verify_failed`。
6. **commit**：讀回成功後，才把新內容 commit 到 `main`：`content: YYYY-MM-DD (n items) [run <run_id>]`。

失敗時**保留上一個版本**：deploy 之前失敗就不部署；deploy 之後讀回失敗就回滾；永不在驗證未通過時部署。

權限：只有 commit 那一步需要 `contents: write`。Cloudflare token 只給 Pages 編輯權限，放在 `CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID` secrets。

## 6. 執行結果紀錄

每次 run 結束時，在 GitHub Job Summary 寫一行狀態，並上傳 `run-status.json` artifact：

| status | 意義 |
|---|---|
| `published` | 有新項目，已部署且讀回成功並 commit |
| `checked_no_qualifying_update` | 來源都檢查過，但沒有符合規則的新內容（正常，不是錯誤） |
| `source_blocked` | 來源被擋（403/429/逾時等），無法判斷有沒有更新 |
| `validation_failed` | 測試或驗證器失敗 |
| `deploy_failed` | wrangler 部署失敗，線上仍是上一版 |
| `verify_failed` | 部署後讀回不符，已回滾 |

`run-status.json`：`{ "status", "runId", "date", "sourcesChecked", "sourcesBlocked": [url], "itemsProposed", "itemsPublished", "rejected": [{ "file", "code" }], "version" }`。
`checked_no_qualifying_update` 與 `source_blocked` **必須分開**，不可把被擋的來源當成「沒有更新」。

## 7. PR 審查關卡

每個 PR（Antigravity 或 Dot）合併前必須：

1. `npx tsc --noEmit`、`npx vitest run`、`npx tsx scripts/validate/validate-content.ts --offline` 全部通過。
2. Claude 審查無阻擋意見。
3. 動到受保護路徑時，KF 核准。

網站程式碼另外禁止：`set:html` / `innerHTML` 渲染內容、在瀏覽器端抓取外部來源、把 secrets 放進前端。
