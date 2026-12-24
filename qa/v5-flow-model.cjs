/* Verify the workflow against the same models as the live site, without a DOM. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const file=k=>fs.readFileSync('public/'+k+'.js','utf8');
const src=file('v5/flow'),lab=file('pelab-v2/lab46');
const ctx=vm.createContext({t:(z,en)=>en,window:null});
ctx.window=ctx;
for(const name of ['model','aidc-model','engineering-model'])vm.runInContext(file('pelab-v2/'+name),ctx);
const section=(s,a,b)=>s.substring(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
vm.runInContext([
 section(lab,'const cfg={','const {solve,critical}'),
 section(src,'const adv=id=>','function setLab'),
 section(src,'function seed(','function enhanceSelector'),
 section(src,'const cases=[',"root.querySelector('.x-catalog')"),
 section(src,'function lossInputs(',"$('loss').querySelector"),
 section(src,'function busPoint(','function updateBus'),
 'Object.assign(window,{cases,cfg});'
].join('\n'),ctx);
const close=(a,b,p=1e-6)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<p, a+' should be '+b);
const basic=Object.fromEntries(Object.entries(ctx.cfg).map(([id,[,,,vin,d,fs,l,r,n=1,l2=33]])=>[id,{id,vin,d,fs,l,r,n,l2}]));
const extra=Object.fromEntries(Object.entries(ctx.Lab47).map(([id,model])=>[id,{id,...Object.fromEntries([...model.fields(ctx.t).map(x=>[x[0],x[6]]),...(model.switches?.(ctx.t)||[]).map(x=>[x[0],x[3]])])}]));
const models={...basic,...extra};assert.equal(Object.keys(models).length,21);
for(const s of Object.values(models)){
 const x=ctx.lossInputs(s);assert.ok(x.pout>0&&x.freq>0);if(x.n)assert.ok(x.irms>0);
}
ctx.cases.forEach(([id,_,data],i)=>{
 const x=ctx.lossInputs({...models[id],...data});
 close(x.pout,[240,120,1000,2000,2777.7777777778,1000][i]);
});
for(const [id,x] of Object.entries(basic)){
 const d=x.d/100,pt=ctx.PE46.solve({...x,type:id,d,fs:x.fs*1000,l:x.l*1e-6,l2:x.l2*1e-6});
 for(const mult of [.4,1,2]){
  const s={...x,r:mult*pt.rcrit},op=ctx.PE46.solve({...s,type:id,d,fs:x.fs*1000,l:x.l*1e-6,l2:x.l2*1e-6});
  const rms=Math.sqrt(Array.from({length:10000},(_,i)=>op.sample((i+.5)/10000).iq**2).reduce((a,b)=>a+b)/10000);
  close(ctx.lossInputs(s).irms,rms);
 }
}
for(const v of [48,50,51,54]){
 const a=ctx.PEAIDC.solve({railV:v,loadKW:120}),out=ctx.busPoint(a,v,.1);
 close(out.i,120000/.96/.9/v);close(out.w,out.i**2*.0001);
}
const s={vmin:36,vmax:60,vo:12,power:250};
close(ctx.lossInputs({...basic.buck,...ctx.seed('buck',s)}).pout,250);
console.log('PASS · 21 model transfers · 6 preset powers · 24 switch RMS checks · four AIDC buses · selector to Buck');
