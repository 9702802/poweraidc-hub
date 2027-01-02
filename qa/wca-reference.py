"""Independent equations for the supplied PE.LAB 3 kW example. Python 3.10+, no external dependency.
Run in the repository root. This compares models, not a physical prototype."""
import itertools, cmath, math, json, subprocess
from math import pi,sqrt,sin,isclose

raw = subprocess.check_output(["node","--input-type=module","-e", """
for(const f of ['model','spec','scan'])await import('./src/wca/'+f+'.js');
const A=PEWCA;
const s=A.defaults(),r=A.scan(s),g=r.groups;
console.log(JSON.stringify({s,total:r.total,lo:g.main.stats.low.min,hi:g.main.stats.high.max,
  hold:g.main.stats.hold.min,linked:g.tank.stats.linkedHold.min,cutoff:g.tank.stats.vFloor.max,
  pk:g.main.stats.pk.max,normal:g.tank.fail,outage:g.outage.fail,
  ir:g.tank.stats.ir.max,cr:g.tank.stats.crPk.max,
  f0:g.tank.stats.f.min,f1:g.tank.stats.f.max}));
"""],text=True)
d=json.loads(raw)
s=d["s"]
v=s["ranges"]
cfg=s["fixed"]
def xs(k):
    return sorted(set(v[k]))
def compare(k,x,eps=3e-8):
    print(f"{k:12s} oracle={x:.10g}  engine={d[k]:.10g}")
    assert isclose(x,d[k],abs_tol=eps,rel_tol=eps), (k,x,d[k])

def op(f,lr,lm,cr,power,vo):
    w=2j*pi*f*1e3
    n=cfg["n"]
    req=(n*vo*sqrt(8)/pi)**2/power
    zp=1/(1/req+1/(w*lm*1e-6))
    z=zp+w*lr*1e-6+1/(w*cr*1e-9)
    return abs(zp/z),cmath.phase(z),abs(z)

def root(a,b,fn):
    sign=fn(a)>0
    for i in range(62):
        m=(a+b)/2
        if (fn(m)>0)==sign:
            a=m
        else:
            b=m
    return (a+b)/2

lo,hi,hold,last,f0,f1=1e6,0,1e6,1e6,1e6,0
pk=ir=crmax=floor=0
normal=outage=0
for po in xs("power"):
    bus_load=po*100/cfg["etaL"]
    mains=bus_load*100/cfg["eta"]
    # Integrate net instantaneous power for a quarter of a rectified period.
    n=32768
    loss=sum(1-2*sin((j+.5)*pi/(4*n))**2 for j in range(n))/n*bus_load/(8*min(xs("line")))
    cap=min(xs("cb"))*1e-6
    trough=sqrt(2*(cap*min(xs("bus"))**2/2-loss)/cap)
    crest=sqrt(2*(cap*max(xs("bus"))**2/2+loss)/cap)
    lo=min(lo,trough)
    hi=max(hi,crest)
    hold=min(hold,1e3*cap*(trough**2-cfg["cut"]**2)/(2*bus_load))
    for lr,lm,cr,vo in itertools.product(*map(xs,["lr","lm","cr","vo"])):
        fn=lambda f:op(f,lr,lm,cr,po,vo)
        fl,fh=cfg["fmin"],cfg["fmax"]
        start=fl if fn(fl)[1]>0 else root(fl,fh,lambda f:fn(f)[1])
        vf=vo*cfg["n"]/fn(start)[0]
        floor=max(vf,floor)
        last=min(last,.5*cap*(trough**2-max(vf,cfg["cut"])**2)*1e3/bus_load)
        for vin in [trough,min(xs("bus")),crest,cfg["cut"]]:
            target=cfg["n"]*vo/vin
            if target>fn(start)[0] or target<fn(fh)[0]:
                if vin==cfg["cut"]: outage+=1
                else: normal+=1
                continue
            if vin==cfg["cut"]: continue
            fs=root(start,fh,lambda f:fn(f)[0]-target)
            i=sqrt(8)*vin/pi/fn(fs)[2]
            ir=max(i,ir)
            crmax=max(crmax,i*sqrt(2)/(2*pi*fs*1e3*cr*1e-9))
            f0=min(f0,fs)
            f1=max(f1,fs)
    # Peak search based on ramp slopes, including a possible zero-current interval.
    # Smaller L and slower fs maximize peak at a given phase.
    for vac,line,vbus,cb in itertools.product(*map(xs,["ac","line","bus","cb"])):
        for deg in range(1,180):
            angle=deg*pi/180
            vb=sqrt(vbus**2-bus_load*sin(2*angle)/(2*pi*line*cb*1e-6))
            vac_t=vac*sqrt(2)*sin(angle)
            mean=mains*vac_t/vac**2
            tau=min(xs("l"))*1e-6*(1/vac_t+1/(vb-vac_t))*min(xs("fs"))*1e3
            peak=mean+.5/tau if mean>=.5/tau else sqrt(2*mean/tau)
            pk=max(pk,peak)
for k,x in zip("lo hi hold linked cutoff pk normal outage ir cr f0 f1".split(),
               [lo,hi,hold,last,floor,pk,normal,outage,ir,crmax,f0,f1]):
    compare(k,x)
print("Independent 3 kW model comparison passed.")
