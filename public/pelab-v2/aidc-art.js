/* PE.LAB — isometric electrical equipment on the active power path.
   Each diagram node is a clickable, text-labelled button. */
(function(){
'use strict';
const images={};
function draw(type){
 if(images[type])return images[type];
 const cv=document.createElement('canvas');cv.width=560;cv.height=480;
 const c=cv.getContext('2d');c.scale(4,4);c.translate(70,60);
 const project=([x,y,z])=>[(x-y)*.87,(x+y)*.42-z];
 const line=(pts,stroke,width=.6,fill=null,close=false)=>{
  c.beginPath();for(const [i,p] of pts.entries()){const q=project(p);i?c.lineTo(...q):c.moveTo(...q)}
  if(close)c.closePath(); if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.lineJoin='round';c.stroke()}
 };
 const poly=(ps,fill,stroke,width=.5)=>line(ps,stroke,width,fill,true);
 const chassis=['#385063','#1c364e','#0b2136','#68879d'],steel=['#8aa3ae','#3e6074','#294456','#9abac6'],ink=['#193245','#091a2a','#102333','#395368'],dark=['#263f55','#12283c','#071a2b','#4a697f'],pcb=['#165052','#073637','#0a2229','#40a8a7'],gold=['#ffdc7c','#c88a27','#88561e','#ffdf85'],teal=['#8bf7fa','#2bb8c3','#0c738e','#84f4ff'],black=['#182c35','#0b171f','#09151d','#314651'];
 const box=(x,y,z,w,h,d,p=chassis,l=.46)=>{
  const [t,f,r,s]=p,u=x+w,v=y+h,b=z+d;
  poly([[u,y,z],[u,v,z],[u,v,b],[u,y,b]],r,s,l);
  poly([[x,v,z],[u,v,z],[u,v,b],[x,v,b]],f,s,l);
  poly([[x,y,b],[u,y,b],[u,v,b],[x,v,b]],t,s,l);
 };
 const traces=(z,amount)=>{
  for(let i=0;i<amount;i++){
   let t=-17+i*3.2;
   line([[t,5,z],[t,13,z],[t+3,16,z],[t+3,23,z]],i%3?'#4b9a99':'#afba7e',.48);
   line([[4,t,z],[13,t,z],[16,t+3,z],[22,t+3,z]],i%3?'#4b9a99':'#dab575',.48);
  }
 };
 const frontFan=(x,y,z,r)=>{
  c.save();const [a,b]=project([x,y,z]);c.translate(a,b);c.transform(.87,.42,0,-1,0,0);
  for(const [ratio,cl] of [[1,'#708796'],[.86,'#091522'],[.65,'#37546a'],[.52,'#0d1924'],[.28,'#708393']]){
   c.fillStyle=cl;c.beginPath();c.arc(0,0,r*ratio,0,Math.PI*2);c.fill()
  }c.restore()
 };
 const shadow=c.createRadialGradient(0,20,2,0,20,62);shadow.addColorStop(0,'rgba(34,205,221,.15)');shadow.addColorStop(1,'rgba(34,205,221,0)');c.fillStyle=shadow;c.fillRect(-70,-60,140,120);
 c.save();c.scale(1,.92);c.translate(0,4);
 if(type==='line'){
  box(-22,-21,-37,44,42,3,ink);
  box(-21,-20,-34,42,40,68,dark);
  box(-21,-20,34,42,40,2,steel);
  box(-17,-15,36.1,34,29,.2,chassis);
  for(let i=0;i<12;i++)line([[-14+i*2.5,-13,36.5],[-14+i*2.5,10,36.5]],'#102739',1.3);
  for(let i=0;i<10;i++){line([[21,-17+i*3.7,-31],[21,-17+i*3.7,31]],'#294258',.7)}
  for(let i=0;i<8;i++){
   const z=-32+i*8;box(-18,19,z,36,2.8,7,ink);
   for(let j=0;j<7;j++)line([[-14+j*2.35,22,z+1.2],[-14+j*2.35,22,z+5.8]],'#395a6e',1);
   line([[5,22,z+4],[12,22,z+4]],i%3===2?'#ffca4d':'#63e1ea',1.2);
   line([[13,22,z+4],[15,22,z+4]],'#78eced',1.2);
  }
  for(const x of [-20,18])box(x,20,-34,2,2,68,steel);
  poly([[22,-11,12],[22,11,12],[22,11,-11],[22,-11,-11]],'#0d2234','#36556a');
  poly([[22,2,10],[22,-6,0],[22,-1,0],[22,-3,-9],[22,6,2],[22,1,2]],'#ffd467',null);
 }else if(type==='hv'){
  c.scale(1.04,1.04);c.translate(0,-3);
  for(let i=0;i<3;i++){
   let z=-20+i*13;box(-33,-22,z,66,44,11,steel);box(-32,22,z+.8,64,1,9.4,ink);
   for(let j=0;j<4;j++){let x=-30.8+j*15.55;box(x,23,z+1,14,1.4,8.6,chassis);frontFan(x+5,24.6,z+5.3,3.65);
    line([[x+10,24.7,z+7],[x+12.4,24.7,z+7]],j===0?'#f4c452':'#73efed',1.35);
    line([[x+10,24.7,z+4],[x+12,24.7,z+4]],'#071622',2.3);
   }
   for(let j=0;j<10;j++)line([[33,-16+j*3.5,z+2],[33,-16+j*3.5,z+8]],'#192e3c',1.55);
  }
  for(let x=-28;x<29;x+=4)line([[x,-14,17.2],[x,7,17.2]],'#455e73',1.7);
  box(-34,21,-21,2,3,39,steel);box(32,21,-21,2,3,39,steel);
 }else if(type==='ibc'||type==='bypass'){
  box(-32,-27,-10,64,54,4,pcb);traces(-5.6,11);
  for(let i=0;i<20;i++){box(-29+i*3,23,-5.8,1.8,4,.35,gold,.1)}
  for(let i=0;i<4;i++)for(let j=0;j<2;j++){
    let x=-27+i*14.4,y=-21+j*21;
    box(x,y,-5,11.5,15,4,black);
    box(x+.4,y+2,-1,10.6,11,7.5,j===0?chassis:steel);
    for(let k=0;k<4;k++)box(x+.5,y+3+2.5*k,6.4,10.2,1,1,j===0?gold:chassis,.15);
  }
  for(let i=0;i<10;i++)box(-27+i*5.7,16,-6,4,4,4,ink);
  for(let i=0;i<7;i++)box(28,-23+i*6.9,-6,2.7,4.5,5,gold);
 }else{
  box(-31,-31,-12,62,62,4,pcb);traces(-7.9,12);
  for(let i=0;i<18;i++){let x=-27.8+3.15*i;box(x,26,-7.8,1.8,2.6,.75,gold,.2);box(26,x,-7.8,2.6,1.8,.75,gold,.2)}
  box(-22,-22,-7,44,44,3,ink);
  box(-20,-20,-4,40,40,2.5,steel);
  box(-18,-18,-1.5,36,36,3,black);
  for(let i=0;i<4;i++){box(-16,-15+i*7.8,1.5,6,6.6,1,ink);box(10,-15+i*7.8,1.5,6,6.6,1,ink)}
  box(-9,-14,1.5,18,28,1.4,gold);
  for(let j=0;j<2;j++)for(let i=0;i<2;i++)box(-8.2+i*8.6,-13+j*13.5,2.9,7.8,12.3,.5,['#ebaf41','#f4c363','#ffd074','#ffe39a'],.45);
  for(let j=0;j<10;j++)line([[-7,-11+j*2.4,3.6],[7,-11+j*2.4,3.6]],'#f9d480',.45);
  for(let j=0;j<8;j++){box(-25,-22+j*6,-7.8,2.5,3,2,chassis);box(-22+j*6,-25,-7.8,3,2.5,2,chassis)}
 }
 c.restore();
 images[type]=cv.toDataURL('image/png');
 return images[type];
}
window.PEAIDCArt=draw;
})();
