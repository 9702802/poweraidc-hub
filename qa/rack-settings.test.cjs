/* Offline settings round trip with file and DOM stubs. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const js=name=>fs.readFileSync(path.join(__dirname,'../public/pelab-v2',name+'.js'),'utf8');
const win={PEAIDC:require('../public/pelab-v2/aidc-model.js'),PERack:require('../public/pelab-v2/rack-model.js'),PEPulse:require('../public/pelab-v2/pulse-model.js'),PEAIDCRefs:[],PERackRefs:[]};
const fields={},host={},fake={'#ax-msg':{},'#ax-rail':{},'#ax-file':{addEventListener(type,fn){assert.equal(type,'change');fake.load=fn}}};
let blob,clicks=0,switched=0;
const ctx=vm.createContext({host,window:win,document:{getElementById:()=>host,documentElement:{dataset:{lang:'zh'}},createElement:()=>({click(){clicks++},remove(){}}),body:{appendChild(){}}},
 URL:{createObjectURL(o){blob=o},revokeObjectURL(){}},setTimeout:()=>{},Blob});
vm.runInContext(js('rack-ui'),ctx);
const src=js('aidc-ui');
const source=src.slice(src.indexOf('const M=window.'),src.indexOf('const symbol='));
vm.runInContext(source+';this.api={tools,state,definitions,input}',ctx);
const {tools,state,definitions,input}=ctx.api;
assert.equal(state.railV,48);
for(const k of Object.keys(definitions)){
 fields[k]={dataset:{field:k},value:input[k],get valueAsNumber(){return Number(this.value)}};
 fake['#ax-'+k]=fields[k];
}
host.querySelector=key=>fake[key];
host.querySelectorAll=key=>{assert.equal(key,'[data-field]');return Object.values(fields)};
tools.setup({switchTab(t){state.tab=t;switched++},syncSlider(){}});
const load=(str,size=str.length)=>fake.load({target:{files:[{size,text:async()=>str}]}});
(async()=>{
 for (const railV of [48,50,51,54]) for(const powerPath of ['high','dc','direct','bypass']){
 const initialClicks=clicks,initialSwitches=switched;
 state.tab='pulse'; state.spares=2; state.path=powerPath;state.railV=railV;
 fields.capMF.value=40;
 tools.save();assert.equal(clicks,initialClicks+1);
 const src=await blob.text(),obj=JSON.parse(src);
 assert.equal(obj.railV,railV);assert.equal(obj.values.capMF,40);assert.equal(obj.format,'PELAB-RACK-4.5');
 fields.capMF.value=90;state.path='direct';state.tab='density';state.spares=0;state.railV=48;
 await load(src);
 assert.equal(switched,initialSwitches+1);assert.equal(state.railV,railV);assert.equal(state.tab,'pulse');
 assert.equal(+fake['#ax-rail'].value,railV);
 assert.equal(state.path,powerPath);assert.equal(state.spares,2);assert.equal(fields.capMF.value,40);
 const chain=win.PEAIDC.solve({...obj.values,path:state.path,railV:state.railV});
 assert.equal(chain.stages[0].vout,powerPath==='bypass'?12:railV);
 }
 assert.equal(switched,16);
 const src=await blob.text(),obj=JSON.parse(src),validLoads=switched;
 console.log('PASS: 16 settings round trips covering all bus options and paths');
 fields.capMF.value=36;
 for(const invalid of [{path:'bad'},{tab:['shelf']},{tab:'__proto__'},{spares:-2},{format:'wrong'},{railV:800},{values:{}},...['slots','limitC','capMF','sohPct','endV'].map((k,i)=>({values:{...obj.values,[k]:[1.1,10,-1,200,49][i]}}))]){
  await load(JSON.stringify({...obj,...invalid}));
  assert.equal(switched,validLoads);assert.equal(fields.capMF.value,36);
 }
 await load('{');await load(src,65536);assert.equal(switched,validLoads);
 fields.startV.value=12;tools.save();assert.equal(clicks,16);
 const dir=path.join(__dirname,'../examples');
 for(const f of fs.readdirSync(dir).filter(x=>x.endsWith('.json'))){
  const src=fs.readFileSync(path.join(dir,f),'utf8'),cfg=JSON.parse(src),before=switched;
  await load(src);assert.equal(switched,before+1);assert.equal(state.tab,cfg.tab);
  for(const [k,v] of Object.entries(cfg.values))assert.equal(fields[k].valueAsNumber,v);
 }
 const exampleCount=switched-validLoads;
 assert.ok(exampleCount>=3);
 console.log('PASS: '+exampleCount+' complete example imports');
 console.log('PASS: settings save and restore, '+Object.keys(fields).length+' numeric fields, route, rail, redundancy, 14 invalid imports rejected with no partial changes');
})().catch(error=>{console.error(error);process.exitCode=1});

