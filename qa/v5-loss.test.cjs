// node qa/v5-loss.test.cjs — no DOM, no network.
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const pub=path.resolve(__dirname,'../public');
function load(file){
  const context={module:{exports:{}}};
  vm.runInNewContext(fs.readFileSync(path.join(pub,file),'utf8'),context);
  return context.module.exports;
}
const {presets,routeFor,presetAt,loss,boundary,crStress,zvs}=load('v5/loss.js');
const {buckSteadyState}=load('pelab-v2/integrated-model.js');
const close=(a,b,d=.005)=>assert(Math.abs(a-b)<d,`${a} differs from ${b} by ≥ ${d}`);
assert.equal(Object.keys(presets).length,12);
for(const [id,v] of Object.entries(presets)){
  const html=fs.readFileSync(path.join(pub,'tools',id,'index.html'),'utf8');
  const source=html.match(/<caption class="sr">Preset inputs<\/caption>.*?<\/table>/)[0];
  const values=[...source.matchAll(/<td>([\d.]+) /g)].map(m=>+m[1]);
  assert.deepEqual(values,Object.entries(v).filter(([k])=>k!=='mode').map(([,val])=>val),id+' all numbers in table order');
  const expected=routeFor(id);
  assert(html.includes('href="/?preset='+id+'#/'+expected+'"'));
  for(const query of ['preset='+id,'utm_source=seo&utm_medium=pseo&utm_campaign='+id]){
    const url=new URL('https://example.test/?'+query+'#/'+expected);
    assert.equal(presetAt(url),id);
    url.hash='#/home';assert.equal(presetAt(url),null);
  }
  if(expected==='buck-design'){
    const r=buckSteadyState({vin:v.vin,vout:v.vout,iout:v.i,fsw:v.fs*1e3,inductance:v.l*1e-6,capacitance:v.c*1e-6,esr:v.esr*1e-3});
    assert.equal(r.mode,'CCM');
    if(v.vin===24)close(r.deltaVout*1000,17.992,.0005);
    else close(r.ilPeak,22.394,.0005);
  }else if(expected==='loss'){
    const [total,eta]={100:[23.16,97.74],200:[27.32,97.34],500:[39.8,96.17],1000:[60.6,94.29]}[v.freq];
    const r=loss(v);close(r.total,total,1e-9);close(r.eta,eta);
    close(loss(v,500).total-loss(v,100).total,16.64,1e-10);
    assert.equal(loss({...v,irms:0,es:0,qg:0,mag:0,other:0}).eta,100);
  }else if(v.mode==='zvs'){
    const r=zvs(v);close(r.current,1);close(r.margin,-10);close(r.time,111.11);
    assert.equal(zvs({...v,iedge:0}).time,null);
  }else if(v.mode==='cr'){
    const r=crStress(v);close(r.max,350.05);close(r.rms,226.4);close(r.ac,106.1);
  }else{
    const r=boundary(v);
    if(id.includes('capacitive')){close(r.edge,180.82);close(r.margin,10.16)}
    else close(r.gain,({0.2:1.3599,0.4:1,0.8:1.025})[v.q],.00005);
    if(v.fn===1)close(r.slope,-.00105,.000005);
  }
}
for(const id of ['__proto__','toString','constructor','fake',''])assert.equal(routeFor(id),null);
assert.equal(presetAt(new URL('https://example.test/?utm_source=external&utm_campaign=llc-gain-q02#/llc')),null);
console.log('PASS: all 12 example tables, routes, legacy links, model outputs, sweeps and invalid IDs.');
