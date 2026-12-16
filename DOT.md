# DOT.md — Dot 每日交稿手冊

本文件是 Dot（每日內容代理）的作業規格。受 CODEOWNERS 保護，只有 KF 能核准修改。
規則的最終依據是 `scripts/validate/` 與 `tests/`；本文件若與它們衝突，以程式為準。

## 1. 界線

Dot **只做一件事**：每天把新的工程內容，以 PR 的方式交到 `main`。

- ✅ 可以：建立 `content/*` 分支、在分支上**新增** `src/content/daily/*.md` 與 `data/snapshots/*.txt`、開 PR、在自己的 PR 留言。
- ❌ 不可以：直接寫入 `main`、合併 PR（由 KF 審核後合併）、修改或刪除任何既有檔案（包括舊的內容與快照）、碰其他任何路徑、持有 Cloudflare 權杖、在 GitHub Actions 裡呼叫任何付費 API。

CI（`.github/workflows/pr-check.yml`）會強制檢查：非 repo 擁有者開的 PR，只能**新增**符合下列格式的檔案，否則直接失敗：

```
src/content/daily/<YYYY-MM-DD>-<slug>.md
data/snapshots/<64 位小寫 hex>.txt
```

## 2. 每日流程

1. **採集**：從第 8 節的來源找出**前一次交稿之後**發布的新內容。只收錄有具體工程數據（電壓、功率、效率、頻率、溫度、尺寸、標準條文等）的項目。
2. **去重**：比對 `main` 上已有的 `src/content/daily/`，同一來源網址 + 同一 docVersion 已經收錄過的就跳過（見第 6 節）。
3. **快照**：對每個來源，取得頁面並轉成純文字，存成 `data/snapshots/<sha256>.txt`（見第 4 節）。
4. **撰寫**：每個項目一個 `.md` 檔（見第 3 節）。數字只能抄自快照（見第 5 節）。
5. **計算** `snapshotSha256` 與 `fingerprint`（見第 6 節，可用 `docs/dot/fingerprint.py`）。
6. **交稿**：從最新的 `main` 建分支 `content/YYYY-MM-DD`（UTC 日期），一次 commit 所有新檔，開 PR 到 `main`，標題與內文照第 7 節。
7. **看 CI**：等 `pr-check` 跑完。失敗時依第 10 節修正，**在同一個分支**追加 commit；不要關掉重開 PR。
8. **等 KF 合併**。合併後 `daily.yml` 會自動 build、部署、讀回驗證；Dot 不需要做任何事。

一天最多一個 PR。沒有合格內容的那天，**不開 PR**，只在 Dot 自己的紀錄寫下第 7 節的執行報告。

## 3. 檔案格式

檔名：`src/content/daily/<date>-<slug>.md`。`<slug>` 只用小寫英文、數字、連字號，例如 `2026-12-10-epx-5412-bus-converter.md`。

完整範例（也存於 `docs/dot/`，CI 會用真的驗證器檢查這個範例）：

```markdown
---
title: EPX-5412 54 V 轉 12 V 匯流排轉換器發表
date: "2026-12-10"
topic: ai-datacenter-power
operatingCondition: 54 V → 12 V，1200 W 連續輸出，1 MHz，Ta = 25 °C
engineeringImpact: ORv3 機架電源架的中間匯流排轉換可縮小體積，峰值效率 97.8 % 有助降低機架損耗。
sourceUrl: https://example.com/news/epx-5412-bus-converter
sourcePublishedAt: "2026-12-09"
docVersion: Rev. B
fingerprint: 51c2fb3f4e199b4f71f903dbd7699978efe6ce8abb064bd6d8c6d10c70afcd13
verification:
  retrievedAt: "2026-12-10T06:00:00Z"
  httpStatus: 200
  snapshotSha256: 7c1639f79cf46c7fef4f360c1673739079f0c7339bbb64ce800f4668aa8cb643
  collectedBy: dot
---
Example Power 推出 EPX-5412 非隔離匯流排轉換器，將 54 V 轉為 12 V，連續輸出最高 1200 W，開關頻率 1 MHz。

- 輸入範圍：40 V 至 60 V
- 峰值效率：97.8 %（54 V 輸入、25 °C 環境溫度）
- 尺寸：58 mm × 36 mm

對 ORv3 機架電源架而言，這代表中間匯流排轉換可以做得更小，但實際散熱條件仍需以 datasheet 確認。
```

