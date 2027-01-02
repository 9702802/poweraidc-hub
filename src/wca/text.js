/* Bilingual copy and conventions shared by the interface, the CSV and the print report. */
(function (A) {
  'use strict';
  let lang = 'zh';
  const t = (zh, en) => (lang === 'en' ? en : zh);
  const fieldText = (k, kind) => {
    const o = A.fields[k];
    if (k === 'l' && kind === 'flyback') return t('一次側激磁電感', 'Primary magnetizing L');
    if (k === 'power' && kind === 'pfc') return t('直流母線負載', 'Bus load');
    if (k === 'power' && kind === 'chain') return t('LLC 輸出功率', 'LLC output');
    if (k === 'pkLim' && kind === 'chain') return t('PFC 電感峰值上限', 'PFC peak limit');
    return o ? o[lang] : k;
  };
  const met = {
    pk: ['電感峰值', 'Peak current', 'A'],
    ccm: ['CCM 電流裕量', 'CCM headroom', 'A'],
    boundary: ['臨界輸出電流', 'Boundary load', 'A'],
    ripple: ['電感漣波 ΔI', 'Ripple ΔI', 'A p-p'],
    valley: ['谷值電流', 'Valley current', 'A'],
    rms: ['電感有效值', 'Inductor RMS', 'A'],
    duty: ['導通占空比', 'Duty ratio', '%'],
    off: ['整流導通占比', 'Rectifier duty', '%'],
    idle: ['零電流占比', 'Idle interval', '%'],
    onNs: ['導通時間', 'On-time', 'ns'],
    inAvg: ['平均輸入電流', 'Mean input current', 'A'],
    swV: ['理想開關阻斷電壓', 'Ideal switch blocking', 'V'],
    swRms: ['開關有效值', 'Switch RMS', 'A'],
    recV: ['整流器反向電壓', 'Rectifier blocking', 'V'],
    recRms: ['整流器有效值', 'Rectifier RMS', 'A'],
    recPk: ['整流器峰值', 'Rectifier peak', 'A'],
    critL: ['臨界有效電感', 'Critical inductance', 'µH'],
    vCap: ['純電容漣波', 'Capacitive ripple', 'mV p-p'],
    vRipple: ['輸出漣波上界', 'Ripple bound', 'mV p-p'],
    reflect: ['一次側反射電壓', 'Reflected voltage', 'V'],
    dB: ['磁通密度擺幅', 'Flux swing', 'mT'],
    bPk: ['線性磁通峰值', 'Peak flux (linear)', 'mT'],
    demag: ['次側傳能時間', 'Secondary conduction', 'µs'],
    low: ['母線谷值', 'Bus trough', 'V'],
    high: ['母線峰值', 'Bus crest', 'V'],
    hold: ['電容保持時間', 'Capacitor hold-up', 'ms'],
    linkedHold: ['兩級保持上限', 'Coupled hold-up', 'ms'],
    busPP: ['母線漣波', 'Bus ripple', 'V p-p'],
    cutMargin: ['谷值到截止裕量', 'Trough − cutoff', 'V'],
    headroom: ['升壓裕量¹', 'Boost margin¹', 'V'],
    iLine: ['市電電流基波', 'Line fundamental', 'A RMS'],
    otherRms: ['整流器有效值', 'Boost diode RMS', 'A'],
    lineDevice: ['單顆工頻器件', 'Line device RMS', 'A'],
    lightPct: ['非連續相位占比', 'DCM samples', '%'],
    pow: ['母線負載功率', 'Bus load', 'W'],
    pin: ['交流輸入功率', 'AC input', 'W'],
    margin: ['增益裕量', 'Gain headroom', '%'],
    f: ['穩壓工作頻率', 'Regulating frequency', 'kHz'],
    phi: ['穩壓點阻抗角', 'Operating ∠Zin', '°'],
    crPk: ['Cr 絕對峰值', 'Cr absolute peak', 'V'],
    ir: ['槽路電流', 'Tank current', 'A RMS'],
    up: ['升增益裕量', 'Upper gain margin', '%'],
    down: ['降增益裕量', 'Lower gain margin', '%'],
    need: ['目標增益', 'Required gain', '×'],
    gMax: ['可用增益上界', 'Available gain ceiling', '×'],
    gMin: ['可用增益下界', 'Available gain floor', '×'],
    fr: ['串聯諧振頻率', 'Series resonance', 'kHz'],
    fz: ['感容分界頻率', 'Phase boundary', 'kHz'],
    band: ['可用感性頻寬', 'Inductive bandwidth', 'kHz'],
    floorPhase: ['頻率下限阻抗角', '∠Zin at lower limit', '°'],
    crAC: ['Cr 交流峰值', 'Cr AC peak', 'V'],
    Q: ['負載品質因數', 'Loaded Q', ''],
    rac: ['反射交流負載', 'AC resistance', 'Ω'],
    headHz: ['距最近頻率限制', 'Frequency headroom', 'kHz'],
    vFloor: ['增益所需最低母線', 'Minimum bus for gain', 'V'],
  };
  function label(k, g, s) {
    if (g === 'flyback' && k === 'pk') return t('激磁電流峰值', 'Peak magnetizing I');
    if (g === 'flyback' && k === 'rms') return t('激磁電流有效值', 'Magnetizing RMS');
    if (g === 'pfc' && s?.pfcType === 'tt') {
      if (k === 'swRms') return t('高頻上管有效值', 'HF upper RMS');
      if (k === 'otherRms') return t('高頻下管有效值', 'HF lower RMS');
    }
    return t(...met[k]);
  }
  const mode = (m) =>
    ({
      DCM: 'DCM',
      BCM: 'BCM',
      CCM: 'CCM',
      MIXED: t('部分相位 DCM', 'Partial DCM'),
      DEPLETED: t('母線能量不足', 'Bus depleted'),
      NO_BOOST: t('升壓條件失效', 'Boost infeasible'),
      IND: t('感性區有解', 'Inductive root'),
      EDGE: t('相角臨界', 'Zero phase'),
      NO_BAND: t('無感性頻帶', 'No inductive band'),
      LOW_GAIN: t('增益不足', 'Insufficient gain'),
      HIGH_GAIN: t('增益過高', 'Excess gain'),
    })[m] || m;
  const caption = (id) =>
    ({
      main: t('前級 PFC', 'PFC stage'),
      tank: t('後級 LLC', 'LLC stage'),
      outage: t('截止點 LLC', 'LLC at cutoff'),
    })[id];
  function number(v, digits = 5) {
    if (!Number.isFinite(v)) return '—';
    if (Math.abs(v) < 1e-12) return '0';
    return Math.abs(v) >= 1e6 || Math.abs(v) < 1e-4 ? v.toExponential(3) : String(+v.toPrecision(digits));
  }
  const count = (n) => n.toLocaleString('en-US');
  function describeError([code, key], kind) {
    const f = A.fields[key];
    if (code === 'number')
      return (
        fieldText(key, kind) +
        t('需填入', ' requires ') +
        f.lo +
        ' – ' +
        f.hi +
        ' ' +
        f.unit +
        (f.integer ? t('，限整數', ' (integer)') : '')
      );
    if (code === 'order')
      return fieldText(key, kind) + t('需符合 最小 ≤ 標稱 ≤ 最大。', ' must satisfy min ≤ nominal ≤ max.');
    return (
      {
        stepDown: t('Buck 的最低輸入必須高於最高輸出。', 'Buck requires Vin min > Vo max.'),
        stepUp: t('Boost 的最高輸入必須低於最低輸出。', 'Boost requires Vin max < Vo min.'),
        freq: t('控制器頻率上限必須大於下限。', 'Maximum frequency must exceed minimum.'),
        slow: t(
          '開關頻率須至少為電網頻率的 20 倍，才適用於此準靜態模型。',
          'This quasi-static model requires fs ≥ 20 × line frequency.'
        ),
        format: t('規格檔版本或欄位不符，未載入。', 'Invalid or incompatible case. Nothing imported.'),
      }[code] || t('數值超出可計算範圍。', 'Outside the numerical domain.')
    );
  }
  const gridName = (k) =>
    ({ fast: t('端點', 'Corners'), std: t('標準', 'Standard'), fine: t('加密', 'Refined') })[k];
  function warnings(s, r) {
    const list = [];
    const chain = s.kind === 'chain';
    const p = r.groups.main;
    if (A.hasP(s.kind)) {
      if (p.fail)
        list.push(
          t(
            p.fail + ' 組母線能量或升壓條件失效，缺少開關應力與後級結果。先檢查母線設定、電容及輸入峰值。',
            p.fail +
              ' cases lack boost headroom or energy. Switch stress and downstream results excluded. Review bus, capacitance and AC peak.'
          )
        );
      if (p.stats.cutMargin?.min <= 0)
        list.push(
          t(
            '至少一組母線谷值已到截止電壓，保持時間為零。',
            'At least one bus trough is at or below the cutoff. No hold-up remains.'
          )
        );
      if (p.modes.MIXED)
        list.push(
          t(
            '部分相位越過 CCM 邊界，以禁止反向電流的 DCM 三角波估算，請核對實際控制方式。',
            'Some phases leave CCM. DCM uses zero-current clamping. Check the real controller.'
          )
        );
    } else if (!A.hasL(s.kind)) {
      if (p.modes.DCM)
        list.push(
          t(
            '有 ' + p.modes.DCM + ' 組進入 DCM。CCM 裕量為負表示已越界，單向模型的谷值為零。',
            p.modes.DCM +
              ' cases enter DCM. Negative CCM headroom means crossing the boundary. Valley current clamps to zero.'
          )
        );
      if (p.modes.BCM)
        list.push(
          t(
            '有工況正好在臨界點，若要求全程 CCM，請增加裕量。',
            'Some samples lie at the boundary. Add headroom for strict CCM.'
          )
        );
    }
    for (const [id, g] of Object.entries(r.groups)) {
      const title = chain ? caption(id) + ' · ' : '';
      if (!g.count) {
        list.push(title + t('沒有可評估的工況。', 'No eligible cases.'));
        continue;
      }
      if (g.kind === 'llc') {
        if (g.fail)
          list.push(
            title +
              t(
                g.fail + ' 組在控制頻帶內找不到合格的感性穩壓點。這些組合不列入工作頻率與 Cr 應力統計。',
                g.fail +
                  ' cases have no inductive regulating point. Operating frequency and Cr stress exclude them.'
              )
          );
        if (g.capReach)
          list.push(
            title +
              t(
                g.capReach + ' 組的目標增益也落在容性區或其邊界，不能只看增益。',
                g.capReach +
                  ' targets intersect the capacitive region or its boundary. Gain alone is insufficient.'
              )
          );
        if (g.stats.floorPhase?.min < 0)
          list.push(
            title +
              t(
                '控制器下限涵蓋容性區。啟動、掃頻及保護邏輯要另行核對。',
                'The lower frequency limit enters a capacitive region. Check start-up, frequency sweeps and protection separately.'
              )
          );
      }
      const over = Object.entries(g.stats).filter(
        ([k, v]) => v.bad > 0 && !['ccm', 'margin', 'band', 'cutMargin', 'headroom'].includes(k)
      );
      if (over.length)
        list.push(
          title +
            t('超出設定限制：', 'Outside limits: ') +
            over.map(([k, v]) => label(k, g.kind, s) + ' (' + v.bad + '/' + v.count + ')').join(' · ')
        );
    }
    return list;
  }
  function summary(s, r) {
    const sections = Object.values(r.groups);
    const blocked = sections.some((g) => g.fail || !g.count);
    const limit = sections.some((g) => Object.entries(g.stats).some(([k, v]) => v.bad && k !== 'ccm'));
    const caution = sections.some(
      (g) =>
        g.modes.DCM || g.modes.BCM || g.modes.MIXED || g.stats.floorPhase?.min < 0 || g.stats.margin?.min <= 0
    );
    return blocked
      ? [2, t('部分工況無解', 'Infeasible cases')]
      : limit
        ? [2, t('超出限制', 'Limit exceeded')]
        : caution
          ? [1, t('需核對模式', 'Review mode')]
          : [0, t('樣點內符合限制', 'Within sampled limits')];
  }
  Object.assign(A, {
    setLang: (v) => {
      lang = v;
    },
    t,
    fieldText,
    label,
    met,
    mode,
    caption,
    number,
    count,
    describeError,
    gridName,
    warnings,
    summary,
  });
})(globalThis.PEWCA);
