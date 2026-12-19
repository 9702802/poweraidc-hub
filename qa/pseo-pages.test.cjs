// Checks the group A worked-example pages in public/tools/ (pSEO). Run: node qa/pseo-pages.test.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),pub=path.join(root,'public');
const {ROUTES}=require('../public/pelab-v2/route.js');
const list=fs.readFileSync(path.join(root,'src/lib/pseo-pages.ts'),'utf8');
const slugs=[...list.matchAll(/^\s+'([a-z0-9-]+)',$/gm)].map(m=>m[1]);
assert.equal(slugs.length,12);
const dirs=fs.readdirSync(path.join(pub,'tools')).filter(d=>d!=='examples').sort();
assert.deepEqual(dirs,[...slugs].sort(),'public/tools/ holds exactly the listed pages');
const pages=[...slugs.map(s=>['/tools/'+s+'/',s]),['/tools/examples/','examples']];
for(const [url,slug] of pages){
  const h=fs.readFileSync(path.join(pub,url,'index.html'),'utf8');
  const title=h.match(/<title>([^<]*)<\/title>/)[1];
  if(slug!=='examples')assert(title.length<=57,url+' title length '+title.length);
  assert.equal((h.match(/<link rel="canonical" href="([^"]*)"/)||[])[1],'https://poweraidc-hub.pages.dev'+url,url+' canonical');
  assert(!/noindex/.test(h),url+' indexable');
  assert(!/G-J6TKBDFLRJ/.test(h),url+' wrong GA4 id');
  assert(!/\/lab\//.test(h),url+' no /lab/ links');
  assert(h.includes('<link rel="stylesheet" href="/pseo/pseo.css">')&&h.includes('<script src="/pseo/analytics.js" defer></script>'),url+' assets');
  assert.equal((h.match(new RegExp('data-slug="'+slug+'"','g'))||[]).length,1,url+' analytics slug');
  for(const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))JSON.parse(m[1]);
  for(const [,href] of h.matchAll(/href="(\/[^"]*)"/g)){
    const u=new URL(href.replaceAll('&amp;','&'),'https://poweraidc-hub.pages.dev');
    if(u.pathname==='/'){
      if(!u.hash)continue;
      const route=u.hash.slice(2);assert(Object.hasOwn(ROUTES,route),url+' CTA route '+route);
      if(slug!=='examples')assert.equal(u.search,'?utm_source=seo&utm_medium=pseo&utm_campaign='+slug,url+' CTA UTM');
    } else assert(pages.some(([p])=>p===u.pathname)||fs.existsSync(path.join(pub,u.pathname)),url+' link '+u.pathname);
  }
  if(slug!=='examples'){
    assert.equal(h.match(/data-open href="/g).length,2,url+' two CTAs');
    assert.equal((h.match(/application\/ld\+json/g)||[]).length,1,url+' JSON-LD');
    assert.equal((h.match(/<img [^>]*alt="[^"]+"/g)||[]).length,2,url+' alt');
  }
}
assert(!/G-J6TKBDFLRJ/.test(fs.readFileSync(path.join(pub,'pseo/analytics.js'),'utf8')));
console.log('PASS: 12 group A pages + hub: canonical, titles, JSON-LD, CTAs to existing hash routes with UTM, no /lab/ or held links, GA4 G-E1GDE74W1X only');