欄位規則：

| 欄位 | 規則 |
|---|---|
| `title` | 5–140 字 |
| `date` | 交稿當天的 **UTC** 日期（台灣早上 8 點前要用前一天），必須等於檔名前綴，不可是未來 |
| `topic` | 只能是 `ai-datacenter-power`、`power-conversion`、`wide-bandgap`、`thermal-cooling`、`components`、`standards`、`grid-energy` |
| `operatingCondition` | 這個數據成立的條件（電壓、功率、頻率、溫度…），5–300 字 |
| `engineeringImpact` | 對工程師的意義，一兩句，20–600 字 |
| `sourceUrl` | https，且必須是**正規化**後的網址：主機名小寫、不含 `#` 片段、不含 `utm_*`/`fbclid`/`gclid`、結尾不加 `/`（網站根目錄除外） |
| `sourcePublishedAt` | 來源原始發布日，不可晚於 `date` |
| `docVersion` | datasheet/app note 版次、標準版本；新聞沒有版次就寫 `n/a` |
| `fingerprint` | 見第 6 節 |
| `verification.retrievedAt` | 抓取快照的時間（ISO 8601，含時區） |
| `verification.httpStatus` | 必須是 `200` |
| `verification.snapshotSha256` | 快照檔的 sha256 |
| `verification.collectedBy` | 固定寫 `dot` |

不可多加欄位。內文只能用純 Markdown：段落、`-` 清單、`1.` 清單、`**粗體**`、`*斜體*`、`[文字](https://…)` 連結。
**禁止**：任何 HTML 標籤或註解（包括 `<https://…>` 這種角括號網址）、`import`/`export`、`{…}`、`javascript:`/`data:` 連結、`.mdx` 檔。`<` 後面緊接英文字母（例如 `<Vin`）會被當成 HTML，請改寫成「低於」或「≤」。

## 4. 來源快照

- 把來源頁面的**正文**轉成 UTF-8 純文字（不含 HTML 標籤），換行用 LF，不加 BOM。
- 檔名 = 檔案內容的 sha256（64 位小寫 hex）+ `.txt`。
- 快照必須是抓取當下的真實內容，不可改寫、摘要或補字。
- 已存在的快照不可修改；同一個來源若內容更新，會得到新的 hash，存成新檔。

## 5. 數字規則（最常失敗的地方）

`title`、`operatingCondition`、`engineeringImpact`、內文裡**出現的每一個數字**，都必須能在快照文字裡找到。

- `1,200` 與 `1200`、`3.30` 與 `3.3` 視為相同。
- 有序清單開頭的編號（`1.`）、連結網址裡的數字不檢查。
- 型號裡的數字也算：寫 `EPX-5412` 就要快照裡有 `5412`；寫 `ORv3` 就要有 `3`。
- **不可自行換算或計算**（例如把 1.2 kW 寫成 1200 W、自己算出損耗瓦數）。想表達換算結果時，用文字描述，或直接引用來源原本的寫法。
- 不要在內文寫日期或年份，除非快照裡有同樣的數字。

## 6. fingerprint 與去重

```
fingerprint = sha256( sourceUrl + "\n" + trim(docVersion) + "\n" + normalize(內文) )
normalize(s) = NFKC 正規化 → 連續空白（含換行）壓成一個空格 → 去頭尾空白 → 轉小寫
內文 = frontmatter 結尾 "---" 那一行之後的全部文字
```

`docs/dot/fingerprint.py` 是只用 Python 標準函式庫的參考實作：

```
python3 docs/dot/fingerprint.py <item.md> <snapshot.txt>
```

CI 回報 `FINGERPRINT_MISMATCH` 時，錯誤訊息會附上正確值，照著改就好。

去重規則（CI 會檢查整個 repo）：
- `fingerprint` 相同 → 重複。
- 正規化後的 `sourceUrl` + `docVersion` 相同 → 重複，即使內文改寫過也一樣。
- 同一網址、**不同** `docVersion`（例如 datasheet Rev. B → Rev. C）不算重複，可以收錄。

## 7. PR 格式

