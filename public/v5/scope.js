/* Ideal buck with a resistive load. Duty limits keep the inductor current continuous. */
;(()=>{
 const el=k=>document.getElementById('v5-'+k),app=document.getElementById('pelab-v2')
 const tr=(z,e)=>document.documentElement.dataset.lang==='en'?e:z
 let d=.5,t=0,last=0,frame,on=null,play=!matchMedia('(prefers-reduced-motion: reduce)').matches,visible=true
 function paint(){
   const charge=t<d
   if(charge!==on){
     on=charge
     el('scope').classList.toggle('is-off',!on)
     el('arm').setAttribute('d',on?'M111 38H147':'M111 38l31-13')
     el('phase').textContent=on?tr('導通 · 儲能','ON · Charge'):tr('截止 · 釋能','OFF · Release')
     el('current').setAttribute('d',(on?'M68 54V38H175':'M175 58V38')+el('coil').getAttribute('d')+el('load').getAttribute('d')+(on?'H68V84':'V76'))
   }
   el('head').setAttribute('transform','translate('+(215+150*t)+' 0)')
   el('dot').setAttribute('cy',216-124*d*(1-d)*(on?t/d:(1-t)/(1-d)))
   el('current').setAttribute('stroke-dashoffset',-t*264)
 }
 function update(){
   d=Number(el('d').value)/100
   el('d').style.setProperty('--level',((d-.1)/.8*100)+'%')
   el('duty').textContent=Math.round(d*100)+'%'
   el('out').textContent=Number((24*d).toFixed(2))+' V'
   el('ripple').textContent='ΔiL '+(2.4*d*(1-d)).toFixed(2)+' A'
   let p='M65 166',i='M65 216'
   for(const x of [65,215,365]){
     p+='V133H'+(x+150*d)+'V166H'+(x+150)
     i+='L'+(x+150*d)+' '+(216-124*d*(1-d))+'L'+(x+150)+' 216'
   }
   el('pwm').setAttribute('d',p);el('il').setAttribute('d',i);paint()
 }
 function loop(now){
   if(last)t=(t+Math.min(now-last,80)/2800)%1
   last=now;paint();frame=requestAnimationFrame(loop)
 }
 function sync(){
   cancelAnimationFrame(frame);last=0
   el('play').innerHTML='<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="'+(play?'M3 2h3v12H3zM10 2h3v12h-3z':'M3 1l11 7-11 7z')+'"/></svg>'
   el('play').setAttribute('aria-label',play?tr('暫停','Pause'):tr('播放','Play'))
   if(play&&visible&&!document.hidden&&(!app.dataset.currentRoute||app.dataset.currentRoute==='home'))frame=requestAnimationFrame(loop)
 }
 el('play').onclick=()=>{play=!play;sync()}
 el('d').oninput=update
 document.addEventListener('visibilitychange',sync);document.addEventListener('pelab:route',sync)
 if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()}).observe(el('scope'))
 update();sync()
})()
