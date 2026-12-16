---
title: "TeraWulf 披露 200 kW 級機櫃設計：液冷負載與停電備援要分開驗"
date: "2026-12-15"
topic: "thermal-cooling"
operatingCondition: "美國肯塔基州 Justified Data Campus 設計情境：機櫃平均密度 >50 kW、峰值 ≥200 kW；非現場量測。"
engineeringImpact: "機櫃峰值、空氣側殘熱與冷卻備援須分別列入設計和測試；不得從機櫃密度推算 CDU 額定或全場備援能力。"
sourceUrl: "https://investors.terawulf.com/sec-filings/all-sec-filings/content/0001628280-26-078720/tectonic-exx992riskfactors.htm"
sourcePublishedAt: "2026-12-14"
docVersion: "Form 8-K Exhibit 99.2"
fingerprint: "8f06ed55556fdcbad378eac9c83119d75ef27eee737db174023c7188b16415b6"
verification:
  retrievedAt: "2026-12-15T00:10:40Z"
  httpStatus: 200
  snapshotSha256: "add38228430572bb7e8647def710adbb9276dd8f7bdd7b31b6836715083e764c"
  collectedBy: "dot"
---

## 已公布

TeraWulf 於 12 月 14 日的 Form 8-K 附件披露，肯塔基州 Justified Data Campus 的設計包含晶片直冷和後門熱交換，機櫃平均密度超過 50 kW，峰值可達 200 kW 或更高。這是建置案的設計條件，不代表每櫃都是 200 kW，也不是已投運或滿載驗收的紀錄。

同一附件對停電時的備用發電範圍分棟描述：CB-1／CB-2 涵蓋網路機房、機械冷卻與消防；CB-3 僅列網路機房。上述是文件揭露的發電機供電範圍，不能據此推定 IT 負載的 UPS 或 BBU 保持時間。

## 工程影響（推論）

規劃混合液冷時，應分開建立機櫃瞬時峰值、液路與空氣側熱負載表；平均密度不能直接替代峰值，也不能用單櫃峰值反推全場 CDU 容量。停電測試則應依棟別確認哪些泵、風扇或控制器有備援，以及電源切換期間允許的失冷時間。

## 還缺什麼

這份附件未給出液路與空氣側熱量分攤、冷卻供回水工況、機櫃峰值持續時間或現場測試資料，也未揭露機櫃供電電壓。

[原始文件：TeraWulf Form 8-K，Exhibit 99.2](https://investors.terawulf.com/sec-filings/all-sec-filings/content/0001628280-26-078720/tectonic-exx992riskfactors.htm)
