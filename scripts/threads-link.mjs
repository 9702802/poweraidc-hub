// External Threads links only. No requests, accounts, storage, or clipboard access.
import {pathToFileURL} from 'node:url'
const origin='https://poweraidc-hub.pages.dev'
export const campaign='pelab_threads_14d'
const routes=["home","pe-lab","topology","llc","loss","aidc","pe-benchmark","selector","animation","magnetics","semiconductor","control","pcb","archive","buck-design","ipc2221","efficiency","gate-drive"]
const cases=["buck-24v-to-5v-10a","buck-48v-to-12v-20a","llc-capacitive-region-boundary","llc-cr-voltage-stress","llc-gain-q02","llc-gain-q04","llc-gain-q08","llc-loss-100khz-1kw","llc-loss-1mhz-1kw","llc-loss-200khz-1kw","llc-loss-500khz-1kw","llc-zvs-boundary-light-load"]
const reading=["/weekly/","/weekly/2026-12-21/","/daily/2026-12-15-terawulf-rack-cooling-design-basis/","/daily/2026-12-16-navitas-xfab-sic-wafer-capacity/","/daily/2026-12-17-infineon-desat-eicedriver/"]
export const links=new Map()
function add(path,content){
 if(links.has(path)||[...links.values()].includes(content))throw Error('Duplicate link key')
 links.set(path,content)
}
for(const path of reading)add(path,'article-'+path.slice(1,-1).replace('/','-'))
for(const id of routes)add('/#/'+id,'tool-'+id)
add('/tools/examples/','article-examples')
for(const id of cases){
 const route=id.startsWith('buck-')?'buck-design':id.startsWith('llc-loss-')?'loss':'llc'
 add('/tools/'+id+'/','article-'+id)
 add('/?preset='+id+'#/'+route,'preset-'+id)
}
export function link(path,utmId){
 // Strict exact match. Never parse and rewrite tagged, private, ambiguous or third-party URLs.
 if(typeof path!=='string')throw Error('Choose a catalog destination')
 const key=path.startsWith(origin+'/')?path.slice(origin.length):path
 const content=links.get(key)
 if(!content)throw Error('Unlisted destination. Use --list. Existing links stay unchanged.')
 const u=new URL(key,origin)
 u.searchParams.set('utm_source','threads')
 u.searchParams.set('utm_medium','social')
 u.searchParams.set('utm_campaign',campaign)
 u.searchParams.set('utm_content',content)
 // utm_id is separate. No numeric ID was supplied. Never create one by default.
 if(utmId!==undefined){
  if(utmId!==campaign)throw Error('Unapproved campaign ID')
  u.searchParams.set('utm_id',utmId)
 }
 return u.href
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [target,...extra]=process.argv.slice(2)
 if(extra.length)throw Error('Use one untagged destination')
 if(target==='--list')for(const dest of links.keys())console.log(dest+'\t'+link(dest))
 else console.log(link(target))
}
