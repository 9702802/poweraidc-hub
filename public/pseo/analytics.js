/* Only the canonical host loads the tag. Local runs inspect the same gtag queue. */
;(() => {
  'use strict'
  const id='G-E1GDE74W1X'
  const prod=typeof window.offlineQuery==='undefined'&&location.origin==='https://poweraidc-hub.pages.dev'
  const events=new Set(['pseo_cta_click','tool_open','preset_loaded','calc_run','result_copy','compare_select','datasheet_click','scroll_75'])
  const log=window.dataLayer=window.dataLayer||[]
  const gtag=window.gtag=window.gtag||function(){log.push(arguments)}
  let props,seen=false
  function track(name) {
    if(!props||!events.has(name))return
    gtag('event',name,{...props})
  }
  function init(page_type,tool_id,preset_id,slug) {
    // Callers supply compiled metadata only. Raw query values, clipboard and form data are never event fields.
    if(props||![page_type,tool_id,preset_id,slug].every(x=>/^[a-z0-9_-]{1,80}$/.test(x)))return
    props={page_type,tool_id,preset_id,slug}
    const clean='https://poweraidc-hub.pages.dev'+(page_type==='pseo'?'/tools/'+slug+'/':'/lab/')
    const config={page_location:clean,page_referrer:'',page_title:document.title,allow_google_signals:false,allow_ad_personalization_signals:false,send_page_view:false}
    if(!prod)config.debug_mode=true
    if(page_type==='calculator'){
      const q=new URLSearchParams(location.search)
      if(q.get('utm_source')==='seo'&&q.get('utm_medium')==='pseo'&&q.get('utm_campaign')===slug)
        Object.assign(config,{campaign_source:'seo',campaign_medium:'pseo',campaign_name:slug})
    }
    gtag('js',new Date())
    gtag('config',id,config)
    gtag('event','page_view',{...props,page_location:clean,page_referrer:'',page_title:document.title})
    if(prod) {
      const tag=document.createElement('script')
      tag.async=true
      tag.src='https://www.googletagmanager.com/gtag/js?id='+id
      document.head.append(tag)
    }
    document.addEventListener('click',e=>{
      const a=e.target.closest('a')
      if(a?.hasAttribute('data-open'))track('pseo_cta_click')
      if(a?.hasAttribute('data-sheet'))track('datasheet_click')
    })
    window.addEventListener('scroll',()=>{
      const range=document.documentElement.scrollHeight-window.innerHeight
      if(!seen&&range>0&&window.scrollY/range>=.75){seen=true;track('scroll_75')}
    },{passive:true})
  }
  window.NoteEvents={init,track}
  const b=document.body.dataset
  if(b.slug)init('pseo',b.tool,b.slug,b.slug)
})()
