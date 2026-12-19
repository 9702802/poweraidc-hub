/* Public engineering notes. Dates refer to the original release or publication.
   The figures describe individual sources and do not set calculator defaults. */
window.PEFocusRefs = {
  droop: {
    vendor: 'OCP',
    title: 'Open Rack V3 ±400 V to 50 V 18 kW PSU · §§3.9, 3.11',
    url: 'https://www.opencompute.org/documents/hvdc-lvdc-psu-18kw-spec-1-0-0-pdf/#page=12',
    date: '2026-02-20',
    zh: '這款 48 V 架構的電源模組預設空載 50 V、滿載 49 V，電壓隨負載增加而下降。這條下垂曲線只適用於這份 PSU 規格。',
    en: 'This 48 V architecture specifies 50 V at no load and 49 V at full load by default. The droop curve applies to this PSU specification.'
  },
  route: {
    vendor: 'TI',
    title: 'TIDA-050110 · 20 kW 800 V to 6 V DC/DC Converter',
    url: 'https://www.ti.com/en-us/design-development/educational-resources/video/6406437781112',
    date: '2026-10-07',
    zh: 'TI 分別展示 800 V 轉 6 V 的 20 kW 設計，以及轉 50 V 的 10 kW 堆疊半橋 LLC。與 12 V 路徑比較時，應固定核心負載並計入後級損耗。',
    en: 'TI demonstrated a 20 kW 800 V to 6 V converter and a 10 kW 800 V to 50 V stacked half-bridge LLC. Compare these with the 12 V path at equal core load, including downstream losses.',
    more: {
      vendor: 'TI',
      title: 'TIDM-02025 · 10 kW 800 V to 50 V Intermediate Bus Converter',
      url: 'https://www.ti.com/en-us/design-development/educational-resources/video/6406437697112',
      date: '2026-10-07'
    }
  },
  shelf: {
    vendor: 'OCP',
    title: 'Open Rack V3 HVDC-LVDC 100 kW Power Shelf · §3.1',
    url: 'https://www.opencompute.org/documents/orv3-hvdc-lvdc-100kw-power-shelf-spec-1-0-0-pdf/#page=8',
    date: '2026-02-20',
    zh: '每架有 6 個 18 kW 模組槽位，輸入接頭將整架輸入功率限制在 100 kW。可供負載的功率還要扣除轉換損耗，並考慮備援需求。',
    en: 'Six slots accept 18 kW modules, but the connectors limit shelf input to 100 kW. Allow for conversion losses and redundancy when sizing the load.'
  },
  buffer: {
    vendor: 'NVIDIA',
    title: 'Inside the NVIDIA Vera Rubin Platform · Fig. 32',
    url: 'https://developer.nvidia.com/blog/inside-the-nvidia-rubin-platform-six-new-chips-one-ai-supercomputer/',
    date: '2026-01-05',
    zh: 'Vera Rubin NVL72 的機櫃局部能量緩衝約為 Blackwell Ultra 的 6 倍，用於平滑快速功率變動。這個倍數不能直接換算成 BBU 續航時間。',
    en: 'Vera Rubin NVL72 has about six times the local energy buffering of Blackwell Ultra to smooth rapid power swings. That ratio does not predict battery backup time.'
  },
  vpd: {
    vendor: 'Infineon',
    title: 'TDA235E5 / TDA235E0 · Dual-Phase Smart Power Stages',
    url: 'https://www.infineon.com/technology-news/2026/inftn202609-136',
    date: '2026-09-07',
    zh: '雙相功率級採 6 × 6 × 0.8 mm 封裝，原廠公布的電流密度超過 2 A/mm²。評估整個垂直供電模組時，還須計入磁件、走線與散熱空間。',
    en: 'Infineon reports over 2 A/mm² for its dual-phase power stage in a 6 × 6 × 0.8 mm package. A complete vertical power module also needs room for magnetics, routing and cooling.'
  },
  pdb: {
    vendor: 'Infineon',
    title: 'High-Voltage Power Distribution Board for 800 V AI Systems',
    url: 'https://www.infineon.com/technology-news/2026/inftn202610-015',
    date: '2026-10-27',
    zh: '高壓配電板整合兩顆 6 kW 的 ±400 V 轉 50 V 模組，整板最高輸出 12 kW。32 kW 是雙路熱插拔模組的能力上限。',
    en: 'The board integrates two 6 kW converters from ±400 V to 50 V and delivers up to 12 kW. The 32 kW rating applies to the dual hot-swap module alone.'
  },
  plant: {
    vendor: 'NVIDIA',
    title: 'The 45°C Breakthrough in AI Liquid Cooling',
    url: 'https://blogs.nvidia.com/blog/liquid-cooling-ai-factories/',
    date: '2026-06-21',
    zh: 'NVIDIA 的 PG25 案例使用 75% 水與 25% 丙二醇，冷卻液以 45 °C 進入冷板，流出時約 55 °C。估算 CDU 流量時應採用實際冷卻液的密度與比熱。',
    en: 'In NVIDIA’s example, coolant containing 75% water and 25% propylene glycol enters the cold plate at 45 °C and exits near 55 °C. Use the actual coolant density and specific heat to size CDU flow.'
  }
};
