# PE.LAB 快訊候選版

## 離線重跑

從專案根目錄使用 Node 22 以上及已安裝的鎖檔相依套件。下列指令不需求金鑰，不連線到正式服務。

```sh
node_modules/.bin/tsc --noEmit
node_modules/.bin/vitest run tests/collect
node tests/collect/entry.mjs
```

最後一項以獨立子行程匯入實際 `scripts/collect/collect.ts`，模擬時鐘、RSS、文章、模型與 HTTP 錯誤。四次執行用不同的暫存工作目錄，僅透過歷史檔交接。預覽應為 1、0、0、0，第三天變版號，第四天變快照，兩者均待人工審查。另外驗證禁止發布與損壞歷史檔會在請求前中止。標準輸出為 JSON，可留存為測試證據。這無法證明外部來源可用或排程已接上歷史檔。

## 兩次本機預覽如何交接

以下為另行授權後的操作範例，本次驗收未執行。它會取用正式來源及模型，可能產生費用。僅在受信任環境預先提供 DOT_MODEL 與 OPENAI_API_KEY，勿將金鑰放進命令或歷史檔。從專案根目錄、使用私有且位於 checkout 外的暫存目錄，將兩次輸出分開。第二次只讀上次成功執行的狀態。

```sh
set -eu
umask 077
state=$(mktemp -d "${TMPDIR:-/tmp}/pelab-preview.XXXXXXXX")
export DOT_MODE=dry-run
DOT_DRYRUN_DIR="$state/first" node --import tsx scripts/collect/collect.ts \
  --report "$state/first-report.json"
previous="$state/first/collect-history.json"
test -s "$previous"
printf '%s\n' "$state"

# 留待次日執行。若已換 shell，需重新設定 state 與 previous。
DOT_MODE=dry-run DOT_DRYRUN_DIR="$state/second" node --import tsx scripts/collect/collect.ts \
  --history-in "$previous" --report "$state/second-report.json"
```

預設模式 off。明確要求 publish 會以代碼 2 中止。只接受 checkout 外的全新空輸出目錄，報表請放在另一個路徑。範例假設在專案根目錄執行。請確保工作目錄及輸出位置只有操作者可寫入。

## 跨 runner 交接規格

- 未指定 `--history-in` 會冷啟動，報表顯示 history=new。只有首次明確初始化時才省略。跨 runner 必須額外接線，目前沒有改工作流程、排程或設定。
- 後續只接受相同專案受信任分支、同一工作流程上次成功執行的單一 `collect-history.json`。驗證執行來源及 artifact 摘要後，僅取此資料檔至私有暫存目錄，使用指定檔名傳入。不要載入 PR、其他專案、失敗或未驗證的產物。缺檔、過期或摘要不符應中止並通知人工，勿自動從空資料重啟。傳入不存在或格式錯誤的檔案會失敗。
- 依序執行。成功且確認輸出完整後才把新狀態當成下一次的輸入，保留前一份可回復版本。schema 1 限 10,000 筆，每筆含 url、docVersion、publishedAt 與 snapshot 的 SHA-256。超量前需人工整理，不自動捨棄。狀態只追蹤已預覽的候選，已刊稿另讀取本機內容。人工審查或排除的項目不新增狀態，後續可再次出現。
- 除限定的 Infineon 原廠語系與事件路徑外，採正規化網址識別。來源日、版號或快照變更送人工，不直接覆寫基準。未變快照仍可能呼叫模型來比對文件版號。頁面雜訊也可能觸發複核。
- 來源日可由 RSS pubDate、dc:date、Atom published 或支援的頁面發布欄位取得。修改日與執行日不能代替發布日。日期衝突送人工，尚未涵蓋所有語言與頁面格式。供應協議、車燈與電源技術同時出現者送人工，範圍詞彙屬啟發式判斷。

## 如何閱讀報表

`collect-report.json` 的 feeds 列出各 feed 狀況、最近日期及回溯期內篇數。blocked、broken 合計 feed 及個別文章，詳細網址見 sourcesBlocked、sourcesBroken 與 feeds。counts.preview、staged、published 分列，後兩者只描述此收集器，固定為零。skipped 包含已排除和部分重複項，請勿將所有計數直接相加。未更動 CI 的 run-status.json，其 itemsProposed 仍是新進站內檔案數，無法代替預覽數。既有來源設定未更換，HTTP 200 仍可能標為 stale。
