/* PE.LAB 4.4 | Shared-rail pulse response, current in A, time in µs.
   TI AN-1733 p. 3 describes capacitor current deficit and ESR/ESL:
   https://www.ti.com/lit/an/snoa507/snoa507.pdf#page=3
   The delayed moving average is an illustrative current-source model.
   No control-loop prediction, voltage-dependent load, ESL, UVLO or current limit. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PEPulse = factory();
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';
  const defaults = Object.freeze({
    baseKW: 10, railV: 48, stepPct: 50, riseUs: 20, plateauUs: 300,
    delayUs: 20, rampUs: 100, capMF: 20, esrMOhm: 0.3
  });

  // Stable quadratic roots, including the linear case. The zero polynomial
  // has no isolated turning points and its endpoints are already sampled.
  function roots(a,b,c) {
    const scale = Math.max(Math.abs(a),Math.abs(b),Math.abs(c));
    if (!scale) return [];
    a /= scale; b /= scale; c /= scale;
    if (Math.abs(a) < 1e-14) return b ? [-c/b] : [];
    const d = b*b - 4*a*c;
    if (d < 0) return [];
    const q = -0.5*(b + (b >= 0 ? 1 : -1)*Math.sqrt(d));
    return q ? [q/a,c/q] : [0];
  }

  function solve(options={}) {
    if (!options || typeof options !== 'object' || Array.isArray(options))
      throw new RangeError('請提供母線與負載參數。');
    const p = {...defaults,...options};
    // These broad bounds guard numeric resolution, not equipment ratings.
    for (const k of Object.keys(defaults)) {
      if (!Number.isFinite(p[k]) || p[k]<0 || p[k]>1e12 || (p[k]>0 && p[k]<1e-9))
        throw new RangeError(k+' 超出計算範圍。');
    }
    const {baseKW,railV,stepPct,riseUs,plateauUs,delayUs,rampUs,capMF,esrMOhm} = p;
    if (!(baseKW>0 && railV>0 && capMF>0 && riseUs>0))
      throw new RangeError('基準功率、母線電壓、電容與上升時間必須大於零。');
    const baseA=1000*baseKW/railV, stepA=baseA*stepPct/100;
    const peakA=baseA+stepA, peakKW=baseKW*(1+stepPct/100);
    const fallStart=riseUs+plateauUs, loadEnd=fallStart+riseUs;
    const signalEnd=loadEnd+delayUs+rampUs;
    const smallest=Math.min(...[riseUs,plateauUs,delayUs,rampUs].filter(x=>x>0));
    if (signalEnd/smallest>1e10) throw new RangeError('時間尺度差距過大，請檢查單位。');
    const pad=.06*signalEnd, startUs=-pad, endUs=signalEnd+pad;
    const knots=[0,riseUs,fallStart,loadEnd];
    const shape=t=>t<=0 || t>=loadEnd ? 0 : t<riseUs ? t/riseUs
      : t<=fallStart ? 1 : (loadEnd-t)/riseUs;

    // Integrate f(t-lag) with 0 <= lag <= span. Each portion is linear.
    // 'tailUs' integrates (1-lag/span) f(t-lag), also exactly on each piece.
    function integral(t,span,weighted) {
      if (span===0 || t<=0 || t-span>=loadEnd) return 0;
      let sum=0;
      for (let k=0;k<3;k++) {
        const lo=Math.max(0,t-knots[k+1]), hi=Math.min(span,t-knots[k]);
        if (hi<=lo) continue;
        const a=shape(t-lo), b=shape(t-hi);
        if (weighted) {
          const wa=(span-lo)/span, wb=(span-hi)/span;
          sum+=(hi-lo)*(2*a*wa + a*wb + b*wa + 2*b*wb)/6;
        } else sum+=(hi-lo)*(a+b)/2;
      }
      return sum;
    }
    function at(tUs) {
      if (!Number.isFinite(tUs)) throw new RangeError('時間必須為有限數值。');
      const active=tUs>0 && tUs<signalEnd;
      const y=tUs-delayUs, l=active ? shape(tUs) : 0;
      const s=!active ? 0 : rampUs===0 ? shape(y)
        : Math.min(1, integral(y,rampUs,false)/rampUs);
      // By swapping the order of integration, cumulative current deficit is
      // the pulse area in the latest delay, plus a triangularly weighted
      // tail over the preceding ramp window. This avoids subtracting two
      // nearly equal long-plateau integrals. Cumulative charge fully recovers.
      const tailUs=active ? integral(tUs,delayUs,false)+integral(y,rampUs,true) : 0;
      const chargeMC=stepA*tailUs*1e-3; // A·µs → mC
      const deficitA=stepA*(l-s), esrDropV=deficitA*esrMOhm*1e-3;
      const capV=railV-chargeMC/capMF;
      return {tUs,loadA:baseA+stepA*l,sourceA:baseA+stepA*s,deficitA,
        voltageV:capV-esrDropV,capV,esrDropV,chargeMC};
    }

    // Exact breakpoints and all isolated extrema supplement the screen grid.
    // In x=(t-start)/h, load minus supply is a quadratic ax²+bx+c.
    // For voltage extrema solve i(x)+(ESR·C/h)i'(x)=0; mΩ·mF = µs.
    const cuts=[...new Set(knots.flatMap(t=>[t,t+delayUs,t+delayUs+rampUs]))].sort((a,b)=>a-b);
    const times=new Set([startUs,endUs,...cuts]);
    for (let i=1;i<320;i++) times.add(startUs+i*(endUs-startUs)/320);
    for (let i=1;i<cuts.length;i++) {
      const t=cuts[i-1], h=cuts[i]-t;
      const c=at(t).deficitA, m=at(t+h/2).deficitA, e=at(cuts[i]).deficitA;
      const a=2*(c+e-2*m), b=e-c-a, rc=esrMOhm*capMF/h;
      for (const x of [...roots(a,b,c),...roots(a,b+2*a*rc,c+b*rc),
        ...(a ? [-b/(2*a)] : [])]) {
        if (x>0 && x<1) times.add(t+x*h);
      }
      // Even when a short edge is invisible on the screen grid, retain it.
      for (let j=1;j<12;j++) times.add(t+j*h/12);
    }
    const samples=[...times].sort((a,b)=>a-b).map(at);
    let low=at(0), high=low, maxDeficitA=0, peakChargeMC=0, peakSourceA=baseA;
    for (const pt of samples) {
      if (pt.voltageV<low.voltageV) low=pt;
      if (pt.voltageV>high.voltageV) high=pt;
      maxDeficitA=Math.max(maxDeficitA,pt.deficitA);
      peakChargeMC=Math.max(peakChargeMC,pt.chargeMC);
      peakSourceA=Math.max(peakSourceA,pt.sourceA);
    }
    const minV=low.voltageV, maxV=high.voltageV;
    const droopV=railV-minV, overshootV=maxV-railV;
    return {startUs,endUs,signalEndUs:signalEnd,loadEndUs:loadEnd,
      baseA,peakA,stepA,peakKW,peakSourceA,maxDeficitA,peakChargeMC,
      minV,maxV,droopV,overshootV,minTimeUs:low.tUs,maxTimeUs:high.tUs,
      // The 10% deviation flag is a modeling warning, not a hardware limit.
      largeSignal:Math.max(droopV,overshootV)>0.1*railV,invalid:minV<=0,
      sample:at,samples};
  }
  return Object.freeze({defaults,solve});
});
