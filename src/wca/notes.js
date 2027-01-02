(function (A) {
  'use strict';
  const { t, hasL, hasP } = A;
  function notes(s, r) {
    const k = s.kind,
      items = [];
    const add = (zh, en, body) => items.push([t(zh, en), body]);
    add(
      '掃描方法',
      'Search method',
      [
        s.grid === 'fast'
          ? t(
              '各軸取上下端點的笛卡兒積，另加標稱點。',
              'Cartesian product of endpoints plus the nominal point.'
            )
          : t(
              '每個變動軸取最小、標稱、最大值，重複值合併後做全組合。',
              'Cartesian product of distinct min, nominal and max levels.'
            ),
        s.grid === 'fine'
          ? t(
              '另外逐軸切成 16 等分，其他值保持標稱。',
              'Adds 16 equal intervals on one axis at a time with the others at nominal.'
            )
          : '',
        t(
          '參數視為獨立。工況數是評估次數，不代表機率、良率或連續範圍的保證。極值相同時列出第一組。',
          'Independent ranges. Counts are evaluations, not probabilities, yield or a continuous guarantee. First witness retained on ties.'
        ),
        t(
          '單因子影響只在標稱點改動一個參數，不能推論交互效應。判限採未四捨五入數值。',
          'One-at-a-time sensitivity at nominal omits interactions. Limits use unrounded values.'
        ),
      ].filter(Boolean)
    );
    if (!hasL(k) && !hasP(k)) {
      add('定頻、單向導通', 'Fixed frequency, no reverse flow', [
        t(
          '理想穩態，目標輸出固定。假設電感線性，忽略壓降、延遲、漏感尖峰、跳脈衝與反向導通。',
          'Regulated ideal steady state and linear inductance. Drops, delay, leakage spikes, pulse skipping and reverse current omitted.'
        ),
        {
          buck: 'U = Vin − Vo, W = Vo, K = 1',
          boost: 'U = Vin, W = Vo − Vin, K = 1 − D₀',
          inv: 'Vo = |Vout|, U = Vin, W = Vo, K = 1 − D₀',
          flyback: 'n = Np/Ns, U = Vin, W = n·Vo, K = n(1 − D₀)',
        }[k],
        'D₀ = W/(U + W) · ΔI₀ = U·D₀/(L·fs) · Icrit = K·ΔI₀/2 · ΔIccm = Io − Icrit',
        'a = min(1, √(Io/Icrit)) · D = a·D₀ · D₂ = a(1 − D₀) · Imin = max(0, ΔIccm/K) · Ipk = Imin + a·ΔI₀',
        t(
          'Icrit 指輸出側的臨界電流。臨界有效電感不含偏壓或溫升降額。臨界值只到 BCM，全程 CCM 須留正裕量。',
          'Icrit is output-referred. Critical effective L excludes bias and temperature. Equality is BCM. Strict CCM needs positive margin.'
        ),
        ...(k === 'buck'
          ? [
              'ΔVcap = a(Ipk − Io)²/(2·fs·C·ΔI) · ΔVo ≤ ΔVcap + ESR·ΔI',
              t(
                '補查 Vo = Vin/2。C 請填工作偏壓下有效值。',
                'Also checks Vo = Vin/2. Enter capacitance under bias.'
              ),
            ]
          : []),
        ...(k === 'boost'
          ? [
              t(
                '補查 Vin = Vo/2 及 2Vo/3，避免漏掉漣波與臨界負載的內部極值。',
                'Also checks Vin = Vo/2 and 2Vo/3 for interior ripple and boundary maxima.'
              ),
            ]
          : []),
        ...(k !== 'buck'
          ? [
              t(
                '輸出電壓為範圍時，補查 D₀ = 0.5 對應的 Vo（' +
                  { boost: '2Vin', inv: 'Vin', flyback: 'Vin/n' }[k] +
                  '），此處臨界負載最大。',
                'With an output range, also checks Vo = ' +
                  { boost: '2Vin', inv: 'Vin', flyback: 'Vin/n' }[k] +
                  ' (D₀ = 0.5), where the boundary load peaks.'
              ),
            ]
          : []),
        ...(k === 'flyback'
          ? [
              'VDS,ideal = Vin + n·Vo · Bpk ≈ Lm·Ipk/(Np·Ae) · ΔB = U·D/(Np·Ae·fs)',
              t(
                '磁通假設無剩磁。CCM 的次側傳能結束時仍有激磁電流，完整退磁只發生在 BCM 或 DCM。理想 VDS 不含箝位與振鈴。',
                'Zero remanence. CCM retains magnetizing current after secondary conduction. Only BCM/DCM fully reset. VDS omits clamp and ringing.'
              ),
            ]
          : []),
        ...(k === 'inv'
          ? [
              t(
                '限單開關反相升降壓，輸出電壓為負。輸入欄位採絕對值。',
                'Single-switch inverting only. Enter the magnitude of the negative output.'
              ),
            ]
          : []),
      ]);
    }
    if (hasP(k))
      add('PFC 電流與母線能量', 'PFC current & energy', [
        t(
          '單相、單電感，假設正弦且與電壓同相，PF = 1，固定效率及定功率負載。以母線能量平均值定義 Vbus。整流半週 0–180° 每 ' +
            r.step +
            '° 取樣，另半週鏡像。',
          'Single phase, one inductor, PF = 1 sinusoidal in-phase input, fixed efficiency and constant bus load. Vbus is the energy-equivalent target. 0–180° sampled every ' +
            r.step +
            '°, mirrored over the second half.'
        ),
        'Pbus = ' +
          (k === 'chain' ? 'Po/ηLLC' : 'Po') +
          ' · Pin = Pbus/ηPFC · i = |v|·Pin/Vac² · Vdc² = Vbus² − Pbus·sin(2θ)/(2π·fline·Cbus)',
        'D₀ = 1 − |v|/Vdc · ΔI₀ = |v|D₀/(L·fs) · a = min(1, √(2i/ΔI₀)) · Ipk = max(0, i − ΔI₀/2) + a·ΔI₀',
        'tcap = max(0, Cbus·(Vlow² − Vcut²)/(2·Pbus))',
        t(
          '¹ 升壓裕量取 Vdc² − v² 最小的相位，再列出該處電壓差。若不為正，排除該組開關應力，母線數值只表示理想需求。DCM 占比不計兩端零交越點。',
          '¹ Boost margin reports Vdc − |v| at the minimum of Vdc² − v². Nonpositive values exclude switch stresses. Bus values then describe demand only. DCM fraction excludes zero crossings.'
        ),
        s.pfcType === 'tt'
          ? t(
              '圖騰柱的高頻上下管每半週交換角色，工頻管各導通半週。假設零電流箝位。未建模死區、反向導通及零交越換流。',
              'Totem-pole HF devices exchange roles each half-cycle. Each LF switch conducts for half a cycle. No reverse current, dead time or zero-crossing commutation model.'
            )
          : t(
              '傳統橋式 Boost，開關與升壓二極體分別積分，單顆橋式整流二極體導通半週。',
              'Bridge boost. Switch and boost diode are integrated separately. Each bridge diode conducts half a cycle.'
            ),
        t(
          '不含湧入、母線 ESR、高頻電容漣波、諧波、暫態與熱模型。',
          'Omits inrush, bus ESR, switching-frequency capacitor ripple, harmonics, transients and thermal effects.'
        ),
      ]);
    if (hasL(k))
      add('LLC 基波近似法', 'LLC fundamental harmonic approximation', [
        'n = Np/Ns · b = ' +
          (s.bridge === 'hb' ? '0.5' : '1') +
          ' · Mreq = n·Vo/(b·Vin) · Rac = 8(n·Vo)²/(π²·Po)',
        'fr = 1/(2π√(Lr·Cr)) · y = f/fr · k = Lm/Lr · Q = √(Lr/Cr)/Rac',
        'M = [(1 + (1 − y⁻²)/k)² + Q²(y − 1/y)²]⁻½ · Zin = jωLr + 1/(jωCr) + (jωLm ∥ Rac)',
        t(
          '先解析求 Im(Zin) = 0，再在控制頻帶與感性區交集的遞減支二分 50 次。雙向裕量 = min(Mmax/Mreq − 1, 1 − Mmin/Mreq)。相位臨界不計入有效根。',
          'Solve Im(Zin) = 0 analytically. Use 50 bisections on the inductive descending branch inside the controller band. Headroom = min(Mmax/Mreq − 1, 1 − Mmin/Mreq). Zero phase is excluded.'
        ),
        'Vr = (2√2/π)n·Vo · Ir = Vr·√(1/Rac² + 1/(ωLm)²) · VCr,pk = √2·Ir/(ωCr)' +
          (s.bridge === 'hb' ? ' + Vin/2' : ''),
        s.bridge === 'hb'
          ? t(
              '半橋採單端串聯隔直，Cr 帶 Vin/2 直流偏壓，不適用於分裂式電容。',
              'Single-ended half bridge. Cr includes a Vin/2 bias, not a split capacitor pair.'
            )
          : t('全橋採對稱激勵，Cr 不加直流偏壓。', 'Symmetric full bridge with no DC bias on Cr.'),
        t(
          '感性區不保證 ZVS。未計 Coss、死區、寄生、整流壓降、輕載跳頻或高次諧波。遠離諧振或輕載時需以時域模擬與實測覆核。',
          'Positive phase does not verify ZVS. Coss, dead time, parasitics, rectifier drop, burst and harmonics omitted. Check light-load or off-resonant cases in time domain and on hardware.'
        ),
      ]);
    if (k === 'chain')
      add('聯合分析的邊界', 'Cascade boundaries', [
        t(
          '按相同 Po 分組，從可升壓工況取最低谷值與最高峰值並保留前級條件。',
          'Group valid boost cases by the same Po. Retain PFC settings behind the lowest trough and highest crest.'
        ),
        s.grid === 'fast'
          ? t('每組以谷值與峰值驅動 LLC。', 'Feed both extrema into the LLC.')
          : t('每組另取谷值那組的母線設定點。', 'Also include the bus target of the trough case.') +
            (s.grid === 'fine'
              ? t('加密時再沿該半週取六個相位。', ' Refined mode adds six phases on that half-cycle.')
              : ''),
        'Vend = max(Vcut, n·Vo/(b·Mmax)) · tlink ≤ Cbus·max(0, Vlow² − Vend²)/(2·Pbus)',
        t(
          '保持上限只在最低谷值起算，採該谷值對應的母線電容。谷值無合格根時記 0。截止點另查，未到截止前若已失去調壓能力，不可沿用純電容時間。',
          'The hold bound starts at the lowest trough with the corresponding capacitance for that load. No valid trough root gives zero. Cutoff is checked separately. Capacitor-only time cannot be credited beyond regulation.'
        ),
        t(
          '只考慮定功率能量與 FHA 增益，未以 Cr、電流、保護或暫態進一步縮短時間。不是整機保持時間保證。',
          'Only constant-power energy and FHA gain are counted. Cr, current limits, protection and dynamics can shorten usable time. This is not a system guarantee.'
        ),
      ]);
    return items;
  }
  A.notes = notes;
})(globalThis.PEWCA);
