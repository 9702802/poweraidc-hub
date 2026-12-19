window.PERackRefs = [
  {
    vendor: "Infineon",
    title: "REF_6KW_800V_50V_HB",
    url: "https://www.infineon.com/evaluation-board/REF-6KW-800V-50V-HB",
    label: "800 V → 50 V · 6 kW",
    zh: "6 kW 堆疊式 LLC 參考模組採 ±400 V 雙母線輸入，極間電壓為 800 V，輸出 50 V。98.5% 為模組峰值效率，整架滿載效率須另計。",
    en: "The 6 kW stacked LLC reference module converts a ±400 V split bus (800 V pole to pole) to 50 V. The 98.5% peak applies to the module. Full-load shelf efficiency requires a separate calculation.",
    group: "shelf"
  },
  {
    vendor: "OCP",
    title: "Open Rack V3 BBU Module Spec 1.4 · §4.2.1",
    url: "https://www.opencompute.org/documents/open-rack-v3-bbu-module-spec-1-4-pdf/#page=16",
    label: "3 kW · ≥ 4 min",
    zh: "規範要求單顆 BBU 在 35 °C 下至少四年內，從 PCM 門檻電壓起須能以 3 kW 放電至少 4 分鐘。推算交付能量至少 200 Wh，電芯額定容量須另估。",
    en: "Each BBU must deliver 3 kW for at least 4 minutes starting at the PCM threshold voltage over at least four years at 35 °C. This implies at least 200 Wh delivered. Rated cell capacity must be sized separately.",
    group: "bbu"
  },
  {
    vendor: "NVIDIA",
    title: "How New GB300 NVL72 Features Provide Steady Power for AI · Fig. 7",
    url: "https://developer.nvidia.com/blog/how-new-gb300-nvl72-features-provide-steady-power-for-ai/",
    label: "AC peak −30%",
    zh: "同一機櫃訓練 Megatron 時，GB300 儲能電源架相較 GB200 無儲能方案，電網端尖峰需量降低 30%。此數據限交流輸入端，直流輸出仍有脈衝。",
    en: "On the same rack running Megatron training, GB300 power shelves with energy storage cut peak grid demand by 30% versus the GB200 solution without storage. This result applies to AC input. DC output remained pulsed.",
    group: "pulse"
  },
  {
    vendor: "OCP",
    title: "OAI System Liquid Cooling Guidelines · p. 7",
    url: "https://www.opencompute.org/documents/oai-system-liquid-cooling-guidelines-in-ocp-template-mar-3-2023-update-pdf/#page=7",
    label: "PG25 · 1.5 L/min/kW",
    zh: "以 PG25 冷卻液為例，OCP 建議供回液溫差 7.5–12 °C。典型 10 °C 溫升時，每帶走 1 kW 熱量約需 1.5 L/min，換液種時須重算。",
    en: "OCP recommends a supply-to-return temperature rise of 7.5–12 °C for PG25. At a typical 10 °C rise, removing 1 kW of heat takes about 1.5 L/min. Recalculate for other fluids.",
    group: "cool"
  },
  {
    vendor: "Texas Instruments",
    title: "PMP41017 Test Report · TIDT337",
    url: "https://www.ti.com/lit/ug/tidt337/tidt337.pdf#page=1",
    label: "3 kW · 313 W/in³",
    zh: "TI 的 3 kW 雙相交錯 LLC 輸出級外形為 64 × 35 × 70 mm，標示功率密度 313 W/in³。比較完整 CRPS 時，需另納入前級與機殼體積。",
    en: "TI reports 313 W/in³ for the 3 kW two-phase interleaved LLC output stage measuring 64 × 35 × 70 mm. Include the front end and enclosure volume when comparing complete CRPS units.",
    group: "density"
  }
];
