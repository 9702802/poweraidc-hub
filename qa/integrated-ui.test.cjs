const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const M=require('../public/pelab-v2/integrated-model.js');
function el(attrs={},value=''){return {dataset:{...attrs},value,options:[],listeners:{},hidden:false,disabled:false,innerHTML:'',addEventListener(k,f){this.listeners[k]=f}}}
function root(){
 const nodes=new Map(),o={};
 function add(sel,e){
  nodes.set(sel,e)
  e.closest=()=>nodes.get(sel.replace('data-value','data-field'))
  e.parentNode={firstChild:{textContent:sel}}
  Object.defineProperty(e,'selectedOptions',{get(){return [{textContent:e.value}]}})
 }
 Object.defineProperty(o,'innerHTML',{set(html){
  for(const m of html.matchAll(/<input[^>]*data-value="([^"]+)"[^>]*value="([^"]*)"[^>]*>/g)){add('[data-value="'+m[1]+'"]',el({},m[2]));add('[data-field="'+m[1]+'"]',el())}
  for(const m of html.matchAll(/<select data-(unit|mode)="([^"]+)"[^>]*>(.*?)<\/select>/g)){let opts=[...m[3].matchAll(/<option value="([^"]+)"( selected)?>/g)];const e=el({[m[1]]:m[2]},(opts.find(x=>x[2])||opts[0])[1]);e.options=opts.map(x=>({value:x[1]}));add('[data-'+m[1]+'="'+m[2]+'"]',e)}
  for(const m of html.matchAll(/data-preset="(\d+)"/g))add('[data-preset="'+m[1]+'"]',el({preset:m[1]}));
  for(const k of ['reset','transfer','import'])if(html.includes('data-'+k))add('[data-'+k+']',el());
  add('.pe-int-result',el());
 }});
 const parts={
  '.pe-int-result .pe-note':/<p class="pe-note">([^<]+)<\/p>/g,
  '.pe-int-result .pe-int-warning':/<p class="pe-int-warning">([^<]+)<\/p>/g,
  '.pe-int-metrics strong':/<strong>([^<]+)<\/strong>/g
 };
 o.querySelector=s=>nodes.get(s)??o.querySelectorAll(s)[0];
 o.querySelectorAll=s=>parts[s]
  ? [...nodes.get('.pe-int-result').innerHTML.matchAll(parts[s])].map(m=>({textContent:m[1]}))
  : [...nodes].filter(([k])=>s.split(/,\s*/).some(a=>a.endsWith(']')&&k.startsWith(a.slice(0,-1)))).map(([,e])=>e);
 return o;
}
const ids=['buck-design','ipc2221','efficiency','gate-drive'],roots=Object.fromEntries(ids.map(x=>['int-'+x,root()]));
let transfer;
const ctx={console,window:{PELabIntegrated:M,PELabLossCase:{pout:1000,pin:1025},PELabApplyBuck:v=>(transfer=v,true)},document:{getElementById:id=>roots[id]},location:{hash:''}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(require.resolve('../public/pelab-v2/integrated-ui.js'),'utf8'),ctx);
const get=(id,s)=>roots['int-'+id].querySelector(s);
const result=id=>get(id,'.pe-int-result').innerHTML;
for(const id of ids){assert(!result(id).includes('輸入無效'),id);assert(result(id).includes('pe-int-metrics'),id)}
get('buck-design','[data-transfer]').listeners.click();assert.equal(ctx.location.hash,'#/pe-lab');assert.equal(transfer.vin,12);
get('buck-design','[data-preset="3"]').listeners.click();assert(result('buck-design').includes('DCM：'));assert(get('buck-design','[data-transfer]').disabled);
assert.equal(M.outputFor('buck-design').status,'warning')
assert.ok(M.outputFor('buck-design').warning.includes('DCM'))
assert.equal(M.outputFor('ipc2221').status,'valid')
const mode=get('ipc2221','[data-mode="calc"]');for(const k of ['current','rise','width']){mode.value=k;mode.listeners.input();assert(result('ipc2221').includes('pe-int-metrics'));}
get('efficiency','[data-import]').listeners.click();assert(result('efficiency').includes('25 W'));assert(result('efficiency').includes('尚差'));
const q=get('gate-drive','[data-value="q"]');q.value='';q.listeners.input();assert(result('gate-drive').includes('輸入無效'));
console.log('PASS: four integrated UI default renders, Buck transfer/DCM disable, IPC three modes, loss import, invalid input (DOM stubs)');
