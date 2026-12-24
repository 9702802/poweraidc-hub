// Ideal diode buck, boost and inverting stages. The interleaved stages
// share a DC source, a single output filter, and a common return.
(function () {
  'use strict';

  const steel = '#51697a', amber = '#ffda53', cyan = '#53dfda', violet = '#ac9cff';
  const shared = '#c5edf5', ink = '#d6e6f1', muted = '#8ba3b4';
  const phaseColor = s => s === 'ON' ? amber : s === 'OFF' ? cyan : steel;
  const merge = (a, b) => a === steel ? b : b === steel || a === b ? a : shared;
  const sub = s => `<tspan dy="4" font-size="75%">${s}</tspan>`;
  const coil = 'a10 13 0 0 1 20 0'.repeat(4);
  const verticalCoil = 'a13 10 0 0 1 0 20'.repeat(4);
  const resistor = 'l-10 5.5 20 11 -20 11 20 11 -20 11 20 11 -10 5.5';
  const horizontalR = 'l-5.5 -10 -11 20 -11 -20 -11 20 -11 -20 -11 20 -5.5 -10';

  globalThis.BasicCircuit = function (type, state, state2) {
    const dual = type === 'buck2' || type === 'boost2';
    const buck = type === 'buck' || type === 'buck2';
    const boost = type === 'boost' || type === 'boost2';
    const negative = type === 'inverting';
    if (!(buck || boost || negative)) return '';
    const parts = [], dots = [];
    const wire = (d, c, width = c === steel ? 2.2 : 2.5) =>
      parts.push(`<path d="${d}" stroke="${c}" stroke-width="${width}"/>`);
    const pin = (x, y, c) => parts.push(`<circle cx="${x}" cy="${y}" r="4" fill="${c}"/>`);
    const label = (x, y, text, c = ink, anchor = 'middle') =>
      parts.push(`<text x="${x}" y="${y}" text-anchor="${anchor}" style="font-size:${dual ? 16 : 18}px;fill:${c === steel ? muted : c}">${text}</text>`);
    function flow(d, c, count, reverse = false, duration = 1.9) {
      if (c === steel) return;
      const direction = reverse ? ' calcMode="linear" keyPoints="1;0" keyTimes="0;1"' : '';
      for (let i = 0; i < count; i++) {
        const offset = (duration * (i + .35) / count).toFixed(3);
        dots.push(`<g><animateMotion path="${d}" dur="${duration}s" begin="-${offset}s" repeatCount="indefinite"${direction}/><circle r="6.5" fill="${c}" opacity=".22"/><circle r="3.3" fill="#fff"/></g>`);
      }
    }
    function source(x, y, c, horizontal = false) {
      parts.push(`<circle cx="${x}" cy="${y}" r="20" stroke="${c}" stroke-width="2.5"/>`);
      wire(horizontal ? `M${x - 13} ${y}h10m-5 -5v10m11 -5h10` :
        `M${x - 5} ${y - 8}h10m-5 -5v10m-5 11h10`, c, 2);
      label(31, y + 6, 'V' + sub('in'), c);
    }
    function ground(x, y) {
      wire(`M${x} ${y}v11m-13 0h26m-22 6h18m-13 6h8`, muted, 2);
    }
    // A diode's positive x axis points from anode to cathode.
    function diode(x, y, angle, c) {
      parts.push(`<g transform="translate(${x} ${y}) rotate(${angle})"><path d="M-12 -12V12L12 0Z" fill="${c}"/><path d="M12 -13V13" stroke="${c}" stroke-width="3"/></g>`);
    }
    function blade(x, y, angle, c, side = -1) {
      const h = dual ? 21 : 25;
      parts.push(`<g transform="translate(${x} ${y}) rotate(${angle})">`);
      wire(c === steel ? `M${-h} 0l${1.73 * h} ${side * h}` : `M${-h} 0H${h}`, c, 3);
      pin(-h, 0, c);
      pin(h, 0, c);
      parts.push('</g>');
    }

    function single() {
      const live = phaseColor(state);
      const input = boost || state === 'ON' ? live : steel;
      const shunt = negative || (buck ? state === 'OFF' : state === 'ON') ? live : steel;
      const supply = buck || state === 'OFF' ? live : steel;
      // Without output injection the capacitor must supply R. Otherwise
      // its instantaneous current could have either sign within a state.
      const cap = supply === steel ? violet : steel;
      const load = supply === steel ? violet : supply;
      source(76, 136, input);
      ground(260, 212);
      const start = 'M76 116V60' + (boost ? 'H127' + coil : '') + 'H260';
      if (boost) {
        wire(start, input);
      } else {
        wire('M76 116V60H142M192 60H260', input);
        blade(167, 60, 0, input);
      }
      label(167, 26, boost ? 'L' : 'Q', input);
      label(260, 32, 'SW', live);
      wire('M260 212H76V156', input);

      const down = negative ? 'V96' + verticalCoil + 'V212' : 'V212';
      if (buck) {
        wire('M260 60V124M260 148V212', shunt);
        diode(260, 136, -90, shunt);
      } else if (boost) {
        wire('M260 60V111M260 161V212', shunt);
        blade(260, 136, -90, shunt);
      } else {
        wire('M260 60' + down, shunt);
      }
      label(285, 142, buck ? 'D' : boost ? 'Q' : 'L', shunt, 'start');

      const transfer = (buck ? 'H315' + coil : '') + 'H462';
      if (buck) {
        wire('M260 60' + transfer, supply);
      } else {
        wire('M260 60H343M367 60H462', supply);
        diode(355, 60, negative ? 180 : 0, supply);
      }
      label(355, 32, buck ? 'L' : 'D', supply);
      wire('M462 212H260', supply);
      pin(260, 60, live);
      pin(260, 212, live);
      const throughR = 'H556V103' + resistor + 'V212H462';
      wire('M462 60' + throughR, load);
      wire('M462 130V60M462 212V142M444 130h36M444 142h36', cap);
      pin(462, 60, load);
      pin(462, 212, load);
      label(487, 142, 'C' + sub('o'), cap, 'start');
      label(581, 142, 'R', load, 'start');
      label(510, 32, 'V' + sub('out'));
      label(584, 66, negative ? '−' : '+');
      label(584, 218, negative ? '+' : '−');

      // The negative-output return runs up through R, left through D
      // and down through L. Keep the inductor current positive in both states.
      if (supply !== steel) {
        if (negative) {
          flow('M260 60H462' + throughR + 'H260', supply, 13, true);
          flow('M260 60' + down, shunt, 3);
        } else {
          const freewheel = input === steel;
          const path = (freewheel ? 'M260 212V60' : start) + transfer + throughR + 'H260';
          flow(path + (freewheel ? '' : 'H76V156'), live, freewheel ? 15 : 20);
        }
      } else {
        flow(start + down + 'H76V156', input, 10);
        flow('M462 130V60' + throughR + 'V142', cap, 9, negative);
      }
    }

    function interleaved() {
      // Mirror both phases around a horizontal return. This keeps the
      // two switch nodes separate without crossing a power conductor.
      const phases = [state, state2].map((s, i) => {
        const live = phaseColor(s);
        const input = boost || s === 'ON' ? live : steel;
        const output = buck || s === 'OFF' ? live : steel;
        const shunt = (buck ? s === 'OFF' : s === 'ON') ? live : steel;
        const side = i ? 1 : -1;
        const y = 126 + side * 80, mid = 126 + side * 40;
        const textY = i ? 234 : 23;
        const suffix = sub(i ? 'B' : 'A');
        const fromSource = `M76 126V${y}` + (boost ? 'H126' + coil : '') + 'H268';
        const toLoad = (buck ? 'H327' + coil : '') + 'H558V158';
        if (buck) {
          wire(`M76 126V${y}H145M187 ${y}H268`, input);
          blade(166, y, 0, input, -side);
          wire(`M268 126V${mid - 12 * side}M268 ${mid + 12 * side}V${y}`, shunt);
          diode(268, mid, 90 * side, shunt);
          wire(`M268 ${y}` + toLoad, output);
        } else {
          wire(fromSource, input);
          wire(`M268 126V${mid - 21 * side}M268 ${mid + 21 * side}V${y}`, shunt);
          blade(268, mid, 90 * side, shunt, side);
          wire(`M268 ${y}H355M379 ${y}H558V158`, output);
          diode(367, y, 0, output);
        }
        pin(268, y, live);
        label(166, textY, (buck ? 'Q' : 'L') + suffix, input);
        label(268, textY, 'SW' + suffix, live);
        label(367, textY, (buck ? 'L' : 'D') + suffix, output);
        label(295, mid + 5, (buck ? 'D' : 'Q') + suffix, shunt, 'start');
        const start = input === steel ? `M268 126V${y}` : fromSource;
        flow(start + (output === steel ? 'V126' : toLoad), live,
          output === steel ? 6 : input === steel ? 8 : 11);
        return { input, output };
      });

      // Draw each shared path once. Mixed ON/OFF currents share one color
      // and never create a second, opposing set of particles.
      const input = merge(phases[0].input, phases[1].input);
      const output = merge(phases[0].output, phases[1].output);
      const cap = output === steel ? violet : steel;
      const load = output === steel ? violet : output;
      const bus = merge(input, output);
      source(166, 126, input, true);
      wire('M268 126H186M146 126H76', input);
      flow('M268 126H186', input, 2, false, .52);
      flow('M146 126H76', input, 2, false, .46);
      pin(76, 126, input);
      ground(346, 126);
      wire('M405 126H268', output);
      pin(268, 126, bus);
      pin(346, 126, output);
      const loadPath = 'H515' + horizontalR + 'H405V126';
      wire('M558 158' + loadPath, load);
      wire('M405 126V94H476M488 94H558M476 77V111M488 77V111', cap);
      if (cap === violet) {
        wire('M558 94V158', cap);
        flow('M488 94H558V158' + loadPath + 'V94H476', cap, 8);
      } else {
        flow('M558 158' + loadPath + 'H268', output, 6);
      }
      pin(405, 126, load);
      pin(558, 94, merge(phases[0].output, cap));
      pin(558, 158, load);
      label(482, 69, 'C' + sub('o'), cap);
      label(482, 189, 'R', load);
      label(482, 131, 'V' + sub('out'));
      label(426, 131, '−');
      label(537, 131, '+');
    }

    if (dual) interleaved();
    else single();
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 252" width="100%" style="height:auto" class="cl-circuit" fill="none" stroke-linecap="round" stroke-linejoin="round" font-family="system-ui,sans-serif" font-weight="500">${parts.join('')}<g opacity="0"><set attributeName="opacity" to="1" begin="0s" dur="indefinite"/>${dots.join('')}</g></svg>`;
  };
})();

