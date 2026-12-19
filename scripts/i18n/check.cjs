// Lists Chinese UI strings in public/pelab-v2/*.js that the English dictionary
// (public/i18n/en.js) does not cover yet. Run after importing a new homepage
// version: npm run i18n:check
const fs=require('fs'),path=require('path'),vm=require('vm');
const repo=path.resolve(__dirname,'../..');
const win={location:{search:'?lang=en',href:'http://x/?lang=en'},PELAB_EN:null};
const store={};
const ctx={window:win,document:{documentElement:{setAttribute(){},lang:''},addEventListener(){},readyState:'complete',querySelectorAll:()=>[],createTreeWalker:()=>({nextNode:()=>null})},
 navigator:{languages:['en-US']},localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v},URLSearchParams,URL,MutationObserver:class{observe(){}},Set,console};
ctx.window.document=ctx.document;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(repo+'/public/i18n/en.js','utf8').replace(/window\./g,'window.'),ctx);
vm.runInContext(fs.readFileSync(repo+'/public/i18n/i18n.js','utf8'),ctx);
const t=ctx.window.PELAB_I18N.t;
const CJK=/[\u3400-\u9fff]/;const left=new Map();
const dir=repo+'/public/pelab-v2';
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.js'))){
 const s=fs.readFileSync(path.join(dir,f),'utf8');
 const re=/(["'`])((?:\\.|(?!\1).)*?)\1/g;let m;
 while((m=re.exec(s))){ if(!CJK.test(m[2]))continue;
   // Already bilingual in the source: T('中文','English') / ['中文','English',…],
   // { zh:'…', en:'…' } notes, and '中文 / English' messages. These never reach
   // the dictionary, so they are not reported.
   const after=s.slice(re.lastIndex,re.lastIndex+400), before=s.slice(Math.max(0,m.index-6),m.index);
   const next=/^\s*,\s*(["'`])((?:\\.|(?!\1).)*?)\1/.exec(after);
   if(next && !CJK.test(next[2])) continue;
   if(/zh\s*:\s*$/.test(before) || /\b(?:T|txt)\(\s*$/.test(before)) continue;
   const parts=m[2].split(' / '); if(parts.length>1 && !CJK.test(parts[parts.length-1])) continue;
   for(let seg of m[2].split(/<[^>]*>|\$\{[^}]*\}/)){ seg=seg.trim(); if(!seg||!CJK.test(seg))continue;
     const out=t(seg); if(CJK.test(out)) left.set(seg,f);} }
}
for(const [k,f] of left) console.log(f+'\t'+k);
console.log(left.size ? left.size + ' string(s) still need an English entry in public/i18n/en.js' : 'All homepage app strings have English entries.');
process.exitCode = left.size ? 1 : 0;
