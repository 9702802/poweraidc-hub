// Public source notes for PE.LAB. No measurement here configures a chain's efficiency.
window.PEAIDCRefs = [
  {
    vendor: 'NVIDIA', title: '800 VDC Architecture · Fig. 3', group: 'system',
    url: 'https://developer.nvidia.com/blog/?p=100571',
    label: '800 VDC → IT Rack',
    zh: '圖 3 將交流整流集中在機櫃上游，以 800 V 直流送至機櫃再降壓。若從直流端起算，須另計上游整流損耗才能比較電網到核心的效率。',
    en: 'Figure 3 places the rectifier upstream of the rack and distributes 800 V DC to the rack. Include rectifier losses separately when extending a DC-input model to a grid-to-core comparison.'
  },
  {
    vendor: 'OCP', title: 'Open Rack V3 · §12.1', group: 'system',
    url: 'https://www.opencompute.org/documents/open-rack-base-specification-version-3-rev1-1-030524-pdf/#page=26',
    label: '51 V / 54 V',
    zh: '規格列出兩種 IT 設備輸入條件。標稱 51 V 時須接受 46–52 V，標稱 54 V 時為 52–56 V。估算母排壓降時應分開檢查。',
    en: 'The two IT input options have different limits. A nominal 51 V shelf requires a 46–52 V input range at the equipment, while a 54 V shelf requires 52–56 V. Check busbar drop against the selected option.'
  },
  {
    vendor: 'ST', title: 'Electronica 2024 · AI Data Servers', group: 'system',
    url: 'https://blog.st.com/electronica-2024-st-solutions/',
    label: '800 V → 54 V → 12 V → Core',
    zh: '四塊展示板分別示範交流整流、800 V 轉 54 V、54 V 轉 12 V，以及約 1 V 以下的末端供電。原文未提供全鏈實測效率。',
    en: 'Four demo boards illustrate AC rectification, 800 V to 54 V, 54 V to 12 V and final rails around 1 V or below. ST reports no measured end-to-end efficiency for the chain in this article.'
  },
  {
    vendor: 'TI', title: 'TIDA-050095', group: 'stage',
    url: 'https://www.ti.com/tool/TIDA-050095',
    label: '48 V → 12 V',
    zh: '2 kW 四相 GaN Buck 採閉迴路穩壓。48 V 輸入時峰值效率超過 98%，滿載為 97.5%。兩者都只涵蓋中間母線轉換級。',
    en: 'This 2 kW four-phase GaN buck regulates the 12 V bus in closed loop. TI reports over 98% peak efficiency and 97.5% at full load with 48 V input. Both figures cover only the intermediate bus converter.'
  },
  {
    vendor: 'Vicor', title: 'Powering Clustered AI Processors', group: 'stage',
    url: 'https://www.vicorpower.com/resource-library/articles/high-performance-computing/powering-clustered-ai-processors',
    label: '48 V → Core',
    zh: 'FPA 以 PRM 穩壓、VTM 倍增電流，省去 12 V 中間母線。估算 48 V 到核心的總損耗時，兩個模組與供電路徑都要納入。',
    en: 'The FPA path uses a PRM regulator and a VTM current multiplier, bypassing a 12 V intermediate bus. A 48 V-to-core loss estimate must include both modules and the power delivery path.'
  },
  {
    vendor: 'Infineon', title: 'REF_6KW_800V_12V_IBC · Fig. 18', group: 'stage',
    url: 'https://www.infineon.com/assets/row/public/documents/24/44/infineon-ref-6kw-800v-12v-ibc-usermanual-en.pdf#page=23',
    label: '800 V → 12 V',
    zh: '開迴路 ISOP 半橋 LLC 在 6 kW 輸出時，功率級實測效率為 97.08%。計入閘極驅動與控制輔源後，同一負載下為 96.97%。',
    en: 'At 6 kW output, the open-loop ISOP half-bridge LLC measured 97.08% for the power stage alone. Including the gate-drive and control supplies reduced efficiency to 96.97% at the same load.'
  },
  {
    vendor: 'ADI', title: 'LTC3643 · Design Note 553', group: 'backup',
    url: 'https://www.analog.com/en/resources/technical-articles/electrolytic-capacitor-based-data-backup-power-solution-for-a-12v-system-regulated-from-5v-to-36v.html',
    label: '40 V → 12 V',
    zh: '案例將電容充至 40 V，斷電時降壓支援 12 V 負載。以 1 A、最長 100 ms 為設計假設，可參照儲能算法，機櫃備援須另行驗證。',
    en: 'The circuit charges capacitors to 40 V and backs up a 12 V rail during an outage. The example assumes a 1 A critical load for up to 100 ms. Its energy calculation illustrates the method only. Rack backup requires separate validation.'
  }
];