;
// PE.LAB — isolated converters and the two-inductor SEPIC.
(function () {
  'use strict';

  const steel = '#51697a', amber = '#ffda53', cyan = '#53dfda', violet = '#ac9cff';
  const ink = '#d6e6f1', muted = '#8ba3b4';
  const sub = s => `<tspan dy="4" font-size="75%">${s}</tspan><tspan dy="-4">&#8203;</tspan>`;
  const ratio = `n = N${sub('s')}/N${sub('p')}`;

  // All paths run in the reference current direction. Reverse only the
  // animation when an individual SEPIC winding current changes sign.
  globalThis.SpecialCircuit = function (type, state, state2, sample = {}) {
    const on = state === 'ON', off = state === 'OFF';
    const live = on ? amber : off ? cyan : violet;
    const forward = type === 'forward';
    const parts = [], dots = [];
    const stroke = (d, color, width = color === steel ? 2.2 : 2.5) =>
      parts.push(`<path d="${d}" stroke="${color}" stroke-width="${width}"/>`);
    const pin = (x, y, color, r = 4) =>
      parts.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`);
    const label = (x, y, text, color = ink, anchor = 'middle', size = 18) =>
      parts.push(`<text x="${x}" y="${y}" text-anchor="${anchor}" style="font-size:${size}px;fill:${color === steel ? muted : color}">${text}</text>`);
    function flow(d, color, count, sign = 1) {
      if (color === steel || !sign) return;
      const reverse = sign < 0 ? ' calcMode="linear" keyPoints="1;0" keyTimes="0;1"' : '';
      for (let i = 0; i < count; i++) {
        dots.push(`<g><animateMotion path="${d}" dur="1.9s" begin="-${(1.9 * i / count).toFixed(3)}s" repeatCount="indefinite"${reverse}/><circle r="6.5" fill="${color}" opacity=".22"/><circle r="3.3" fill="#fff"/></g>`);
      }
    }
    function source(color) {
      parts.push(`<circle cx="76" cy="136" r="20" stroke="${color}" stroke-width="2.5"/>`);
      stroke('M71 128h10M76 123v10M71 144h10', color, 2);
      label(31, 142, 'V' + sub('in'), color);
      stroke('M76 212v11m-13 0h26m-22 6h18m-13 6h8', muted, 2);
    }
    function blade(x, cy, h, color) {
      const hi = cy - h, lo = cy + h;
      stroke(on ? `M${x} ${lo}V${hi}` : `M${x} ${lo}l${-h} ${-1.73 * h}`, color, 3);
      pin(x, hi, color); pin(x, lo, color);
      label(x + 25, cy + 6, 'Q', color);
    }
    function diode(x, y, name, color, up = false) {
      parts.push(`<g transform="translate(${x} ${y}) rotate(${up ? -90 : 0})"><path d="M-12 -12V12L12 0Z" fill="${color}"/><path d="M12 -13V13" stroke="${color}" stroke-width="3"/></g>`);
      label(up ? x - 27 : x, up ? y + 6 : 32, name, color);
    }
    // When output current is supplied only by Co, its direction is known.
    // Otherwise the capacitor may be charging or discharging within a state.
    function output(supply) {
      const cap = supply === steel ? violet : steel;
      const load = supply === steel ? violet : supply;
      const rPath = 'H556V103l-10 5.5 20 11 -20 11 20 11 -20 11 20 11 -10 5.5V212H462';
      stroke('M462 60' + rPath, load);
      stroke('M462 130V60M462 212V142M444 130h36M444 142h36', cap);
      pin(462, 60, load); pin(462, 212, load);
      label(487, 142, 'C' + sub('o'), cap, 'start');
      label(581, 142, 'R', load, 'start');
      label(510, 32, 'V' + sub('out'));
      label(584, 66, '+'); label(584, 218, '−');
      if (cap === violet) flow('M462 130V60' + rPath + 'V142', load, 9);
      else flow('M462 60' + rPath, load, 7);
    }
    function isolated() {
      const primary = on ? amber : steel;
      const sec = forward ? primary : off ? cyan : steel;
      const supply = off || (forward && on) ? live : steel;
      source(primary);
      // With the dot at the lower end of Ns, flyback rectification occurs
      // during OFF. Both dots are at the upper ends in a forward converter.
      const np = 'M76 116V60H211V74' + 'a10 7 0 0 1 0 14'.repeat(4) + 'V152';
      const back = 'M211 192V212H76V156';
      stroke(np, primary); stroke(back, primary);
      blade(211, 172, 20, primary);
      flow(np + 'V192V212H76V156', primary, 10);
      stroke('M233 71V133M239 71V133', muted, 2.6);
      pin(199, 73, ink, 3.7);
      pin(273, forward ? 73 : 131, ink, 3.7);
      label(236, 32, ratio, ink, 'middle', 17);
      const ns = 'V130' + 'a10 7 0 0 1 0 -14'.repeat(4) + 'V60';
      stroke('M261 212' + ns, sec);
      if (forward) {
        // Equal-turn demagnetization winding. Ideal reset is represented
        // without a load-current trace: the model neglects exciting current.
        const nr = 'M155 60V74' + 'a10 7 0 0 1 0 14'.repeat(4) + 'V160M155 184V212';
        stroke(nr, steel);
        stroke('M177 71V133M183 71V133', muted, 2.6);
        pin(143, 131, ink, 3.7);
        pin(155, 60, primary); pin(155, 212, primary);
        diode(155, 172, 'D' + sub('r'), steel, true);
        label(131, 32, 'Ideal reset', muted, 'middle', 17);
        label(155, 238, 'N' + sub('r') + ' = N' + sub('p'), muted, 'middle', 16);
        const free = off ? cyan : steel;
        stroke('M261 60H291M315 60H344M344 212H261', sec);
        diode(303, 60, 'D' + sub('1'), sec);
        stroke('M344 212V148M344 124V60', free);
        diode(344, 136, 'D' + sub('2'), free, true);
        const choke = 'H364' + 'a10 13 0 0 1 20 0'.repeat(4) + 'H462';
        stroke('M344 60' + choke + 'M462 212H344', supply);
        pin(344, 60, supply); pin(344, 212, supply);
        label(404, 32, 'L', supply);
        flow(on ? 'M462 212H261' + ns + 'H344' + choke : 'M462 212H344V60' + choke, supply, on ? 11 : 8);
      } else {
        label(178, 108, 'L' + sub('m'), primary);
        stroke('M261 60H349M373 60H462M462 212H261', sec);
        diode(361, 60, 'D', sec);
        flow('M462 212H261' + ns + 'H462', sec, 11);
      }
      output(supply);
    }
    function sepic() {
      const idle = !on && !off;
      const sign = i => !Number.isFinite(i) ? (idle ? 0 : 1) : Math.abs(i) < 1e-9 ? 0 : Math.sign(i);
      const i1 = sign(sample.il), i2 = sign(sample.i2);
      const l1 = i1 ? live : steel, l2 = i2 ? live : steel;
      // iC1, positive from left to right, is -iL2 during ON and iL1
      // otherwise. In IDLE, iL1 = -iL2 may be nonzero in either direction.
      const ic = on ? -i2 : i1;
      const c1 = ic ? live : steel;
      const q = on ? amber : steel, d = off ? cyan : steel;
      source(l1);
      const input = 'M76 116V60H108' + 'a10 13 0 0 1 20 0'.repeat(4) + 'H214';
      const lower = 'V176' + 'a13 10 0 0 1 0 -20'.repeat(4) + 'V60';
      const back = 'M214 212H76V156';
      const link = 'M214 60H268M280 60H334';
      stroke(input, l1); stroke(back, l1);
      stroke('M334 212' + lower, l2);
      stroke('M214 212H334', on ? l2 : l1);
      stroke(link + 'M268 42V78M280 42V78', c1);
      stroke('M214 60V111M214 161V212', q);
      blade(214, 136, 25, q);
      stroke('M334 60H386M410 60H462M462 212H334', d);
      diode(398, 60, 'D', d);
      label(148, 32, 'L' + sub('1'), l1);
      label(274, 32, 'C' + sub('1'), c1);
      label(362, 142, 'L' + sub('2'), l2);
      for (const x of [214, 334]) {
        const node = on || off || ic ? live : steel;
        pin(x, 60, node); pin(x, 212, node);
      }
      flow(input, l1, 4, i1);
      flow(on ? back : 'M334 212H214H76V156', l1, on ? 4 : 6, i1);
      flow((on ? 'M214 212H334' : 'M334 212') + lower, l2, on ? 6 : 4, i2);
      flow(link, c1, 2, ic);
      flow('M214 60V212', q, 3);
      flow('M334 60H462', d, 3);
      flow('M462 212H334', d, 3);
      output(d);
    }
    if (type === 'sepic') sepic();
    else if (forward || type === 'flyback') isolated();
    else return '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 252" width="100%" style="height:auto" class="cl-circuit" fill="none" stroke-linecap="round" stroke-linejoin="round" font-family="system-ui,sans-serif" font-weight="500">${parts.join('')}${dots.join('')}</svg>`;
  };
})();

;
/* The three load examples use one common current scale and exactly one period. */
function peMiniCases(op,model){
 const rc=model.critical(op),sum=op.type==='sepic'
 const rows=[.5,1,2.25].map(f=>{
   const r=rc*f,z=model.solve({...op,r}),pick=u=>sum?z.sample(u).sum:z.sample(u).il
   return {r,z,low:pick(0),high:pick(op.d)}
 })
 const peak=Math.max(...rows.map(x=>x.high))
 for(const row of rows){
  const {low,high,z}=row
  const x=u=>(2+108*u).toFixed(3),y=v=>(30-26*v/peak).toFixed(3)
  const color={CCM:'#53dfda',BCM:'#ffda53',DCM:'#b6a5ff'}[z.mode]
  const end=x(1-z.idle)
  const path='M2 '+y(low)+'L'+x(op.d)+' '+y(high)+' '+end+' '+y(low)+'H110'
  row.svg='<svg width="112" height="34" viewBox="0 0 112 34" style="height:auto;width:100%;max-width:125px" aria-hidden="true">'+
   '<path d="M2 2V30H110V2" stroke="#465e73" fill="none"/>'+
   '<path d="'+path+'" stroke="'+color+'" stroke-width="2.1" stroke-linejoin="round" fill="none"/>'+
   '<circle cx="'+end+'" cy="'+y(low)+'" r="2.1" fill="'+color+'"/></svg>'
 }
 return rows
}
if(typeof module==='object'&&module.exports)module.exports=peMiniCases

