// Static tool guides intentionally keep the workbench and legacy hash links intact.
export const tools = [
  {
    "id": "pe-lab",
    "title": "Buck／Boost 波形互動實驗",
    "description": "用 Vin、占空比和切換頻率觀察 Buck、Boost 兩種電路的電感電流與開關區間。",
    "quickStart": "先分別看 ON 與 OFF；辨認電感哪段吸收能量、哪段放出能量，再提高負載阻值，看電流是否降到零。",
    "limits": "理想波形用來辨認工作區間，不包含器件寄生與損耗。",
    "related": [
      "buck-design",
      "animation"
    ]
  },
  {
    "id": "topology",
    "title": "電源拓撲總覽",
    "description": "從隔離、轉換方向與能量路徑比較常見 DC-DC 電源拓撲。",
    "quickStart": "先將隔離需求、輸入輸出極限和能量方向列成硬條件，再比較元件電壓、電流及控制複雜度。",
    "limits": "相同輸出瓦數不能直接推論相同成本、體積或效率。",
    "related": [
      "selector",
      "animation"
    ]
  },
  {
    "id": "llc",
    "title": "LLC 諧振槽設計",
    "description": "比較 Lr、Cr、Lm 與負載條件對增益曲線和輸入阻抗相角的影響。",
    "quickStart": "先以 Lr 與 Cr 設定串聯諧振頻率，再掃輸入範圍與負載角落；同步檢查增益目標與阻抗相角。",
    "limits": "基波近似不能單獨證明 ZVS，也不能取代時域波形或器件應力驗證。",
    "related": [
      "loss",
      "magnetics"
    ]
  },
  {
    "id": "loss",
    "title": "電源損耗拆解與敏感度",
    "description": "拆開導通、切換、驅動與磁件損耗，找出影響轉換效率的主要來源。",
    "quickStart": "在相同 Vin、Vout、負載、頻率與溫度下比較兩組輸入；先看差異最大的損耗，再做單一變數掃描。",
    "limits": "資料表的典型值和量測工況不同時，不能直接當成最壞條件。",
    "related": [
      "llc",
      "efficiency"
    ]
  },
  {
    "id": "aidc",
    "title": "AIDC 供電鏈路與級聯效率",
    "description": "比較 800 V HVDC 到機櫃與負載各級的供電效率與損耗。",
    "quickStart": "輸入各級效率的同工況值；逐級相乘求總效率，並區分各級損耗基準是輸入還是輸出功率。",
    "limits": "不同工況的峰值效率不應直接相乘當作實際系統效率。",
    "related": [
      "efficiency",
      "pe-benchmark"
    ]
  },
  {
    "id": "pe-benchmark",
    "title": "電源原廠參考設計資料庫",
    "description": "用可追溯的原廠參考設計比較高功率電源的架構、效率與測試工況。",
    "quickStart": "先以電壓、輸出功率與冷卻條件縮小範圍，再核對原始圖表的負載點、溫度及量測邊界。",
    "limits": "不同測試邊界的效率不可直接當排行榜。",
    "related": [
      "aidc",
      "selector"
    ]
  },
  {
    "id": "selector",
    "title": "電源架構選型工作台",
    "description": "依輸入、輸出與隔離規格縮小電源拓撲的候選範圍。",
    "quickStart": "以 Vin 最小／最大及輸出範圍先剔除不符架構，再比較開關應力、負載範圍與控制成本。",
    "limits": "初選不是設計簽核；安規、EMI、熱與保護仍要另驗。",
    "related": [
      "topology",
      "pe-benchmark"
    ]
  },
  {
    "id": "animation",
    "title": "電源電路導通區間動畫",
    "description": "沿著電流路徑學習開關電源的導通區間、儲能與換流。",
    "quickStart": "逐段暫停，確認開關、整流器與電感電流的連續條件，再切換架構對照。",
    "limits": "示意動畫不是量測，不能拿來判斷死區、寄生振鈴或元件應力。",
    "related": [
      "pe-lab",
      "topology"
    ]
  },
  {
    "id": "magnetics",
    "title": "功率電感與變壓器磁件設計",
    "description": "檢查功率磁件的伏秒、匝數、磁通密度以及銅損與磁芯損耗。",
    "quickStart": "用最壞伏秒和有效截面積先篩飽和風險，再對照溫度、頻率與繞組損耗。",
    "limits": "磁芯損耗需對應材質與波形，繞組高頻損耗不能用直流電阻代替。",
    "related": [
      "llc",
      "loss"
    ]
  },
  {
    "id": "semiconductor",
    "title": "功率半導體特性與損耗實驗",
    "description": "比較功率開關的導通、驅動與切換特性，以及可能的損耗差異。",
    "quickStart": "對照 VDS、電流、溫度、閘極電壓與閘極電阻；只比較同工況或可合理換算的數據。",
    "limits": "不同資料表的能量、電荷與導通電阻條件不一致時，不應強做排名。",
    "related": [
      "gate-drive",
      "loss"
    ]
  },
  {
    "id": "control",
    "title": "電源控制迴路與穩定度",
    "description": "以電源迴路模型理解增益交越頻率、相位裕度與補償的關係。",
    "quickStart": "改變補償參數後，逐一檢查交越點、相位裕度及輸入與負載角落。",
    "limits": "單一線性模型不能覆蓋飽和、限流、模式切換和大訊號暫態。",
    "related": [
      "buck-design",
      "pe-lab"
    ]
  },
  {
    "id": "pcb",
    "title": "PCB 電流路徑與導體損耗",
    "description": "估算 PCB 電源路徑的導體電阻、壓降及發熱，檢查走線尺寸。",
    "quickStart": "將電流路徑拆成走線、過孔和連接點，分清串並聯；先算直流壓降，再看熱路徑。",
    "limits": "不含完整三維熱流或高頻鄰近效應，不等同於板級熱驗證。",
    "related": [
      "ipc2221",
      "efficiency"
    ]
  },
  {
    "id": "buck-design",
    "title": "Buck 降壓電感與輸出紋波計算",
    "description": "從輸入、輸出、頻率與目標紋波估算 Buck 的電感及輸出電容。",
    "quickStart": "先以 Vin 範圍求電感紋波極值，核對電感峰值，再檢查輸出電容的容值與 ESR 分量。",
    "limits": "理想穩態近似不含暫態負載、電容偏壓與控制迴路影響。",
    "related": [
      "pe-lab",
      "control"
    ]
  },
  {
    "id": "ipc2221",
    "title": "IPC-2221 PCB 走線寬度與溫升",
    "description": "用 IPC-2221 經驗式估算 PCB 走線電流、銅厚與溫升的關係。",
    "quickStart": "輸入銅厚、內外層與可接受溫升；再用實際截面與阻值核對壓降。",
    "limits": "經驗式不是安規、IPC-2152 或實際多層板的熱模擬替代品。",
    "related": [
      "pcb",
      "efficiency"
    ]
  },
  {
    "id": "efficiency",
    "title": "電源轉換效率與損耗熱功率計算",
    "description": "在輸入功率、輸出功率、效率與總損耗間換算，建立熱預算。",
    "quickStart": "先確認手上的瓦數是輸入還是輸出；有輸出功率時，損耗為 Pout × (1/η − 1)。",
    "limits": "總損耗不能直接換成器件接面溫度，也不代表局部熱點。",
    "related": [
      "loss",
      "aidc"
    ]
  },
  {
    "id": "gate-drive",
    "title": "MOSFET 閘極驅動功耗計算",
    "description": "用閘極電荷、驅動振幅、切換頻率和元件數量估算驅動功耗。",
    "quickStart": "先取最接近實際 VDS、ID 與 VGS 條件的 Qg，再估算每顆 Qg × Vdrive × fs 並加總。",
    "limits": "這是閘極供電負擔的初估，不是 MOSFET 主回路切換能量。",
    "related": [
      "semiconductor",
      "loss"
    ]
  }
];
export const toolPath = (id: string) => `/tools/${id}/`;
