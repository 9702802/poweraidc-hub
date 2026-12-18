const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'../public/pelab-v2'),E=require(path.join(base,'engineering-model.js')),T=require(path.join(base,'topology-model.js'));
const nodes={};
function node(id){if(nodes[id])return nodes[id];let html='';return nodes[id]={id,value:'',checked:false,hidden:false,textContent:'',listeners:{},attrs:{},addEventListener(k,f){this.listeners[k]=f},setAttribute(k,v){this.attrs[k]=v},closest(){return null},querySelector(s){return node(id+s)},querySelectorAll(s){if(s!=='[data-k]')return [];return [...html.matchAll(/<input[^>]*data-k="([^"]+)"[^>]*>/g)].map(m=>({dataset:{k:m[1]},type:m[0].includes('checkbox')?'checkbox':'number',checked:false,value:m[0].match(/value="([^"]+)"/)?.[1]||''}))},get innerHTML(){return html},set innerHTML(v){html=v;if(id==='anim-top')this.value='buck'}}}
const doc={getElementById:node},ctx={window:{PELabEngineering:E,PELabTopology:T},document:doc,requestAnimationFrame:()=>{},console};ctx.window.document=doc;vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(base,'engineering-ui.js'),'utf8'),ctx);
for(const id of ['eng-selector','eng-magnetics','eng-transformer','eng-semi','eng-pcb','eng-loop']){const v=node(id+'.eng-output').innerHTML;assert(v.includes('eng-metrics'),id+' did not render metrics');assert(!v.includes('NaN'),id);assert(!v.includes('eng-error'),id+' default error');}
node('eng-tech').value='GaN';node('semi-save').listeners.click();assert(node('semi-compare').innerHTML.includes('GaN'));node('semi-clear').listeners.click();assert.equal(node('semi-compare').textContent,'尚無比較方案。');
node('anim-phase').value='0';node('anim-duty').value='40';node('anim-phi').value='30';node('anim-four').value='buck';
vm.runInContext(fs.readFileSync(path.join(base,'animation.js'),'utf8'),ctx);
for(const d of T.defs){node('anim-top').value=d.id;node('anim-top').listeners.input();assert(node('anim-state').textContent);assert(node('anim-plot').innerHTML.includes('polyline'));assert(!node('anim-plot').innerHTML.includes('NaN'))}
node('anim-top').value='boost';node('anim-phase').value='0';node('anim-top').listeners.input();assert.match(node('anim-state').textContent,/儲能/);node('anim-step').listeners.click();assert.match(node('anim-state').textContent,/釋能/);
console.log('PASS: six calculator default renders, semiconductor compare/clear, 19 animation renders, boost step (DOM stubs, not browser)');