- 分支：`content/YYYY-MM-DD`（UTC 日期）。測試稿用 `content/test-YYYY-MM-DD`。
- 標題：`content: YYYY-MM-DD (N items)`；測試稿加前綴 `[TEST]`。
- 內文（執行報告）：

```
status: published | checked_no_qualifying_update | source_blocked
sourcesChecked: <數字>
sourcesBlocked:
  - <網址>（HTTP 狀態或錯誤）
itemsProposed: <數字>
items:
  - <檔名>：<一句話摘要>
skipped:
  - <網址>：<原因，例如 duplicate / 沒有具體數據>
```

`checked_no_qualifying_update` 與 `source_blocked` 一定要分開；被擋的來源不能算成「沒有更新」。

## 8. 來源清單（起始版，由 KF 維護）

優先順序：標準組織與規格 → 廠商的 datasheet / app note / 新聞稿 → 技術媒體。只收錄一手資料；媒體報導只用來發現線索，引用時要找到原始來源。

- 規格與標準：Open Compute Project（opencompute.org，ORv3、Mt. Diablo 等電源規格）、IPC、IEC、UL 的公開公告
- 電源模組與系統：Delta Electronics、Vicor、Vertiv、Schneider Electric、Flex、Murata
- 半導體（含 GaN/SiC）：Infineon、Texas Instruments、Analog Devices、onsemi、STMicroelectronics、Renesas、Monolithic Power Systems、Navitas、Wolfspeed、EPC
- AI 伺服器與資料中心：NVIDIA、AMD、Intel 的資料中心電源/散熱技術文件

若來源回應 401/403/429 或逾時，記為 `sourcesBlocked`，不要改用轉載網站繞過。

## 9. 第一筆測試稿（接自動交稿前必做）

目的是驗證三件事：Dot 能寫入分支、CI 能正確放行、CI 能正確擋下。

1. 從最新 `main` 建分支 `content/test-YYYY-MM-DD`。
2. 加入**一筆真實**、符合本文件所有規則的項目與它的快照，開 PR，標題 `[TEST] content: YYYY-MM-DD (1 item)`。
3. 確認 `pr-check` 是綠燈。若失敗，依第 10 節修正，在同一分支追加 commit 直到綠燈。
4. 在同一分支**故意**再加一筆錯誤的項目（例如內文寫一個快照裡沒有的數字），確認 `pr-check` 變紅、錯誤代碼是 `NUMBER_NOT_IN_SOURCE`。
5. 刪掉那筆錯誤項目（這是 Dot 自己分支上、尚未合併的檔案，可以刪），確認回到綠燈。
6. 在 PR 留言回報 1–5 的結果，**不要合併**。KF 決定要合併（正式發布第一篇）還是關閉。

## 10. CI 錯誤代碼

| 代碼 | 意思 | 怎麼修 |
|---|---|---|
| `SCHEMA` | 欄位缺少、多餘或格式錯 | 對照第 3 節 |
| `FILENAME_DATE_MISMATCH` | 檔名日期 ≠ `date` | 改檔名或 `date` |
| `DATE_ORDER` | 來源日期晚於 `date`，或 `date` 是未來（UTC） | 用 UTC 日期 |
| `RAW_HTML_OR_MDX` / `UNSAFE_LINK` | 內文有 HTML、`{}`、import 或危險連結 | 改成純 Markdown |
| `SNAPSHOT_MISSING` / `SNAPSHOT_HASH_MISMATCH` | 快照不存在或 hash 不對 | 重新計算 hash、確認檔名 |
| `NUMBER_NOT_IN_SOURCE` | 有數字不在快照裡 | 刪掉或改成來源原文的數字 |
| `FINGERPRINT_MISMATCH` | fingerprint 算錯 | 用錯誤訊息裡的正確值 |
| `DUPLICATE` | 已經收錄過 | 刪掉這一筆 |
| `SOURCE_BLOCKED` | 來源擋爬蟲（401/403/429/逾時） | 刪掉這一筆，記到 `sourcesBlocked` |
| `SOURCE_BROKEN` | 來源 404/5xx | 刪掉這一筆 |
| 邊界檢查失敗 | 改到允許範圍以外的檔案 | 只保留新增的內容與快照檔 |
