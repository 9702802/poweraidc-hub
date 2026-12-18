const assert=require('node:assert/strict'),M=require('../public/pelab-v2/integrated-model.js'),P=require('../public/pelab-v2/model.js');
const near=(a,b)=>assert(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(b)),a+' != '+b);
const params={vin:12,vout:5,fsw:500e3,inductance:10e-6,capacitance:44e-6,esr:.01,iout:2};
let r=M.buckSteadyState(params);
near(r.duty,5/12);near(r.deltaIL,7/12);near(r.deltaVoutCap,(7/12)/(8*500e3*44e-6));near(r.deltaVoutEsr,7/1200);near(r.deltaVout,r.deltaVoutCap+r.deltaVoutEsr);assert.equal(r.mode,'CCM');
assert.equal(M.buckSteadyState({...params,iout:.2}).mode,'DCM');assert.equal(M.buckSteadyState({...params,iout:r.deltaIL/2}).mode,'CCM');
for(let i=1;i<=200;i++){const v={...params,vin:12+i/10,iout:2+i/100,inductance:(10+i/10)*1e-6};const b=M.buckSteadyState(v);const p=P.solve({type:'buck',vin:v.vin,d:b.duty,fs:v.fsw,l:v.inductance,r:v.vout/v.iout});near(p.vo,v.vout);near(p.delta,b.deltaIL);near(p.peak,b.ilPeak)}
for(const layer of ['external','internal'])for(let i=1;i<=100;i++){const a={layer,widthMil:i+20,thicknessMil:1.378,deltaT:10+i/2},c=M.traceCurrent(a),w=M.traceWidth({...a,current:c.current}),t=M.traceTemperatureRise({...a,current:c.current});near(w.widthMil,a.widthMil);near(t.deltaT,a.deltaT);}
assert(M.traceWidth({layer:'internal',current:40,thicknessMil:1.378,deltaT:5}).warnings.length===2);
near(M.deltaFtoC(18),10);near(M.widthToMil(2.54,'mm'),100);near(M.thicknessToMil(35,'um'),35/25.4);near(M.toHertz(1,'MHz'),1e6);near(M.toHenries(1,'nH'),1e-9);near(M.toFarads(1,'mF'),1e-3);near(M.toOhms(10,'mOhm'),.01);near(M.toAmps(1,'mA'),.001);near(M.toVolts(1000,'mV'),1);near(M.toWatts(1.2,'MW'),1.2e6);
const e=M.lossFromEfficiency({pout:6000,efficiency:.98});near(e.pin,6122.448979591837);near(e.ploss,122.448979591837);near(M.efficiencyFromPowers({pin:e.pin,pout:6000}).efficiency,.98);near(M.lossBudget(6000,.985,e.ploss).margin,6000/.985-e.pin);
assert.equal(M.efficiencyFromPowers({pin:5,pout:0}).efficiency,0);assert.equal(M.lossFromEfficiency({pout:0,efficiency:1}).ploss,0);near(M.gateDrive(40e-9,10,100e3,2),.08);
for(const invalid of [()=>M.gateDrive(1,1,1,1.5),()=>M.lossFromEfficiency({pout:1,efficiency:0}),()=>M.buckSteadyState({...params,vout:12}),()=>M.traceCurrent({layer:'external',widthMil:0,thicknessMil:1,deltaT:10}),()=>M.efficiencyFromPowers({pin:1,pout:2})])assert.throws(invalid);
console.log('PASS: legacy calculation models, 200 Buck waveform parity points, 200 IPC round trips, units, DCM warning, loss budget, gate drive and invalid inputs');
