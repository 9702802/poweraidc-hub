(function(root){
'use strict';
function solve({type,vin,d,fs,l,r}){
 if(!['buck','boost'].includes(type)||![vin,d,fs,l,r].every(Number.isFinite)||vin<=0||d<=0||d>=1||fs<=0||l<=0||r<=0) throw Error('Invalid operating point');
 const T=1/fs,K=2*l/(r*T),buck=type==='buck';
 const mCC=buck?d:1/(1-d);
 const rippleCC=vin*(buck?1-d:1)*d*T/l;
 const avgCC=buck?vin*mCC/r:vin*mCC/r/(1-d);
 const ccm=avgCC>=rippleCC/2;
 const m=ccm?mCC:buck?2/(1+Math.sqrt(1+4*K/(d*d))):(1+Math.sqrt(1+4*d*d/K))/2;
 const vo=vin*m,io=vo/r;
 const delta=vin*(buck?1-m:1)*d*T/l;
 const off=ccm?1-d:buck?d*(1-m)/m:d/(m-1);
 const min=ccm?avgCC-delta/2:0,peak=min+delta;
 const avg=ccm?avgCC:peak*(d+off)/2;
 function sample(phase){
   const p=((phase%1)+1)%1;
   const on=p<d,free=!on&&p<d+off;
   let il=on?min+delta*p/d:free?peak-delta*(p-d)/off:0;
   const vsw=buck?(on?vin:free?0:vo):(on?0:free?vo:vin);
   return {il:Math.max(0,il),vsw,pwm:on?1:0,state:on?'ON':free?'OFF':'IDLE'};
 }
 return {vo,io,po:vo*io,avg,peak,min,delta,off,ccm,T,sample};
}
root.PELabModel={solve}; if(typeof module!=='undefined')module.exports={solve};
})(typeof window==='undefined'?globalThis:window);