;
/* PE.LAB circuit playground 4.6, self-contained view and bilingual controls */
;(()=>{
'use strict'
const host=document.getElementById('base47')
if(!host)return
const native=!!host.closest('#pelab-v2'), en=document.documentElement.dataset.lang==='en'
const t=(zh,eng)=>en?eng:zh
const $=id=>host.querySelector('#cl-'+id), all=s=>Array.from(host.querySelectorAll(s))
const icon=(name,size=18)=>{
 const d={
  buck:'M2 5h6l8 14h6M12 19h4v-5',boost:'M2 19h6L16 5h6m-5 5V5h-5',inverting:'M2 5h7l6 14h7M4 12h3m10 0h3',flyback:'M2 5h4a2 2 0 0 1 0 4 2 2 0 0 1 0 4 2 2 0 0 1 0 4H2M11 3v18m2-18v18M22 5h-4a2 2 0 0 0 0 4 2 2 0 0 0 0 4 2 2 0 0 0 0 4h4',forward:'M2 12h6M4 8l4 4-4 4M11 4v16m3-16v16m3-8h5m-3-3 3 3-3 3',sepic:'M1 13h4a2 2 0 0 1 4 0h1m0-6v12m4-12v12m0-6h4l4-5v10',
  buck2:'M2 5h5l5 7h8M2 12h5l5 7h8',boost2:'M2 12h6l5-7h8M2 19h6l5-7h8',
  reset:'M4 4v6h6m-6 0a8.5 8.5 0 1 1 1 7',save:'M12 2v13m-5-5 5 5 5-5M3 15v5h18v-5',wave:'M1 12h5l3-9 5 18 3-9h6',tune:'M3 6h7m4 0h7M3 17h11m4 0h3M10 3v6m6 5v6',next:'m5 5 10 7-10 7zM19 5v14',play:'M6 4v16l13-8z',pause:'M8 5v14m8-14v14',arrow:'m6 9 6 6 6-6',flow:'M2 12h5m10 0h5M7 7v10l10-5zM17 7v10',help:'M12 11v6m0-10v.5M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0'}
 return `<svg style="--icon-size:${size}px" width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${name==='pause'?3:1.8}"><path d="${d[name]}"/></svg>`
}
const cfg={
 buck:['Buck','降壓','Step-down',48,25,200,10,2.4],
 boost:['Boost','升壓','Step-up',12,50,150,22,18],
 inverting:['Buck–Boost','反相升降壓','Inverting',24,40,100,47,12],
 sepic:['SEPIC','非反相升降壓','Non-inverting',18,40,150,33,5,1,47],
 flyback:['Flyback','返馳式','Isolated',48,40,100,80,4,.5],
 forward:['Forward','順向式','Isolated',48,40,200,22,3,.5],
 buck2:['2φ Buck','雙相交錯降壓','Interleaved',48,25,200,10,1.2],
 boost2:['2φ Boost','雙相交錯升壓','Interleaved',24,50,100,33,12]
}
const {solve,critical}=window.PE46
const styles={ON:'#ffda53',OFF:'#53dfda',IDLE:'#b5a2ff'}
const modeText={CCM:t('連續導通','Continuous'),BCM:t('臨界導通','Boundary'),DCM:t('不連續導通','Discontinuous')}
const stateName={ON:t('儲能','Charge'),OFF:t('釋能','Release'),IDLE:t('零電流區','Idle')}
const source={buck:['TI · SLVA057','https://www.ti.com/lit/an/slva057/slva057.pdf'],boost:['TI · SLVA061','https://www.ti.com/lit/an/slva061/slva061.pdf'],inverting:['TI · SLVA059A','https://www.ti.com/lit/an/slva059a/slva059a.pdf'],flyback:['TI · SLVAFK6','https://www.ti.com/document-viewer/lit/html/slvafk6'],forward:['TI · SLVAFW4','https://www.ti.com/document-viewer/lit/html/slvafw4'],sepic:['Sensors 21 · 7434, Eq. 14','https://www.mdpi.com/1424-8220/21/22/7434']}
const modes=['CCM','BCM','DCM']
let imported=false,loadRef=1
let type='buck',p0,op,pt,focusPhase=.1,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,frame=0,last=0,trace='scope',lock=false,secs=4,circuitKey='',tracks=[],periods=2,marks=[],fields=[],valid=false
const dual=()=>type==='buck2'||type==='boost2',sep=()=>type==='sepic',iso=()=>['flyback','forward'].includes(type)
const si=q=>({type,vin:q.vin,d:q.d/100,fs:q.fs*1000,l:q.l*1e-6,l2:q.l2*1e-6,r:q.r,n:q.n})
const fmt=(v,dp=3)=>!Number.isFinite(v)?'—':Math.abs(v)<1e-12?'0':Math.abs(v)>=1e5||Math.abs(v)<.001?Number(v.toPrecision(4)).toExponential():String(+v.toFixed(dp))
const fieldVal=v=>String(+v.toPrecision(11))
const period=(n=1)=>fmt(pt.T*1e6*n,4)
const metric=(label,val,unit)=>`<div><small>${label}</small><strong>${val} <em>${unit}</em></strong></div>`
const labelI=()=>type==='flyback'?'iLm':sep()?'iL₁':dual()?'iL A':'iL'
function renderHost(){
 host.innerHTML=`<div class="cl-title"><div><div class="cl-kicker">${icon('wave',19)} CIRCUIT PLAYGROUND</div><h2>${t('即時電路實驗室','Live circuit lab')}</h2></div>
 <div class="cl-headbuttons"><button id="cl-reset">${icon('reset')}${t('重設','Reset')}</button><button id="cl-csv">${icon('save')}<span>${t('匯出波形','Export')}</span> CSV</button></div></div>
 <div class="cl-tabs" role="group" aria-label="${t('電路拓撲','Circuit topology')}">${Object.entries(cfg).map(([id,[title,zh,eng]])=>`<button data-top="${id}" title="${t(zh,eng)}">${icon(id,21)}<span>${title}</span></button>`).join('')}</div>
 <div class="cl-stage">
 <aside class="cl-panel cl-sidebar">
   <div class="cl-modebox"><div class="cl-line"><strong>${t('導通模式','Conduction')}</strong><span id="cl-mode" role="status"></span></div>
   <div class="cl-pick">${modes.map(x=>`<button data-mode="${x}" title="${modeText[x]}">${x}</button>`).join('')}</div>
   <p id="cl-explain"></p>
   <label class="cl-lock"><input type="checkbox" id="cl-lock"><i></i>${t('鎖定 BCM，自動調頻','Hold BCM by adjusting fₛ')}</label></div>
   <details id="cl-params" class="cl-controls" ${window.innerWidth>760?'open':''}><summary>${icon('tune')}${t('電路參數','Parameters')}<span id="cl-summary"></span>${icon('arrow')}</summary><div id="cl-fields"></div></details>
   <div id="cl-error" role="alert" hidden></div>
 </aside>
 <div class="cl-right" id="cl-live">
 <div class="cl-metrics cl-panel" id="cl-metrics"></div>
 <div class="cl-views cl-panel">
  <section class="cl-sch">
   <div class="cl-line"><strong>${icon('flow')}<span id="cl-name"></span></strong><span id="cl-state"></span></div>
   <div class="cl-art" id="cl-art"></div>
   <div id="cl-path"></div>
  </section>
  <section class="cl-scope">
   <div class="cl-line"><strong>${icon('wave')}${t('即時波形','Waveforms')}</strong><select id="cl-trace" aria-label="${t('波形通道','Waveform channels')}"></select></div>
   <div id="cl-plot" role="img" aria-label="${t('同步波形，點擊或拖曳可移動游標','Waveforms with movable probe')}"></div>
   <div id="cl-samples"></div>
  </section>
  <div class="cl-player">
   <button id="cl-play"></button>
   <button id="cl-step" title="${t('下一區間','Next interval')}" aria-label="${t('下一區間','Next interval')}">${icon('next')}<span>${t('下一區間','Next')}</span></button>
   <div class="cl-scrub"><input id="cl-phase" type="range" min="0" max="10000" step="1" aria-label="${t('相位游標','Phase cursor')}"><output id="cl-time"></output></div>
   <select id="cl-speed" aria-label="${t('播放速度','Playback speed')}"><option value="8">0.5×</option><option value="4" selected>1×</option><option value="2">2×</option><option value="1">4×</option></select>
  </div>
 </div>
 <div class="cl-lower">
  <section class="cl-bound cl-panel"><div class="cl-line"><strong>${t('導通臨界點','Conduction boundary')}</strong><small id="cl-indicator"></small></div><div id="cl-limit"></div></section>
  <section class="cl-panel cl-intervals"><div class="cl-line"><strong>${t('週期分解','Cycle timing')} <small id="cl-leg"></small></strong><span id="cl-T"></span></div><div id="cl-bands"></div><div id="cl-legends"></div></section>
 </div>
 </div></div>
 <section class="cl-panel cl-comp"><div class="cl-line"><strong>${t('同一電路，三種負載','One circuit, three loads')}</strong><small>${t('點選任一列套用','Select a row to apply')}</small></div><div id="cl-compare"></div></section>
 <details class="cl-panel cl-doc"><summary>${icon('help')}${t('公式、量測點與模型限制','Equations, probes and limitations')}${icon('arrow')}</summary><div id="cl-notes"></div></details>
 <div class="cl-floor"><span>${t('理想穩態模型 · 非實測數據','Ideal steady state · Model estimates only')}</span>${native?`<a href="#/buck-design">${t('Buck 規格計算','Buck design')} →</a>`:'PE.LAB  /  V4.7'}</div>`
}
function inputs(){
 fields=[
 ['vin',t('輸入電壓','Input voltage'),'Vin','V',1,800,1,96],
 ['d',t('占空比','Duty cycle'),'D','%',1,type==='forward'?50:95,.5,95],
 ['fs',t('切換頻率','Frequency'),'fₛ','kHz',1,5000,1,500],
 ['l',type==='flyback'?t('磁化電感','Magnetizing'):dual()?t('每相電感','Per phase'):type==='forward'?t('輸出電感','Output choke'):t('電感','Inductance'),type==='flyback'?'Lm':sep()?'L₁':'L','µH',.01,10000,.1,100],
 ...(sep()?[['l2',t('第二電感','Inductance'),'L₂','µH',.01,10000,.1,100]]:[]),
 ...(iso()?[['n',t('匝數比','Turns ratio'),'Ns/Np','',.05,10,.01,3]]:[]),
 ['r',t('負載電阻','Load'),'R','Ω',1e-10,1e14,.01,0]]
 if(imported)for(const f of fields){f[4]=Math.min(f[4],p0[f[0]]);f[5]=Math.max(f[5],p0[f[0]])}
 $('fields').innerHTML=fields.map(([id,name,sym,u,min,max])=>`<div class="cl-field"><div><label for="cl-${id}">${name} <span>${sym}</span></label><div class="cl-edit"><input type="number" id="cl-${id}" min="${min}" max="${max}" step="any" inputmode="decimal" autocomplete="off" required title="${min} – ${max} ${u}"><span>${u}</span></div></div><input type="range" id="cl-s-${id}" aria-label="${name} ${sym}" step="any"></div>`).join('')
 for(const [key] of fields){
  $(key).value=fieldVal(p0[key])
  $(key).addEventListener('input',()=>{p0[key]=$(key).valueAsNumber;update(key)})
  $(key).onblur=()=>{if(valid)$(key).value=fieldVal(p0[key])}
  const s=$('s-'+key)
  s.oninput=()=>{
    const row=fields.find(f=>f[0]===key), step=row[6]
    let v=key==='r'?loadRef*Math.pow(2,+s.value):Math.round(+s.value/step)*step
    if(!lock&&key==='r'&&Math.abs(+s.value)<.025)v=critical(si(p0))
    if(key!=='r')v=Math.max(row[4],v)
    p0[key]=v;$(key).value=fieldVal(v);update(key)
  }
 }
}
function sync(){
 for(const [key,,,,min,max,,span] of fields){
  const v=p0[key], slider=$('s-'+key)
  if(key==='r'){
   if(!lock)loadRef=pt.rcrit
   slider.min=-Math.max(4,Math.ceil(-Math.log2(v/loadRef)))
   slider.max=Math.max(4,Math.ceil(Math.log2(v/loadRef)))
   slider.value=Math.log2(v/loadRef)
  }else{
   slider.min=min;slider.max=Math.min(max,Math.max(span,v));slider.value=v
  }
  slider.setAttribute('aria-valuetext',fmt(v,5)+' '+fields.find(a=>a[0]===key)[3])
  slider.style.setProperty('--q',((+slider.value-slider.min)/(slider.max-slider.min)*100)+'%')
  slider.disabled=$(key).disabled=key==='fs'&&lock
 }
}
function choose(id,override){
 type=id;imported=!!override;cursorCycle=0
 const [,zh,eng,vin,d,fs,l,r,n=1,l2=33]=cfg[id]
 lock=$('lock').checked=false
 p0={vin,d,fs,l,r,n,l2,...override}
 for(const b of all('[data-top]'))b.setAttribute('aria-pressed',String(b.dataset.top===type))
 $('name').textContent=t(zh,eng)
 const opt=[['scope',t('開關節點','Switch node')],['device',t('開關與二極體','Switch & diode')],['inductor',t('電感伏秒','Inductor V·s')]]
 if(dual()||sep())opt.unshift(['pair',sep()?t('電感合成','L₁ + L₂'):t('雙相疊加','Two phases')])
 $('trace').innerHTML=opt.map(([k,v])=>`<option value="${k}">${v}</option>`).join('')
 trace=opt[0][0]
 focusPhase=p0.d/200;circuitKey=''
 inputs();update();paintControls()
}
function setMode(mode){
 if(!valid)return
 const ratio={CCM:.5,BCM:1,DCM:2.25}[mode]
 lock=$('lock').checked=false
 p0.r=ratio*pt.rcrit
 $('r').value=fieldVal(p0.r)
 update()
 seek(mode==='DCM'?1-pt.idle/2:op.d*.5,false)
}
function fail(message){
 valid=false
 $('error').hidden=false;$('error').textContent=message
 $('mode').textContent='—';delete $('mode').dataset.mode;$('summary').textContent=''
 $('live').hidden=true;host.querySelector('.cl-comp').hidden=true;host.querySelector('.cl-doc').hidden=true
 $('csv').disabled=true
 all('button[data-mode]').forEach(el=>{el.disabled=true;el.setAttribute('aria-pressed','false')})
 cancelAnimationFrame(frame);frame=last=0
 for(const [k] of fields)$('s-'+k).disabled=true
}
function update(key){
 for(const [id,label,sym,u,min,max] of fields){
   if(id==='fs'&&lock)continue
   const bad=!Number.isFinite(p0[id])||p0[id]<min||p0[id]>max
   $(id).setAttribute('aria-invalid',String(bad))
   if(bad)return fail(t('請輸入有效的','Enter a valid ')+label+'  ('+min+' – '+max+' '+u+')')
 }
 try{
  if(lock){
    $('fs').disabled=true;$('fs').setAttribute('aria-invalid','false')
    const f=p0.r/critical({...si(p0),fs:1000})
    if(f<1||f>5000)return fail(t('所需頻率超出 1–5000 kHz。請調整負載或解除 BCM 鎖定。','Required frequency is outside 1–5000 kHz. Change R or release BCM lock.'))
    p0.fs=f;$('fs').value=fieldVal(f)
  }
  op=si(p0);pt=solve(op)
 }catch(e){return fail(en?'Check the numerical limits.':e.message)}
 valid=true;$('error').hidden=true;$('live').hidden=false;host.querySelector('.cl-comp').hidden=false;host.querySelector('.cl-doc').hidden=false
 $('csv').disabled=false;sync()
 $('mode').textContent=modeText[pt.mode];$('mode').dataset.mode=pt.mode
 $('summary').textContent=fmt(p0.vin)+' V · '+fmt(p0.r)+' Ω'
 for(const b of all('button[data-mode]')){b.disabled=false;b.setAttribute('aria-pressed',String(b.dataset.mode===pt.mode))}
 $('explain').textContent=lock?t('改變負載，觀察臨界頻率如何移動。','Vary R to track the critical frequency.'):t('選模式會調整 R，手動改值會重算。','Select a mode to set R. Edits reclassify it.')
 const i=labelI()
 $('metrics').innerHTML=metric(t('輸出電壓','Output')+' · Vo',fmt(pt.vo),'V')+metric(t('輸出功率','Power')+' · Po',fmt(pt.po,2),'W')+metric('Δ'+i+' p-p',fmt(pt.delta),'A')+metric(i+' avg',fmt(pt.avg),'A')+metric(i+' peak',fmt(pt.peak),'A')+metric(i+' min',fmt(pt.min),'A')
 $('T').textContent='T = '+period()+' µs';$('leg').textContent=dual()?t('A 相','Phase A'):''
 let ratio=p0.r/pt.rcrit
 $('indicator').textContent='R / Rcrit = '+fmt(ratio,5)
 $('limit').innerHTML=`<b>${fmt(pt.rcrit,5)} Ω</b><span>${t('臨界負載','Rcrit')}</span><div class="cl-meter"><i style="left:${Math.min(98,Math.max(2,50+Math.log2(ratio)*12))}%"></i></div><div class="cl-scale"><span>CCM</span><span>BCM</span><span>DCM</span></div>`
 const parts=[['ON',op.d],['OFF',pt.off],['IDLE',pt.idle]]
 $('bands').innerHTML=parts.map(([name,q])=>`<div style="width:${q*100}%;background:${styles[name]}"></div>`).join('')
 circuitKey=''
 $('legends').innerHTML=parts.map(([name,q])=>`<button data-part="${name}" ${q<=0?'disabled':''}><span style="color:${styles[name]}">${name}</span> ${fmt(q*100,2)}%<small>${period(q)} µs</small></button>`).join('')
 all('[data-part]').forEach(el=>el.onclick=()=>seek({ON:op.d/2,OFF:op.d+pt.off/2,IDLE:1-pt.idle/2}[el.dataset.part],true,cursorCycle))
 const examples=peMiniCases(op,window.PE46)
 const probe=sep()?'ΣiL':i
 const columns=[t('模式','Mode'),probe+t(' · 同刻度',' · same scale'),'R (Ω)','Vo (V)','Io (A)','Po (W)',probe+' min (A)',probe+' peak (A)','IDLE (%)']
 $('compare').innerHTML=`<div class="cl-scroll"><table><thead><tr>${columns.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${examples.map(({r,z,low,high,svg})=>{
  const mode=z.mode
  return `<tr data-row="${mode}" class="${Math.abs(p0.r/r-1)<1e-9?'cl-selected':''}"><td><button>${mode} ↗</button></td><td>${svg}</td>${[r,z.vo,z.io,z.po,low,high,100*z.idle].map(v=>`<td>${fmt(v,4)}</td>`).join('')}</tr>`
 }).join('')}</tbody></table></div>`
 all('[data-row]').forEach(row=>row.onclick=()=>setMode(row.dataset.row))
 notes();drawScope();draw();start()
}


function drawScope(){
 if(!valid)return
 const primary=labelI(), sw=type==='forward'?'Vrec':dual()?'VswA':'Vsw'
 const labels={pwm:['PWM'+(dual()?' A':''),''],il:[primary,'A'],vsw:[sw,'V'],iq:['iQ','A'],id:[type==='forward'?'iDf':'iD','A'],vl:[type==='flyback'?'vLm':sep()?'vL₁':'vL','V'],i2:[sep()?'iL₂':'iL B','A'],sum:['ΣiL','A']}
 const vars={scope:['pwm','il','vsw'],inductor:['pwm','vl','il'],device:['pwm','iq','id'],pair:['il','i2','sum']}[trace]
 const end=op.d+pt.off, knots=[0,op.d,end,1]
 if(dual())knots.push(.5,(.5+op.d)%1,(.5+end)%1)
 marks=[...new Set(knots)].sort((a,b)=>a-b).filter((v,i,a)=>!i||v-a[i-1]>1e-13)
 if(marks[marks.length-1]!==1)marks[marks.length-1]=1
 const samples=[]
 for(let n=0;n<periods;n++)for(let i=1;i<marks.length;i++){
  const a=marks[i-1],b=marks[i],epsilon=Math.min(1e-12,(b-a)/10)
  samples.push([n+a,pt.sample(a+epsilon)],[n+b,pt.sample(b-epsilon)])
 }
 const X=q=>70+q*332/periods
 let svg=''
 for(let j=0;j<periods;j++){
   if(pt.idle>0)svg+=`<rect x="${X(j+end)}" width="${pt.idle*332/periods}" y="7" height="244" fill="#b7a0ff" opacity=".09"/>`
   for(let i=0;i<4;i++)svg+=`<path d="M${X(j+i/4)} 6v246" stroke="${i===0?'#3b5669':'#203949'}" stroke-dasharray="${i===0?'0':'3 4'}"/>`
 }
 svg+='<path d="M402 6v246" stroke="#3b5669"/>'
 tracks=vars.map((key,i)=>{
  const [tag,unit]=labels[key],color=['#ffda53','#54e2d9','#b39bff'][i]
  let values=samples.map(([,s])=>s[key]),lo=Math.min(...values,0),hi=Math.max(...values,0)
  if(Math.abs(lo)<1e-10)lo=0
  if(Math.abs(hi)<1e-10)hi=0
  if(hi-lo<1e-13)hi=lo+1
  const top=17+i*84,bottom=top+57,Y=x=>bottom-(x-lo)/(hi-lo)*57
  svg+=`<path d="M70 ${top}H402M70 ${bottom}H402" stroke="#294151"/><path d="M70 ${Y(0)}H402" stroke="#476171"/>
   <text x="61" y="${top+4}" style="fill:#a2b7c8" text-anchor="end">${fmt(hi,2)}</text><text x="61" y="${top+31}" style="fill:${color};font-size:14px" text-anchor="end" font-weight="650">${tag}${unit?' / '+unit:''}</text><text x="61" y="${bottom+4}" style="fill:#a2b7c8" text-anchor="end">${fmt(lo,2)}</text>
   <polyline points="${samples.map(([p,s])=>X(p).toFixed(4)+','+Y(s[key]).toFixed(4)).join(' ')}" fill="none" stroke-linejoin="round" stroke="${color}" stroke-width="2.3"/>`
  return {key,tag,unit,Y,color}
 })
 for(let n=0;n<=periods;n++)svg+=`<text x="${X(n)}" y="270" style="fill:#a2b7c8" text-anchor="${n===periods?'end':n?'middle':'start'}">${period(n)}</text>`
 $('plot').innerHTML=`<svg viewBox="0 0 414 280" width="100%" font-size="12.5" font-family="system-ui,sans-serif"><text x="60" y="270" text-anchor="end" style="fill:#a2b7c8">µs</text>${svg}<g id="cl-probe"><path d="M0 3V251" stroke="#d6f7ff" stroke-width="1.25" stroke-dasharray="4 3"/><path d="M-5 3h10L0 10Z" fill="#e6f5ff"/>${tracks.map(({color},j)=>`<circle id="cl-dot${j}" cx="0" cy="0" r="4.4" stroke="#07111c" stroke-width="1.7" fill="${color}"/>`).join('')}</g></svg>`
 $('samples').innerHTML=tracks.map(({tag,color},i)=>`<span style="color:${color}">${tag} <b id="cl-v${i}"></b></span>`).join('')
 tracks.forEach((a,i)=>{a.dot=$('dot'+i);a.value=$('v'+i)})
}
let cursorCycle=0
function draw(){
 if(!valid)return
 const s=pt.sample(focusPhase),state=s.state
 const key=type+state+s.state2+(sep()?[Math.sign(s.il),Math.sign(s.i2)].join('/'):'')
 if(key!==circuitKey){
  circuitKey=key
  $('art').innerHTML=(iso()||sep()?window.SpecialCircuit:window.BasicCircuit)(type,state,s.state2,s)
  const svg=$('art').querySelector('svg')
  if(!playing)svg?.pauseAnimations?.()
  $('state').style.color=styles[state]
  $('state').textContent=dual()?'A '+state+' · B '+s.state2:state+' · '+(sep()&&state==='IDLE'?t('二極體截止','Diode off'):stateName[state])
  for(const b of all('[data-part]'))b.setAttribute('aria-current',String(b.dataset.part===state))
  const on=state==='ON',idle=state==='IDLE'
  const msg=dual()?t('兩相錯開 180°，各相分別判斷導通區間。','Both phases operate 180° apart. Intervals are shown per leg.'):
   idle?sep()?t('iL₁ + iL₂ = 0，開關與二極體皆截止。','iL₁ + iL₂ = 0. Switch and diode are off.'):t('電流已歸零，輸出電容單獨供電。','Current is zero. The output capacitor supplies the load.'):
   type==='flyback'?on?t('一次側儲能，二次側整流器截止。','The primary stores energy. The rectifier blocks.'):t('二次側整流器導通，磁化能量送往輸出。','The secondary rectifier conducts and delivers stored energy.'):
   type==='forward'?on?t('一次側導通，二次側負載與電感同時受電。','The rectifier feeds the output choke and load.'):t('輸出電感由續流二極體維持電流。','Output current flows through the freewheel diode.'):
   sep()?on?t('主開關導通，兩電感電流皆上升。','The switch conducts. Both inductor currents rise.'):t('兩電感電流合成後流向輸出二極體。','Both winding currents combine at the diode.'):
   on?type==='buck'?t('主開關導通，輸入供電且電感電流上升。','The source feeds the load as inductor current rises.'):t('主開關導通，輸出電容供應負載。','The switch conducts. The output capacitor supplies the load.'):t('二極體導通，電感電流下降並供應負載。','The diode conducts as the inductor delivers energy.')
  $('path').innerHTML=`<span style="background:${styles[state]}"></span><p>${msg}</p>`
 }
 $('phase').value=Math.min(9999,Math.round(focusPhase*10000));$('phase').style.setProperty('--q',focusPhase*100+'%')
 $('time').textContent=period(cursorCycle+focusPhase)+' µs'
 $('probe').setAttribute('transform','translate('+(70+332*(cursorCycle+focusPhase)/periods)+' 0)')
 for(const z of tracks){
   z.dot.setAttribute('cy',z.Y(s[z.key]))
   z.value.textContent=fmt(s[z.key],3)+(z.unit?' '+z.unit:'')
 }
}
function paintControls(){
 const b=$('play')
 b.innerHTML=icon(playing?'pause':'play',19)
 b.title=playing?t('暫停','Pause'):t('播放','Play')
 b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(playing))
 const svg=$('art').querySelector('svg')
 if(playing)svg?.unpauseAnimations?.()
 else svg?.pauseAnimations?.()
}
function start(){
 if(!playing||frame||!valid||document.hidden||host.closest('[hidden]'))return
 frame=requestAnimationFrame(tick)
}
function tick(time){
 frame=0
 if(!playing||!valid||host.closest('[hidden]')||document.hidden){last=0;return}
 if(last){
   const q=focusPhase+Math.min(time-last,120)/(1000*secs)
   if(q>=1)cursorCycle=(cursorCycle+1)%periods
   focusPhase=q%1
 }
 last=time;draw();start()
}
function play(on){
 playing=on
 if(frame)cancelAnimationFrame(frame)
 frame=last=0
 paintControls();start()
}
function seek(v,pause=true,cycle=0){
 if(pause&&playing)play(false)
 cursorCycle=cycle;focusPhase=Math.min(.99999999999999,Math.max(0,v));draw()
}
function notes(){
 const isBuck=['buck','buck2','forward'].includes(type),isBoost=['boost','boost2'].includes(type)
 const ref=source[type.replace('2','')],L=sep()?'L₁L₂ / (L₁ + L₂)':'L',N=dual()?2:1
 const shape=isBuck?'1 − D':isBoost?'D(1 − D)²':type==='flyback'?'(1 − D)² / n²':'(1 − D)²'
 const gain=isBuck?(type==='forward'?'nD':'D'):isBoost?'1 / (1 − D)':(type==='inverting'?'−':type==='flyback'?'n':'')+'D / (1 − D)'
 const mdc=isBuck?(type==='forward'?'n × ':'')+'2 / (1 + √(1 + 4K / D²))':isBoost?'(1 + √(1 + 4D² / K)) / 2':(type==='inverting'?'−':'')+'D / √K'
 const desc=sep()?t('兩顆電感無耦合，串聯電容電壓近似 Vin。判定量是 iL₁ + iL₂，第二顆以地端往二極體為正。IDLE 時兩電流可等大反向，不代表各自為零。','Uncoupled inductors, transfer capacitor held at Vin. Use iL₁ + iL₂ with iL₂ positive from ground toward the diode. Equal, opposite currents can flow during IDLE.'):
 type==='flyback'?t('n = Ns/Np。以一次側折算的磁化電流判斷。二次側導通時 iD = iLm/n，此時一次側開關電流為零。忽略漏感、箝位與振鈴。','n = Ns/Np. Mode follows primary-referred magnetizing current. During discharge iD = iLm/n and iQ = 0. Leakage, clamp and ringing are omitted.'):
 type==='forward'?t('n = Ns/Np。判定量為二次側輸出電感電流，Vrec 為電感前端對二次地電壓。等匝理想復磁限制 D ≤ 50%，不計磁化電流和復磁尖峰。','n = Ns/Np. Mode uses the output choke. Vrec is the node before the choke, referenced to secondary ground. Equal-turn ideal reset limits D to 50%. Magnetizing current and reset spikes are omitted.'):
 dual()?t('兩相相差 180°，電感相同且平均均流。R 是總負載，導通模式以單相判斷。ΣiL 是兩相電感和，Boost 時屬輸入電流。開關與二極體探棒為 A 相。','Matched inductors, 180° shift and equal mean sharing. R is the total load. Each phase determines its own mode. ΣiL is input current on Boost. Device probes refer to phase A.'):
 type==='inverting'?t('輸出對地為負，Io 顯示大小。Vsw 以輸入地為基準，電感釋能時電壓為負。此為單開關反相架構。','Vo is negative and Io is a magnitude. Ground-referenced Vsw goes negative during discharge. This is a single-switch inverting stage.'):
 t('採二極體整流。電感電流不反向，Vsw 為開關節點對地電壓。','Diode rectification with no reverse inductor current. Vsw is the switch node relative to ground.')
 $('notes').innerHTML=`<div><p>${desc}</p><p>Lₑ = ${L} · N = ${N} · K = 2Lₑ fₛ / (NR)</p><p>Kcrit = ${shape} · Rcrit = 2Lₑ fₛ / (N Kcrit)</p><p>CCM / BCM &nbsp; Vo / Vin = ${gain}<br>DCM &nbsp; Vo / Vin = ${mdc}</p></div>
 <div><p>${t('CCM 的判定電流谷值大於零，BCM 在週期結束剛好歸零，DCM 多出一段零電流時間。模式鍵以 0.5、1、2.25 倍臨界電阻切換。負載滑桿為對數刻度。','CCM has a positive valley. BCM just reaches zero at cycle end. DCM has an idle interval. Mode keys set R to 0.5, 1 or 2.25 times Rcrit. The load slider uses a log scale.')}</p>
 <p>${t('BCM 鎖定依 R 反算穩態頻率，不模擬控制迴路。理想開關、大電容、純電阻負載，未計元件損失、死區、飽和與暫態。未保證元件額定值。','BCM lock solves a new steady-state frequency, without a control loop. Ideal switches, large capacitors and a resistive load. Losses, dead time, saturation, ratings and transients are excluded.')}</p><a href="${ref[1]}" target="_blank" rel="noopener noreferrer">${ref[0]} ↗</a></div>`
}
function exportWave(){
 if(!valid)return
 const keys=['state','pwm','il','vsw','vl','iq','id','i2','sum','state2','pwm2']
 const rows=[['topology','mode','Vin_V','D','fs_Hz','L_H','L2_H','Ns_over_Np','R_ohm','Rcrit_ohm','Vo_V','time_s','state','PWM','iL_A','switch_node_V','vL_V','iQ_A','iD_A','second_iL_A','sum_iL_A','phase_B_state','PWM_B']]
 const grid=[...marks.slice(0,-1),...Array.from({length:500},(_,j)=>j/500).filter(u=>marks.every(x=>Math.abs(u-x)>1e-13))].sort((a,b)=>a-b)
 for(let n=0;n<3;n++)for(const u of grid){
  const s=pt.sample(u)
  rows.push([type,pt.mode,op.vin,op.d,op.fs,op.l,sep()?op.l2:'',iso()?op.n:'',op.r,pt.rcrit,pt.vo,(n+u)*pt.T,...keys.map((k,j)=>j>=9&&!dual()||j>=7&&!dual()&&!sep()?'':s[k])])
 }
 const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a');a.href=url;a.download='PELAB_'+type+'_'+pt.mode+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
renderHost()
all('[data-top]').forEach(b=>b.onclick=()=>choose(b.dataset.top))
all('button[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode))
$('lock').onchange=()=>{
 lock=$('lock').checked
 if(lock)loadRef=Number.isFinite(p0.r)&&p0.r>0?p0.r:1
 if(!lock)$('fs').disabled=false
 update()
}
$('reset').onclick=()=>choose(type)
$('csv').onclick=exportWave
$('trace').onchange=()=>{trace=$('trace').value;drawScope();draw()}
$('speed').onchange=()=>secs=+$('speed').value
$('play').onclick=()=>play(!playing)
$('step').onclick=()=>{
 const i=marks.findIndex(x=>x>focusPhase+1e-14)
 const j=i<1||i===marks.length-1?0:i
 seek((marks[j]+marks[j+1])/2,true,(cursorCycle+(j===0?1:0))%periods)
}
$('phase').oninput=()=>seek(+$('phase').value/10000,true,cursorCycle)
function scrub(e){
 const r=$('plot').querySelector('svg').getBoundingClientRect()
 const pos=Math.max(0,Math.min(periods-1e-8,((e.clientX-r.left)*414/r.width-70)*periods/332))
 seek(pos%1,true,Math.floor(pos))
}
$('plot').onpointerdown=e=>{$('plot').setPointerCapture(e.pointerId);scrub(e)}
$('plot').onpointermove=e=>{if($('plot').hasPointerCapture(e.pointerId))scrub(e)}
function recover(){
 cancelAnimationFrame(frame);frame=last=0
 if(!host.closest('[hidden]')&&!document.hidden){draw();start()}
}
document.addEventListener('pelab:route',recover)
document.addEventListener('visibilitychange',recover)
window.addEventListener('pageshow',recover)
document.addEventListener('lab47:resume',recover)
// V5 snapshots keep the model precision at conduction boundaries.
window.PE5BasicState=()=>valid?{id:type,...Object.fromEntries(fields.map(([key])=>[key,p0[key]])),lock,view:trace}:null
window.PE46load=function(id,q){
 if(!Object.prototype.hasOwnProperty.call(cfg,id))return
 choose(id,q)
}
window.PELabApplyBuck=function(values){
 if(!['vin','d','fs','l','r'].every(k=>Number.isFinite(values[k])&&values[k]>=.001&&values[k]<=1e6)||values.d>=100)return false
 choose('buck',values);play(false);return valid
}
choose(type)
})()


;
/* Shared oscilloscope for measured quantities of the analytical models.
   Each interval contributes two one-sided endpoint samples at the same abscissa. */
;(()=>{
'use strict'
const colors=['#ffda53','#50e1dc','#b59bff']
const num=(v,d=4)=>!Number.isFinite(v)?'—':Math.abs(v)<1e-11?'0':String(+v.toPrecision(d))
const scale=(op)=>op.T>=.001?[1e3,'ms']:[1e6,'µs']
function points(op,res=300){
 const out=[]
 for(let i=1;i<op.marks.length;i++){
  const l=op.marks[i-1],h=op.marks[i],epsilon=Math.min(1e-10,(h-l)*1e-5)
  const n=Math.max(2,Math.ceil((h-l)*res))
  for(let j=0;j<=n;j++){
   const u=l+(h-l)*j/n
   out.push([u,op.sample(j===0?l+epsilon:j===n?h-epsilon:u)])
  }
 }
 return out
}
const clean=v=>Math.abs(v)<1e-9?0:v
const fixed=v=>Number(v.toFixed(3))
function scope(op,keys,ref,cycles){
 const X=u=>75+389*u/cycles, plot=points(op),other=ref?points(ref):[]
 const [timeFactor,timeUnit]=scale(op)
 const text=(x,y,msg,color='#9eb7cb',size=12,weight=450,anchor='end')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" style="font-size:${size}px;fill:${color};font-weight:${weight}">${msg}</text>`
 let h=''
 for(let k=0;k<cycles;k++){
  for(let j=0;j<8;j++)h+=`<path d="M${X(k+j/8)} 7V254" stroke="${j?'#1c3446':'#486377'}" stroke-dasharray="${j?'2 3':'0'}"/>`
  op.marks.slice(1,-1).forEach(x=>h+=`<path d="M${X(k+x)} 7V254" stroke="#496374" stroke-dasharray="3 4"/>`)
 }
 for(let k=0;k<=4;k++)h+=text(X(cycles*k/4),274,num(timeFactor*op.T*cycles*k/4),'#a0b9ce',13,450,k===0?'start':k===4?'end':'middle')
 h+=text(62,274,timeUnit)
 const tracks=keys.map((key,i)=>{
  const [,name,unit]=op.traces.find(x=>x[0]===key),color=colors[i]
  const vals=plot.concat(other).map(x=>clean(x[1][key]))
  const hi=Math.max(...vals,0),lo=Math.min(...vals,0),y=10+i*85
  const Y=v=>y+65-(v-lo)/(hi-lo||1)*63
  h+=`<path d="M75 ${y+2}H464M75 ${y+65}H464" stroke="#243d4f"/><path d="M75 ${Y(0)}H464" stroke="#486376"/>`
  h+=text(65,y+6,num(hi,3))+text(66,y+38,name+(unit?' / '+unit:''),color,(name.length+unit.length>6?11.5:14),650)+text(65,y+68,num(lo,3))
  const path=rows=>Array.from({length:cycles},(_,k)=>rows.map(([u,v])=>fixed(X(u+k))+','+fixed(Y(v[key]))).join(' ')).join(' ')
  if(ref)h+=`<polyline points="${path(other)}" fill="none" stroke="#c6d7e0" opacity=".72" stroke-width="1.6" stroke-dasharray="4 4"/>`
  h+=`<polyline points="${path(plot)}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linejoin="round"/>`
  return {key,name,unit,color,Y}
 })
 const svg=`<svg viewBox="0 0 478 282" fill="none" width="100%" style="display:block;width:100%;height:auto;font-family:system-ui,sans-serif">${h}<g id="x-probe"><path d="M0 3V251" stroke="#e3f8ff" stroke-width="1.4" stroke-dasharray="4 3"/><path d="M-5 3h10L0 10Z" fill="#e6f5ff"/>${tracks.map(({color},i)=>`<circle id="x-dot${i}" r="4.5" stroke="#07111c" stroke-width="1.7" fill="${color}"/>`).join('')}</g></svg>`
 return {svg,tracks,X}
}
globalThis.scope47={num,scale,points,scope}
})()

;
/* Reduced power-stage schematics. Colours and motion show the direction of branch
   current. The output symbol represents the capacitor and resistive load. */
;(()=>{
'use strict'
globalThis.extraArt47=function(id,p,s){
 const on='#ffda53',off='#55e3d6',purple='#b99eff',ink='#d8e8f4',steel='#536b80',muted='#99afbf'
 const paths=[],dots=[],text=[]
 const wire=(d,c=steel,w=2.6)=>paths.push(`<path d="${d}" stroke="${c}" stroke-width="${w}"/>`)
 const node=(x,y,c=ink)=>paths.push(`<circle cx="${x}" cy="${y}" r="3.8" fill="${c}"/>`)
 const label=(x,y,val,c=ink,size=18,anc='middle')=>text.push(`<text x="${x}" y="${y}" style="font-size:${size}px;fill:${c};font-weight:550" text-anchor="${anc}">${val}</text>`)
 const block=(x,y,w,h,val,c=off,sub='')=>{
  paths.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#112737" stroke-width="2" stroke="${c}"/>`)
  label(x+w/2,y+h/2+(sub?-3:6),val,c,17)
  if(sub)label(x+w/2,y+h/2+18,sub,muted,15)
 }
 const sign=x=>Math.abs(x)<1e-9?0:Math.sign(x)
 const flow=(d,i,c=off,count=4)=>{
  if(!sign(i)||c===steel)return
  for(let k=0;k<count;k++)dots.push(`<g><animateMotion path="${d}" dur="1.8s" begin="-${(k+.35)*1.8/count}s" repeatCount="indefinite" ${i<0?'calcMode="linear" keyPoints="1;0" keyTimes="0;1"':''}/><circle r="7" fill="${c}" opacity=".2"/><circle r="3.25" fill="#fff"/></g>`)
 }
 const branch=(d,i,c,n)=>{wire(d,sign(i)?c:steel);flow(d,i,c,n)}
 const coil='a10 14 0 0 1 20 0'.repeat(4),vert='a13 9 0 0 1 0 18'.repeat(4)
 function sw(x,y,dir,gate,tag,c){
  const col=gate?c:steel
  paths.push(`<g transform="translate(${x} ${y}) rotate(${dir})"><path d="M-19 0L${gate?'19 0':'14 -21'}" stroke="${col}" stroke-width="3"/><circle cx="-19" r="3.7" fill="${col}"/><circle cx="19" r="3.7" fill="${col}"/></g>`)
  label(dir?x-24:x,dir?y+6:y-32,tag,gate?c:muted,17)
 }
 function diode(x,y,dir,hot){
  paths.push(`<g transform="translate(${x} ${y}) rotate(${dir})"><path d="M-12 -11L10 0L-12 11Z" fill="${hot?off:steel}"/><path d="M11 -13V13" stroke="${hot?off:steel}" stroke-width="3"/></g>`)
  label(x+26,y+5,'D',hot?off:muted)
 }
 function source(x,y1=56,y2=210,ac=false){
  const y=(y1+y2)/2
  wire(`M${x} ${y1}V${y-21}M${x} ${y+21}V${y2}`,ink)
  paths.push(`<circle cx="${x}" cy="${y}" r="21" stroke="${ink}" stroke-width="2.5"/>`)
  wire(ac?`M${x-14} ${y}q7 -20 14 0t14 0`:`M${x-6} ${y-7}h12m-6 -6v12m-6 10h12`,ink,2)
  label(x,y1<35?y1+25:y1-20,ac?'AC':'Vin',ink,17,y1<35?'start':'middle')
 }
 function duo(){
  const cuk=id==='cuk', col=s.pwm?on:s.id>1e-9?off:purple
  source(53)
  const il=s.il,ib=s.i2,ic=s.ic
  if(cuk){
    branch('M53 56H87'+coil+'H214',il,col,5);label(127,30,'L₁')
    wire('M214 56V114M214 152V210',s.pwm?on:steel)
    sw(214,133,90,s.pwm,'Q',on);flow('M214 56V210',s.iq,on)
    branch('M214 210H53',il,col,3)
  }else{
    wire('M53 56H108M146 56H214',s.pwm?on:steel)
    sw(127,56,0,s.pwm,'Q',on);flow('M53 56H214',s.iq,on)
    branch('M214 56V97'+vert+'V210',il,col,4);label(180,139,'L₁')
    branch('M214 210H53',s.iq,on,3)
  }
  const link='M214 56H277M289 56H352'
  branch(link,ic,col,3);wire('M277 37V75M289 37V75',col)
  label(283,25,'C₁');label(cuk?262:304,44,'+',ink,14)
  wire('M352 56V122M352 144V210',s.id>1e-9?off:steel)
  diode(352,133,cuk?90:-90,s.id>1e-9)
  flow('M352 56V210',cuk?s.id:-s.id,off)
  const ir=cuk?-ib:ib
  branch('M352 56H390'+coil+'H556V101',ir,col,5);label(430,30,'L₂')
  branch('M556 165V210H352',ir,col,4)
  branch('M352 210H214',ic,col,3)
  block(505,101,102,64,'Co ∥ R',ink,cuk?'−Vo':'+Vo')
  for(const x of [214,352])for(const y of [56,210])node(x,y,col)
  label(214,34,'A',muted,15);label(352,34,'B',muted,15)
  label(282,245,s.state,col)
 }
 function four(){
  source(50,35,223)
  const pos=s.il,active=!!s.g1,trans=!!s.g3,hot=active?on:off,live=sign(pos)?hot:steel
  branch('M50 35H165V63',s.g1*pos,on);wire('M165 101V129',s.g1?on:steel)
  branch('M165 223V195',s.g2*pos,off,1);wire('M165 157V129',s.g2?off:steel)
  sw(165,82,90,s.g1,'Q₁',on);sw(165,176,90,s.g2,'Q₂',off)
  branch('M165 129H264'+coil+'H441',pos,live,6);label(304,100,'L')
  wire('M441 129V101M441 63V35H562V95',trans?off:steel)
  wire('M441 129V157M441 195V223',s.g4?on:steel)
  sw(441,82,90,s.g3,'Q₃',off);sw(441,176,90,s.g4,'Q₄',on)
  flow('M441 129V35H562V95',s.g3*pos,off,5);flow('M441 129V223',s.g4*pos,on,2)
  wire('M562 165V223H50',ink)
  block(511,95,102,70,'Co ∥ R',ink,'Vout')
  node(165,129,live);node(441,129,live);node(165,223);node(441,223)
  label(192,115,'A');label(466,115,'B')
  label(303,53,p.region==='buck'?'BUCK':'BOOST',hot)
 }
 function three(){
  const flying=id==='flying', color=s.il<0?purple:s.vl>1e-9?on:off
  const gates=[s.g1,s.g2,s.g3,s.g4]
  const x=239
  wire('M50 21H239M50 235H554V165',ink)
  if(flying){
   source(50,21,235)
   wire('M239 74H122V122M122 134V182H239M104 122H140M104 134H140',s.ix?color:steel)
   flow('M239 74H122V122M122 134V182H239',s.ix,color,6)
   label(160,134,'Cfly',ink,17)
  }else{
   wire('M50 21V67M50 79V177M50 189V235M30 67H70M30 79H70M30 177H70M30 189H70',ink)
   label(72,49,'Vin/2',ink,15);label(76,214,'Vin/2',ink,15)
   wire('M50 128H139V113M139 89V74H239M139 128V143M139 167V182H239',s.ix?color:steel)
   diode(139,101,-90,s.ix>0);diode(139,155,-90,s.ix<0)
   if(s.ix>0)flow('M50 128H139V74H239',s.ix,color)
   if(s.ix<0)flow('M50 128H139V182H239',s.ix,color)
   node(139,128);node(50,128)
  }
  for(let j=0;j<4;j++){
   const y=47+54*j
   wire(`M239 ${y-27}v8M239 ${y+19}v8`,gates[j]?color:steel)
   sw(x,y,90,gates[j],['Q₁','Q₂','Q₃','Q₄'][j],color)
  }
  for(const y of [74,128,182])node(x,y)
  branch('M239 128H338'+coil+'H503',s.il,color,6)
  label(378,99,'L');label(279,110,'SW',muted,16)
  block(503,91,102,74,'Co ∥ R',ink,'Vout')
  label(425,42,flying?'FLYING CAP':'NPC',color)
  label(420,200,gates.join('   '),ink,21)
 }
 function pfc(){
  const line=p.domain==='line', c=line?purple:s.pwm?on:s.rect?off:purple
  const charge=s.pwm>0&&!line,diode=s.rect>0&&!line
  source(42,56,210,true)
  block(111,28,109,210,p.stage==='totem'?'LF leg':'Bridge',ink,s.vac<0?'− half':'+ half')
  branch('M42 56H111',s.iac,c,2);branch('M111 210H42',s.iac,c,2)
  branch('M220 56H240'+coil+'H371',s.il,c,4);label(280,27,'L')
  if(line){
   block(343,26,108,89,'Boost',purple,'AVG')
   branch('M451 56H560V100',s.ibus||s.il,c,3)
   wire('M397 115V210',purple)
  }else{
   wire('M371 56V114M371 152V210',charge?on:steel)
   sw(371,133,90,charge,'Q',on);flow('M371 56V210',charge?s.il:0,on)
   wire('M371 56H418M444 56H560V100',diode?off:steel)
   paths.push(`<path d="M418 45L442 56L418 67Z" fill="${diode?off:steel}"/>`)
   wire('M443 43V69',diode?off:steel)
   flow('M371 56H560V100',diode?s.il:0,off)
   label(431,28,p.stage==='totem'?'SR eq.':'D',ink)
   node(371,56)
  }
  wire('M560 166V210H220',ink);block(509,100,102,66,'DC bus',ink,'Co ∥ R')
  label(391,246,line?'LINE AVG':'BOOST EQ.',c,16)
 }
 if(['cuk','zeta'].includes(id))duo();else if(id==='pfc')pfc();else if(id==='four')four();else three()
 return `<svg class="cl-circuit" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 264" fill="none" stroke-linejoin="round" stroke-linecap="round" font-family="system-ui,sans-serif">${paths.join('')}${text.join('')}<g opacity="0"><set attributeName="opacity" to="1" begin="0s" dur="indefinite"/>${dots.join('')}</g></svg>`
}
})()

;
/* Reduced AC-port equivalents. Currents and voltage polarities are
   independent so reactive energy can flow back through a driven bridge. */
;(()=>{
 'use strict'
 const yellow='#ffda53',aqua='#53dfda',lilac='#bca6ff',off='#536b7e',white='#d6e6f1',grey='#9eb5c5'
 const color=i=>i>0?yellow:i<0?aqua:off
 const sub=(a,b)=>a+'<tspan dy="4" font-size="75%">'+b+'</tspan>'
 const H='a8 11 0 0 1 16 0'.repeat(4),half='a9 9 0 0 1 0 18'.repeat(2),VP=half+half,VS='a9 9 0 0 1 0 -18'.repeat(4)
 const R='l-10 5 20 10 -20 10 20 10 -20 10 20 10 -10 5'
 globalThis.vector47=function(id,p,s) {
  if(!['llc','clllc','dab','psfb','fullbridge','halfbridge','pushpull'].includes(id))return ''
  const parts=[],motion=[]
  function stroke(d,c,w=2.5){parts.push(`<path d="${d}" stroke="${c}" stroke-width="${w}"/>`)}
  function pin(x,y,c=white,r=3.7){parts.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`)}
  function label(x,y,text,c=white,size=18){parts.push(`<text x="${x}" y="${y}" text-anchor="middle" style="fill:${c===off?grey:c};font-size:${size}px">${text}</text>`)}
  function block(x,w,c){parts.push(`<rect x="${x}" y="43" width="${w}" height="174" rx="12" fill="#0f2434" stroke="${c}" stroke-width="2.2"/>`)}
  // Paths are oriented with positive reference current. Do not animate through capacitor plates.
  function flow(d,i,count,c=color(i)){
   if(!i)return
   const rev=i<0?' keyPoints="1;0" keyTimes="0;1"':''
   const duration=count*.38
   for(let k=0;k<count;k++){
    motion.push(`<g><animateMotion path="${d}" dur="${duration}s" begin="-${((k+.4)*.38).toFixed(3)}s" repeatCount="indefinite" calcMode="linear"${rev}/><circle r="6.4" fill="${c}" opacity=".23"/><circle r="3.1" fill="#fff"/></g>`)
   }
  }
  function path(d,i,count,c=color(i)){stroke(d,c);flow(d,i,count,c)}
  function port(x,name,v,tag,ct=false){
   const c=color(v),cx=x+49
   block(x,98,c)
   label(cx,79,name,white,17)
   stroke(`M${cx-27} 126h9v-22h18v22h18v-22h9`,c,3)
   label(cx,159,(v===0?'0':(v>0?'+':'−')+tag),c,19)
   if(ct)label(cx,189,'CT drive',grey,16)
   else label(cx,189,'DC / AC',grey,16)
  }
  function core(x,y){
   const m=(x+y)/2
   stroke(`M${m-3} 88v84M${m+3} 88v84`,grey,2.6)
   pin(x-12,92);pin(y+12,92)
   label(m,29,'1 : n',grey,17)
  }
  function res(){
   const dab=id==='dab',dual=id==='clllc',rev=dual&&p.dir==='BA'
   // Equal polarity dots. With A→B reference arrows, iA = im + n·iB.
   const a=dab?s.il:s.ia,b=dab?s.il:s.ib,im=dab?0:s.im
   const ac=color(a),bc=color(b),mc=im?lilac:off
   const x=dab?338:318,y=x+52,sh=258
   const left=rev?53:114,right=dab||rev?526:587
   if(!rev)port(16,'Bridge A',dab?s.va:s.vdrv,'VA')
   else{
    path('M53 60V100'+R+'V200',-a,4,ac)
    label(53,29,sub('R','ac,A'),ac)
   }
   if(dab||rev)port(526,'Bridge B',dab?s.vb:s.vdrv,'VB')
   else{
    path('M587 60V100'+R+'V200',b,4)
    label(587,29,sub('R','ac,B'),bc)
   }
   if(dab){
    path('M114 60H192'+H+'H338V94'+VP+'V200H114',a,14)
    label(224,29,sub('L','σ'),ac)
    label(222,238,sub('i','L')+(a>0?' →':a<0?' ←':' = 0'),ac)
   }else{
    path('M'+left+' 60H134'+H+'H219M231 60H258',a,rev?5:4)
    path('M258 200H'+left,a,rev?5:4)
    stroke('M219 43V77M231 43V77',ac)
    label(166,29,sub('L',dual?'r,A':'r'),ac)
    label(225,29,sub('C',dual?'r,A':'r'),ac)
    path('M258 60V94'+VP+'V200',im,4,mc)
    label(227,136,sub('L','m'),mc)
    path('M258 60H318V94'+VP+'V200H258',b,7)
    pin(sh,60,white);pin(sh,200,white)
    label(181,238,sub('i','A')+(a>0?' →':a<0?' ←':' = 0'),ac)
    label(257,238,sub('i','m')+(im>0?' ↓':im<0?' ↑':' = 0'),mc)
   }
   const second=dual?'H407M419 60H442'+H:''
   path('M'+y+' 60'+second+'H'+right,b,dab?4:rev?4:6)
   path('M'+right+' 200H'+y+'V166'+VS+'V60',b,dab?7:rev?8:9)
   if(dual){
    stroke('M407 43V77M419 43V77',bc)
    label(413,29,sub('C','r,B'),bc)
    label(474,29,sub('L','r,B'),bc)
   }
   label(462,238,sub('i',dab?'s':'B')+(b>0?' →':b<0?' ←':' = 0'),bc)
   core(x,y)
  }
  function pwm(){
   const push=id==='pushpull',ps=id==='psfb'
   const sign=Math.sign(s.vp),pri=color(s.ip),carry=s.free?aqua:yellow
   const ci=s.il?carry:off,cap=s.il?off:lilac,load=s.il?carry:lilac
   const active=s.ip?carry:off
   const name={psfb:'PSFB',fullbridge:'Full bridge',halfbridge:'Half bridge',pushpull:'Push-pull'}[id]
   port(12,name,s.vp,id==='halfbridge'?'Vin/2':'Vin',push)
   if(push){
    // Each active half runs from the centre tap to one outer terminal.
    // Lower half conducts for positive primary voltage, upper for negative.
    const upper=sign<0&&!!s.ip,lower=sign>0&&!!s.ip
    path('M110 130H169',Math.abs(s.ip),2,pri)
    const top='M110 60H169V94'+half
    const bottom='M169 130'+half+'V200H110'
    path(top,upper?-1:0,3,upper?pri:off)
    path(bottom,lower?1:0,3,lower?pri:off)
    pin(169,130,white);pin(157,140,white,3.2)
   }else path('M110 60H169V94'+VP+'V200H110',s.ip,7)
   core(169,217)
   // The freewheel branch represents the rectifier's equivalent path,
   // not an extra discrete diode or a resolved commutation mechanism.
   path('M255 200H217V166'+VS+'V60H255',s.ip,6)
   block(255,96,active)
   label(303,104,'AC / DC',white,17)
   const mark=s.free?'Free':s.idle?'Idle':sign>0?'＋':'−'
   label(303,145,mark,s.idle?lilac:carry,19)
   label(303,177,'Rect.',grey,16)
   const fw=s.free&&s.il?aqua:off
   path('M351 60H383',Math.abs(s.ip),1,active)
   path('M383 200H351',Math.abs(s.ip),1,active)
   const freePath='M383 200V60'
   stroke('M383 200V142M383 118V60M370 118H396',fw)
   parts.push(`<path d="M371 142H395L383 118Z" fill="${fw}"/>`)
   if(s.free&&s.il)flow(freePath,1,4,fw)
   label(411,136,sub('D','eq'),fw,16)
   pin(383,60,ci);pin(383,200,ci)
   path('M383 60H411'+H+'H503',s.il,4,ci)
   path('M503 200H383',s.il,3,ci)
   label(443,29,sub('L','o'),ci)
   label(383,29,sub('V','r'))
   stroke('M503 60V124M503 136V200M487 124H519M487 136H519',cap)
   const out='H579V100'+R+'V200H503'
   stroke('M503 60'+out,load)
   pin(503,60,load);pin(503,200,load)
   if(s.il)flow('M503 60'+out,1,8,load)
   else flow('M503 124V60'+out+'V136',1,11,load)
   label(474,136,sub('C','o'),cap)
   label(610,137,'R',load)
   label(545,29,sub('V','o'))
   label(196,238,sub('i','P')+'*'+(s.ip>0?(push?' ↓':' →'):s.ip<0?(push?' ↑':' ←'):' = 0'),pri)
   label(443,238,sub('i','L')+(s.il?' →':' = 0'),ci)
   if(ps)label(61,239,'A '+s.ga+'   B '+s.gb,grey,16)
  }
  if(['llc','clllc','dab'].includes(id))res();else pwm()
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 260" width="100%" style="height:auto" class="cl-circuit" fill="none" stroke-linecap="round" stroke-linejoin="round" font-family="system-ui,sans-serif" font-weight="500">${parts.join('')}<g opacity="0"><set attributeName="opacity" to="1" begin="0s" dur="indefinite"/>${motion.join('')}</g></svg>`
 }
})();

;
/* One topology selector shared by the original diode lab and the new engines. */
;(()=>{
'use strict'
const root=document.getElementById('cl46')
if(!root)return
const native=!!root.closest('#pelab-v2'),en=document.documentElement.dataset.lang==='en',t=(a,b)=>en?b:a
const {num,scale,scope}=window.scope47
const $=id=>root.querySelector('#x-'+id),qa=s=>Array.from(root.querySelectorAll(s)),by=id=>document.getElementById(id)
const safe=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
const models=window.Lab47,legacy=by('base47'),classicNames={buck:'Buck',boost:'Boost',inverting:'Inverting Buck–Boost',sepic:'SEPIC',flyback:'Flyback',forward:'Forward',buck2:'2φ Buck',boost2:'2φ Boost'}
const groups=[
 [t('諧振與雙向','Resonant & bidirectional'),['llc','clllc','dab']],
 [t('隔離式 PWM','Isolated PWM'),['psfb','flyback','forward','pushpull','halfbridge','fullbridge']],
 [t('非隔離 DC-DC','Non-isolated DC-DC'),['buck','boost','inverting','four','sepic','cuk','zeta']],
 [t('多電平與交錯','Multilevel & interleaved'),['npc','flying','buck2','boost2']],
 ['AC-DC',['pfc']]]
const ids=groups.flatMap(g=>g[1]),title=id=>models[id]?.name||classicNames[id]
const quick=['llc','dab','psfb','pfc','buck','boost']
const svg=(path,size=18)=>`<svg style="--icon-size:${size}px" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.9" aria-hidden="true"><path d="${path}"/></svg>`
const wave=svg('M1 12h5l3-9 5 18 3-9h6',20),next=svg('m5 5 10 7-10 7zM19 5v14'),chev=svg('m6 9 6 6 6-6')
const shapes=['M2 12q5-18 10 0t10 0','M2 15V5H11V15H22M2 19H8V9H18V19H22','M2 16V6H8V16H15V6H21V16','M2 17Q7 0 12 17Q17 0 22 17','M2 5H8L16 19H22M11 19H16V14','M2 19H8L16 5H22M11 5H16V10']
const norm=k=>k==='bb'?'inverting':k
const standard=window.PE46load,oldBuck=window.PELabApplyBuck
const mobile=()=>window.innerWidth<780
const advanced=document.createElement('div');advanced.id='advanced47'
root.append(advanced)
root.insertAdjacentHTML('afterbegin',`<div class="cl-title x-header"><div><div class="cl-kicker">${wave} CIRCUIT PLAYGROUND</div><h2>${t('即時電路實驗室','Live circuit lab')}</h2></div>
<div class="cl-headbuttons"><button id="x-reset" title="${t('重設本架構','Reset current topology')}">${svg('M4 4v6h6m-6 0a8.5 8.5 0 1 1 1 7')}${t('重設','Reset')}</button><button id="x-csv">${svg('M12 2v13m-5-5 5 5 5-5M3 15v5h18v-5')}<span>${t('匯出波形','Export')}</span> CSV</button></div></div>
<div class="x-catalog"><div class="x-faves">${quick.map((k,i)=>`<button data-quick="${k}">${svg(shapes[i],20)}${title(k)}</button>`).join('')}</div>
<div class="x-select"><div>${svg('M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z')}<b id="x-selection"></b>${chev}</div><select id="x-model" aria-label="${t('選擇全部 21 種架構','Choose from 21 topologies')}">${groups.map(([g,arr])=>`<optgroup label="${g}">${arr.map(i=>`<option value="${i}">${title(i)}</option>`).join('')}</optgroup>`).join('')}</select></div></div>`)
advanced.innerHTML=`<div class="cl-stage">
<aside class="cl-panel cl-sidebar">
 <div class="cl-modebox">
  <div class="cl-line"><strong>${t('工作模式','Operating mode')}</strong><span id="x-mode" role="status"></span></div>
  <div id="x-presets"></div>
  <p id="x-help"></p>
  <div id="x-options"></div>
 </div>
 <details class="cl-controls" id="x-params" ${mobile()?'':'open'}><summary>${svg('M3 6h7m4 0h7M3 17h11m4 0h3M10 3v6m6 5v6')}${t('電路參數','Parameters')}<span id="x-summary"></span>${chev}</summary><div id="x-fields"></div></details>
 <div id="x-error" role="alert" hidden></div>
</aside>
<div class="cl-right" id="x-main">
 <div class="cl-panel cl-metrics" id="x-metrics"></div>
 <div class="cl-panel cl-views">
  <section class="cl-sch">
   <div class="cl-line"><strong id="x-name"></strong><span id="x-tag"></span></div>
   <div id="x-art"></div>
   <div id="x-path"><b id="x-state"></b><p id="x-info"></p></div>
  </section>
  <section class="cl-scope">
   <div class="cl-line"><strong>${wave}${t('即時波形','Scope')}</strong><select id="x-view" aria-label="${t('波形通道','Scope channels')}"></select></div>
   <div id="x-plot" role="img" aria-label="${t('點選波形移動游標','Move the probe on the waveforms')}"></div>
   <div id="x-samples"></div>
  </section>
  <div class="cl-player">
   <button id="x-play"></button>
   <button id="x-step" aria-label="${t('下一區間','Next interval')}">${next}<span>${t('下一區間','Step')}</span></button>
   <div class="cl-scrub"><input type="range" id="x-phase" min="0" max="999999" step="1" aria-label="${t('移動時間游標','Probe position')}"><output id="x-time"></output></div>
   <select id="x-speed" aria-label="${t('播放速度','Speed')}"><option value="10">0.5×</option><option value="5" selected>1×</option><option value="2.5">2×</option><option value="1.25">4×</option></select>
  </div>
 </div>
 <section class="cl-panel x-timeline">
  <div class="cl-line"><strong>${t('週期分解','Cycle timing')}</strong><span id="x-period"></span></div>
  <div id="x-bars"></div><div id="x-intervals"></div>
 </section>
 <div class="cl-panel x-compare"><button id="x-pin">${t('記錄基準','Pin reference')}</button><div><strong id="x-ref"></strong><p id="x-caption"></p></div></div>
</div>
</div>
<details class="cl-panel cl-doc" id="x-doc"><summary>${svg('M12 11v6m0-10v.5M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0')}${t('模型、限制與公開來源','Model, limitations and sources')}${chev}</summary><div id="x-notes"></div></details>
<div class="cl-floor"><span>${t('理想穩態試算 · 等效電路示意','Ideal steady state · Equivalent circuit')}</span><span id="x-end"></span></div>`
let id='',def,p,op,fields,switches,presets,track=0,artKey='',pos=.105,active=-1,waveform,pin,valid=false
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,frame=0,ts=0
const round=x=>Number(x.toPrecision(12))
const eqType=k=>['llc','clllc'].includes(k)
const displayInput=(key,val)=>{if(by('x-in-'+key))$('in-'+key).value=Number.isFinite(val)?round(val):''}
function controls(){
 fields=def.fields(t);switches=def.switches?.(t)||[];presets=def.presets(t)
 $('name').textContent=def.title(t)
 $('tag').textContent=eqType(id)?'FHA':id==='dab'?'SPS':id==='pfc'?'PFC':def.name
 $('presets').innerHTML=presets.map(([name],j)=>`<button data-preset="${j}">${name}</button>`).join('')
 $('help').textContent=eqType(id)?t('切換頻率或負載 Q，觀察電流相位。','Change frequency or Q to inspect phase.'):id==='dab'?t('改變相移角 φ，正負號決定傳能方向。','Shift φ to reverse power flow.'):id==='pfc'?t('模式鍵會調整功率或啟用臨界變頻。','Presets set power or enable variable BCM.'):t('切換導通模式會改變負載 R。','Mode presets change load R.')
 $('options').innerHTML=switches.map(([k,name,opts])=>`<label>${name}<select id="x-opt-${k}">${opts.map(([val,txt])=>`<option value="${val}">${txt}</option>`).join('')}</select></label>`).join('')
 $('fields').innerHTML=fields.map(([k,name,u,lo,hi])=>`<div class="cl-field"><div><label for="x-in-${k}">${name}</label><div class="cl-edit"><input type="number" id="x-in-${k}" min="${lo}" max="${hi}" step="any" inputmode="${lo<0?'text':'decimal'}" title="${lo} – ${hi} ${u}" autocomplete="off" required><span>${u}</span></div></div><input id="x-range-${k}" type="range" step="any" aria-label="${name}"></div>`).join('')
 for(const [k] of switches)$('opt-'+k).onchange=e=>{p[k]=e.target.value;if(k==='domain'){pin=null;track=0}active=-1;update()}
 for(const [k,,,lo,hi,step] of fields){
  const input=$('in-'+k)
  input.oninput=()=>{p[k]=input.valueAsNumber;active=-1;update()}
  input.onblur=()=>{if(valid)displayInput(k,p[k])}
  $('range-'+k).oninput=e=>{
   let value=round(Math.min(hi,Math.max(lo,Math.round(e.target.value/step)*step)))
   if(k==='r'&&op?.critical&&Math.abs(value/op.critical-1)<.007&&op.critical<=hi&&op.critical>=lo)value=op.critical
   p[k]=value;displayInput(k,value);active=-1;update()
  }
 }
 qa('[data-preset]').forEach((b,index)=>b.onclick=()=>{
  try{
   const next=presets[index][1]({...p})
   if(id==='pfc'&&index<3)next.domain='hf'
   if(next.domain!==p.domain){pin=null;track=0}
   p=next;active=index
   assign();update()
  }catch(err){error(err.message)}
 })
 $('end').innerHTML=native&&id==='llc'?`<a href="#/llc">LLC Design Lab →</a>`:native?`<a href="#/topology">${t('架構總覽','Topology Explorer')} →</a>`:'PE.LAB  /  V4.7'
}
function assign(){for(const [key] of fields)displayInput(key,p[key]);for(const [key] of switches)$('opt-'+key).value=p[key]}
function error(msg){
 valid=false;stop()
 $('error').textContent=msg;$('error').hidden=false;$('main').hidden=true;$('doc').hidden=true;$('mode').textContent='—';$('csv').disabled=true
 $('params').open=true;$('summary').textContent=''
}
function update(){
 if(id==='pfc')$('help').textContent=p.domain==='line'?t('全週期採平均電流包絡。點 CCM、BCM 或 DCM 回到開關週期。','Line view shows averages. Select CCM, BCM or DCM for switching detail.'):t('模式鍵會調整功率或啟用臨界變頻。','Presets set power or enable variable BCM.')
 artKey=''
 let invalid=''
 for(const [k,label,unit,min,max,,,low,high] of fields){
  const input=$('in-'+k),slider=$('range-'+k)
  const disabled=id==='pfc'&&((k==='fs'&&p.control==='bcm')||(k==='hz'&&p.domain==='hf'))
  input.disabled=slider.disabled=disabled
  if(disabled&&(!Number.isFinite(p[k])||p[k]<min||p[k]>max)){
    p[k]=fields.find(v=>v[0]===k)[6];displayInput(k,p[k])
  }
  const v=p[k],bad=!Number.isFinite(v)||v<min||v>max
  input.setAttribute('aria-invalid',String(bad))
  if(bad&&!invalid)invalid=label+' · '+min+' – '+max+' '+unit
  if(!bad){
   slider.min=Math.min(low??min,v);slider.max=Math.max(high??max,v);slider.value=v
   slider.style.setProperty('--q',(v-slider.min)/(slider.max-slider.min)*100+'%')
   slider.setAttribute('aria-valuetext',num(v,6)+' '+unit)
  }
 }
 if(invalid)return error(invalid)
 try{op=def.solve({...p},t)}catch(err){return error(err.message)}
 valid=true;$('error').hidden=true;$('main').hidden=false;$('doc').hidden=false;$('csv').disabled=false
 $('mode').textContent=op.mode
 $('mode').className=op.mode.includes('DCM')?'idle':op.mode.includes('BCM')?'boundary':''
 $('summary').textContent=id==='pfc'?num(p.vac)+' V · '+num(p.power)+' W':num(p.vin)+' V · '+num(p.fs)+' kHz'
 qa('[data-preset]').forEach((b,j)=>b.setAttribute('aria-pressed',String(active===j||(active===-1&&op.mode.split(' · ').includes(presets[j][0])))))
 $('metrics').innerHTML=op.metrics.map(([k,v,u],j)=>{
   const delta=pin?v-pin.op.metrics[j][1]:0
   return `<div><small>${safe(k)}</small><strong>${num(v,5)} <em>${safe(u)}</em></strong>${pin?`<small class="x-delta">Δ ${delta>1e-10?'+':''}${num(delta)}</small>`:''}</div>`
 }).join('')
 $('view').innerHTML=op.views.map(([n],j)=>`<option value="${j}">${n}</option>`).join('')
 track=Math.min(track,op.views.length-1);$('view').value=track
 const [f,u]=scale(op)
 $('period').textContent='T = '+num(op.T*f,5)+' '+u+(Number.isFinite(op.critical)?'  ·  Rcrit = '+num(op.critical,5)+' Ω':'')
 $('bars').innerHTML=op.bands.map((name,i)=>`<div style="width:${100*(op.marks[i+1]-op.marks[i])}%;background:${['#ffda53','#50e1dc','#b59bff','#6cb3ff','#ef9a9e','#6fdbaf'][i%6]}"></div>`).join('')
 $('intervals').innerHTML=op.bands.map((name,j)=>`<button data-slice="${j}"><b>${safe(name)}</b>${num((op.marks[j+1]-op.marks[j])*op.T*f)} ${u}</button>`).join('')
 qa('[data-slice]').forEach((b,j)=>b.onclick=()=>seek((op.marks[j+1]+op.marks[j])*.5))
 $('pin').textContent=pin?t('清除基準','Clear reference'):t('記錄基準','Pin reference')
 $('pin').setAttribute('aria-pressed',String(!!pin))
 $('ref').textContent=pin?t('虛線為基準，依週期對齊','Dashed reference · phase aligned'):t('疊圖比較','Compare waveforms')
 $('caption').textContent=pin?pin.op.mode+' · '+fields.map(([k,n,u])=>pin.p[k]===p[k]?'':n+' '+num(pin.p[k])+u).filter(Boolean).join(' · ')+(Object.keys(p).every(k=>p[k]===pin.p[k])?t('調整參數觀察差異','Change a parameter to compare'):''):t('先記錄波形，再改變參數或工作模式。','Pin this waveform, then adjust parameters or presets.')
 $('notes').innerHTML=`<div>${op.notes.map(n=>`<p>${safe(n)}</p>`).join('')}</div><div><strong>${t('公開技術資料','Technical references')}</strong>${def.sources.map(([label,url])=>`<a target="_blank" rel="noopener noreferrer" href="${safe(url)}">${safe(label)} ↗</a>`).join('')}<p>${t('電路圖是簡化的導電路徑。粒子表示電流方向，播放速度與電流大小無關。','Circuit views show equivalent paths. Dots indicate direction and do not measure magnitude.')}</p></div>`
 drawScope();draw();start()
}

function drawScope(){
 if(!valid)return
 waveform=scope(op,op.views[track][1],pin?.op,1)
 $('plot').innerHTML=waveform.svg
 $('samples').innerHTML=waveform.tracks.map(({name,color},i)=>`<span style="color:${color}">${safe(name)} <b id="x-v${i}"></b></span>`).join('')
 waveform.tracks.forEach((line,i)=>{line.dot=$('dot'+i);line.out=$('v'+i)})
}
function draw(){
 if(!valid||!def)return
 const s=op.sample(pos),last=op.marks.findIndex(v=>v>pos)-1
 const states=['ia','ib','im','vdrv','va','vb','il','ip','free','idle','ga','gb','g1','g2','g3','g4','pwm','rect','iq','id','ic','i2','ix','vac']
 const key=[last,s.state,...states.map(k=>Math.abs(s[k])>1e-9?Math.sign(s[k]):0)].join(':')
 if(key!==artKey){
  const art=['llc','clllc','psfb','dab','halfbridge','fullbridge','pushpull'].includes(id)?window.vector47:window.extraArt47
  $('art').innerHTML=art(id,p,s)
  if(!playing)$('art').querySelector('svg')?.pauseAnimations?.()
  $('state').textContent=s.state
  qa('[data-slice]').forEach((b,i)=>b.setAttribute('aria-current',String(i===last)))
  artKey=key
 }
 $('info').textContent=s.info
 $('phase').value=pos*999999;$('phase').style.setProperty('--q',pos*100+'%')
 const [f,unit]=scale(op)
 $('time').textContent=num(pos*op.T*f,5)+' '+unit
 $('probe').setAttribute('transform','translate('+waveform.X(pos)+' 0)')
 for(const a of waveform.tracks){
  a.dot.setAttribute('cy',a.Y(s[a.key]));a.out.textContent=num(s[a.key],4)+(a.unit?' '+a.unit:'')
 }
}
function stop(){cancelAnimationFrame(frame);frame=ts=0}
const visible=()=>!!def&&valid&&!document.hidden&&!root.closest('[hidden]')
function start(){if(playing&&visible()&&!frame)frame=requestAnimationFrame(tick)}
function tick(now){
 frame=0
 if(!visible()||!playing){ts=0;return}
 if(ts)pos=(pos+Math.min(now-ts,120)/(1000*Number($('speed').value)))%1
 ts=now;draw();start()
}
function play(value){
 playing=value;stop()
 const b=$('play'),label=playing?t('暫停','Pause'):t('播放','Play')
 b.innerHTML=svg(playing?'M8 5v14m8-14v14':'M6 4v16l13-8z',20)
 b.title=label;b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',String(playing))
 const pic=$('art').querySelector('svg')
 if(playing)pic?.unpauseAnimations?.();else pic?.pauseAnimations?.()
 start()
}
function seek(u){if(!valid)return;play(false);pos=Math.max(0,Math.min(1-1e-12,u));draw()}
function pointer(e){
 const rect=$('plot').querySelector('svg').getBoundingClientRect()
 seek(((e.clientX-rect.left)/rect.width*478-75)/389)
}
$('plot').onpointerdown=e=>{$('plot').setPointerCapture(e.pointerId);pointer(e)}
$('plot').onpointermove=e=>{if($('plot').hasPointerCapture(e.pointerId))pointer(e)}
$('play').onclick=()=>play(!playing)
$('step').onclick=()=>{
 const next=op.marks.findIndex(x=>x>pos)
 const index=next<0||next===op.marks.length-1?0:next
 seek((op.marks[index]+op.marks[index+1])/2)
}
$('phase').oninput=e=>seek(Number(e.target.value)/999999)
$('view').onchange=e=>{track=+e.target.value;drawScope();draw()}
$('pin').onclick=()=>{pin=pin?null:{op,p:{...p}};update()}
function exportCSV(){
 if(!valid)return
 const keys=op.traces.map(([key])=>key)
 const rows=[['topology',...Object.keys(p).map(k=>{const unit=fields.find(x=>x[0]===k)?.[2];return 'param_'+k+(unit?'_'+unit:'')}),'time_s','phase','interval',...op.traces.map(([k,,u])=>k+(u?'_'+u:''))]]
 const x=[...op.marks.slice(0,-1),...Array.from({length:1000},(_,i)=>i/1000).filter(v=>op.marks.every(u=>Math.abs(u-v)>1e-12))].sort((a,b)=>a-b)
 for(const u of x){
  const s=op.sample(u)
  rows.push([id,...Object.values(p),op.T*u,u,op.marks.findIndex(v=>v>u),...keys.map(k=>s[k])])
 }
 const file=new Blob(['\ufeff'+rows.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})
 const url=URL.createObjectURL(file),a=document.createElement('a')
 a.href=url;a.download='PELAB_'+id+'_V47.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function show(key,over,fromBuck=false){
 key=norm(key)
 if(!ids.includes(key))return false
 stop()
 const oldHidden=legacy.hidden
 id=key;def=models[key];legacy.hidden=!!def;advanced.hidden=!def
 $('model').value=id
 $('selection').textContent=quick.includes(id)?t('全部架構 · 21','All topologies · 21'):title(id)
 $('selection').parentElement.classList.toggle('x-current',!quick.includes(id))
 qa('[data-quick]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.quick===key)))
 root.setAttribute('data-topology-id',key)
 if(!def){
  if(!fromBuck)standard(key,over?Object.fromEntries(Object.entries(over).filter(([k,v])=>['vin','d','fs','n','l','l2','r'].includes(k)&&Number.isFinite(v))):undefined)
  if(oldHidden)document.dispatchEvent(new Event('lab47:resume'))
  $('csv').disabled=by('cl-csv').disabled
  return true
 }
 track=0;pin=null;valid=false;active=-1;pos=.105
 controls()
 p=Object.fromEntries([...fields.map(x=>[x[0],x[6]]),...switches.map(x=>[x[0],x[3]])])
 if(over)for(const [k,v] of Object.entries(over))if(Object.prototype.hasOwnProperty.call(p,k)&&v!==undefined)p[k]=v
 assign();update();play(playing)
 return true
}
window.PE5LabState=()=>def?(valid?{id,...p,view:String(track)}:null):window.PE5BasicState()
window.PE47load=window.PE46load=show
window.PELabApplyBuck=v=>{const ok=oldBuck(v);if(ok)show('buck',null,true);return ok}
$('model').onchange=e=>show(e.target.value)
qa('[data-quick]').forEach(b=>b.onclick=()=>{if(id!==b.dataset.quick)show(b.dataset.quick)})
$('reset').onclick=()=>show(id)
$('csv').onclick=()=>def?exportCSV():by('cl-csv').click()
new MutationObserver(()=>{if(!def)$('csv').disabled=by('cl-csv').disabled}).observe(by('cl-csv'),{attributes:true,attributeFilter:['disabled']})
for(const e of ['pelab:route','visibilitychange'])document.addEventListener(e,()=>{stop();if(visible()){draw();start()}})
window.addEventListener('pageshow',()=>{stop();start()})
const transfer=by('cl46-open')
if(transfer)transfer.addEventListener('click',()=>{
 const k=norm(by('anim-top').value),d=+by('anim-duty').value
 const over=k==='psfb'?{phi:d*1.8}:k==='dab'?{phi:+by('anim-phi').value}:k==='four'?{region:by('anim-four').value,d}:k==='forward'?{d:Math.min(50,d)}:{d}
 if(k==='pfc'){
   // Recover an ideal CCM operating point matching the old single duty control.
   const D=d/100,peak=230*Math.SQRT2
   over.bus=Math.min(400,peak/(1-D))
   over.angle=Math.asin(Math.min(1,over.bus*(1-D)/peak))*180/Math.PI
   over.power=1500
 }
 show(k,over)
 if(k==='pfc')$('help').textContent=t('依原占空比推算相角與母線，採用 230 V、1.5 kW 的 CCM 範例。','CCM example at 230 V and 1.5 kW. Phase and bus follow the timing duty.')
})
show('llc')
})()
