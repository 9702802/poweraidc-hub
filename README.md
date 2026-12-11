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
