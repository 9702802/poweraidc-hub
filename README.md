# poweraidc-hub

PowerAIDC Hub — power electronics × AI data center engineering hub.

規格見 [SPEC.md](SPEC.md)。

```bash
npm install
npx vitest run                    # 計算器驗收測試 + 驗證器測試
npx tsx scripts/validate/validate-content.ts --offline   # 驗證每日內容（不檢查網址）
npm run fingerprint -- src/content/daily/<item>.md data/snapshots/<hash>.txt
```

`src/lib/` 的計算器目前是 stub，`tests/calc/` 是它們的規格；實作完成前這些測試會失敗。
