---
title: "Infineon 公布兩款 650 V 半橋驅動器：整合 DESAT，不提供電氣隔離"
date: "2026-12-17"
topic: power-conversion
operatingCondition: "高側浮動偏移電壓上限 650 V。2EDL2582F65 典型輸出源／汲電流 +2.5／−2.5 A；2EDL2504F65 為 +0.25／−0.5 A。兩者典型開通／關斷傳播延遲 55 ns，延遲匹配最大 10 ns。"
engineeringImpact: "選型時先區分高側位準轉換與電氣隔離；650 V 浮動偏移規格不能拿來證明可直接跨 更高電壓的母線。整合 DESAT 也不等於整機短路保護已驗證。"
sourceUrl: "https://www.infineon.com/technology-news/2026/inftn202612-041"
sourcePublishedAt: "2026-12-16"
docVersion: "Datasheets v2.0 (both parts)"
fingerprint: 75b1f2315ccfa5608c99dfe6b0728246c50e413419ee7dfecfc062aa002312d7
verification:
  retrievedAt: "2026-12-16T16:46:11Z"
  httpStatus: 200
  snapshotSha256: a0a5d31c69a4d7a70282335a3ea749e386ffeeef5ba6f8a948ffd6cd3972fd55
  collectedBy: dot
---
**已公布。** Infineon 發布兩款 PG-DSO-8 半橋驅動 IC 的產品消息，兩者整合 DESAT、bootstrap diode 與互鎖。公告日期不是 datasheet 首發日。

**工程影響（推論）。** 可用典型源／汲電流和時序表做初步選型，但仍需以實際開關與保護時序核對。負暫態 −100 V 不是連續操作條件；datasheet 另設脈寬限制，應查負暫態安全操作區圖。

**還缺什麼。** 原廠公告未提供本應用的短路能量、整機實測或 更高電壓的母線驗證。

原廠資料表：[2EDL2582F65 v2.0](https://www.infineon.com/assets/row/public/documents/24/49/infineon-2edl2582f65-datasheet-en.pdf)、[2EDL2504F65 v2.0](https://www.infineon.com/assets/row/public/documents/24/49/infineon-2edl2504f65-datasheet-en.pdf)。
