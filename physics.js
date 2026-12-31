import {level,wrap,L,pads,jumps,curvature} from './track.js';
import {vehicles} from './series.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),sign=x=>Math.sign(x)||1;
const norm=d=>wrap(d+L/2)-L/2;
const create=(i,model,s,x)=>({i,model,s,x,mass:vehicles[model].mass,v:0,dx:0,kick:0,spin:0,stun:0,air:0,up:0,cool:0,turn:0,bonus:0,finish:0,lastJump:-1,lastPad:-1,roll:0});
export class Race{
 constructor({trial=false,model=0,mods=[0,0,0],difficulty=1,onEvent=()=>{},record=[]}={}){
  this.trial=trial;this.laps=trial?1:2;this.end=L*this.laps;this.time=0;this.model=model;this.difficulty=difficulty;this.mods=mods;this.onEvent=onEvent;
  this.cars=[create(0,model,0,trial?0:1.75)];
  this.me=this.cars[0];this.energy=1;this.hull=100;this.rank=trial?1:6;this.draft=0;this.streak=0;this.crashes=0;this.peak=0;this.stats=[];this.events=[];this.ghost=record;this.samples=[];this.lap=1;
  if(!trial)for(let i=1;i<6;i++)this.cars.push(create(i,i%3,6.6*i,i%2?-2.7:2.7))
 }
 impact(o,speed,side,wall=false){
  if(o.cool>0||speed<1.6)return;
  o.cool=.36;
  let hard=speed>12;
  o.kick=clamp(speed*.022,.04,.48)*side;
  if(o.i===0){
   this.streak=0;this.hull=Math.max(0,this.hull-Math.min(38,(wall?.91:.73)*speed/o.mass));
   this.onEvent('hit',speed,side);
   if(this.hull<=0||speed>23){
    o.stun=1.1;o.spin=side;o.v*=.44;o.bonus=0;this.energy*=.64;this.hull=75;this.crashes++;this.onEvent('wreck',speed,side);
   }
  }else if(hard){o.v*=.84;o.stun=.52;o.spin=side}
 }
 // Resolve the least penetration axis, then transfer the closing velocity along that axis.
 contact(a,b){
  if(a.finish||b.finish||Math.abs(a.air-b.air)>1.43)return;
  let ds=norm(b.s-a.s),dx=b.x-a.x,span=5.1-Math.abs(ds),overlap=3.12-Math.abs(dx);
  if(span<=0||overlap<=0)return;
  const lateral=overlap<span,d=lateral?dx:ds,normal=sign(d),pos=lateral?'x':'s',vel=lateral?'dx':'v';
  const sep=(lateral?overlap:span)+.002,invA=1/a.mass,invB=1/b.mass,den=invA+invB;
  a[pos]-=normal*sep*invA/den;b[pos]+=normal*sep*invB/den;
  const closing=(a[vel]-b[vel])*normal;
  if(closing<=.05)return;
  const j=(1+(lateral?.72:.39))*closing/den;
  a[vel]-=normal*j*invA;b[vel]+=normal*j*invB;
  const side=sign(dx||normal);
  if(lateral){let friction=clamp((a.v-b.v)*.08,-1.7,1.7);a.v-=friction;b.v+=friction}
  else {let shove=Math.min(8,closing*.26);a.dx-=side*shove*invA;b.dx+=side*shove*invB}
  this.impact(a,closing*invA,side);(this.owners?.get(b)||this).impact(b,closing*invB,-side)
 }
 wall(o){
  if(Math.abs(o.x)<6.08)return;
  const dir=sign(o.x),v=Math.max(0,o.dx*dir);
  o.x=dir*6.065;
  if(v>.01){
   const force=v+o.v*.066;
   o.v*=1-clamp(v*.016,0,.32);o.dx=-dir*(v*.57+.45);
   if(!o.cool){o.bonus=0;this.impact(o,force,dir,true)}
  }
 }
 pilot(o,dt,input){
  const cfg=vehicles[o.model],grip=level.grip*(cfg.grip+this.mods[1]*.065);
  const slip=(this.field||this.cars).some(b=>b!==o&&!b.finish&&norm(b.s-o.s)>5&&norm(b.s-o.s)<26&&Math.abs(o.x-b.x)<2.06&&o.v>19);
  this.draft=clamp(this.draft+dt*(slip?1.52:-2.23),0,1);
  this.streak+=dt;
  if(this.streak>3.5)this.hull=Math.min(100,this.hull+dt*4);
  const boost=input.boost&&this.energy>.001&&o.v>6&&!input.brake;
  this.using=(boost||o.bonus>0)&&!input.brake&&!o.stun;
  this.energy=clamp(this.energy+dt*((boost?-.355+this.mods[2]*.031:input.boost?0:.044)+this.draft*.143),0,1);
  let speed=(cfg.speed+this.mods[0]*2.15)*(1-(100-this.hull)*.0012),acc=input.brake?-43:this.using?31:input.gas?cfg.accel*(1-(o.v/speed)**2)+this.draft*4:-4-.066*o.v;
  if(!this.using&&o.v>speed)acc-=12;
  o.v=clamp(o.v+acc*dt,0,speed+26);
  o.turn+=((input.turn||0)-o.turn)*Math.min(1,dt*9.5*grip);
  let bend=curvature(o.s+6),target=o.turn*(9.4+o.v*.069)*Math.sqrt(grip)-bend*o.v**2*.071/grip;
  o.dx+=(target-o.dx)*dt*(o.air>0?1.33:5.7*grip)*Math.min(1,o.v/4);
  if(o.v<4)o.dx*=1-dt*(4-o.v)*3;
  this.peak=Math.max(this.peak,o.v)
 }
 ai(o,dt){
  let i=o.i,curve=curvature(o.s+25),pace=[-9,0,8][this.difficulty]+level.id*1.23;
  let goal=51+i*3+pace+Math.sin(this.time*.81+i)*2.1-Math.min(16,Math.abs(curve)*544);
  let target=clamp(Math.sin(o.s*.018+i*2.7)*1.6+((i%3)-1)*2.68+curve*113,-4.7,4.7);
  for(let b of this.cars){
   if(b===o||b.finish)continue;
   let d=norm(b.s-o.s);
   if(d>0&&d<19&&Math.abs(b.x-target)<3.05&&b.v<o.v+2){target=b.x>0?b.x-3.6:b.x+3.6;break}
  }
  if(o.bonus>0)goal+=16;
  o.v=clamp(o.v+dt*clamp((goal-o.v)*1.31,-24,14+1.6*i),0,96);
  o.dx+=dt*(clamp((target-o.x)*2.8,-9.6,9.6)-o.dx)*3.95;
  o.turn=o.dx/13
 }
 step(dt,input){
  if(this.me.finish)return;this.time+=dt;
  for(let o of this.cars){
   if(o.finish){o.s=Math.min(this.end+140,o.s+dt*o.v);continue}
   o.cool=Math.max(0,o.cool-dt);o.bonus=Math.max(0,o.bonus-dt);o.kick*=Math.exp(-dt*5);
   if(o.stun>0){o.stun=Math.max(0,o.stun-dt);o.dx*=1-4*dt;o.turn=0;if(!o.i)this.using=false}
   else if(o.i)this.ai(o,dt);else this.pilot(o,dt,input);
   let last=o.s;
   o.s+=o.v*dt;o.x+=o.dx*dt;
   o.roll=o.stun?o.spin*Math.PI*2*(o.stun/(o.i?.52:1.1)):0;
   if(o.air>0||o.up>0){o.up-=19.7*dt;o.air+=o.up*dt;if(o.air<=0){o.air=o.up=0;o.v*=.982;if(!o.i)this.onEvent('land')}}
   for(let j=0;j<jumps.length;j++){
    let d=jumps[j];if(wrap(last)<d&&wrap(o.s)>=d&&Math.abs(o.x)<3.05&&o.v>30){
     o.up=9.9;if(!o.i){this.energy=Math.min(1,this.energy+.13);this.onEvent('air')}
    }
   }
   for(let [i,[s,x]] of pads.entries()){
    if(o.lastPad===i||o.air>0||Math.abs(wrap(o.s)-s)>4.65||Math.abs(o.x-x)>2.04)continue;
    o.lastPad=i;o.bonus=o.i?.65:1.1;
    if(!o.i){this.energy=Math.min(1,this.energy+.29);this.onEvent('boost')}
   }
  }
  for(let a of this.cars)for(let b of this.cars)if(a.i<b.i)this.contact(a,b);
  for(let o of this.cars){
   this.wall(o);o.v=Math.max(0,o.v);
   if(!o.finish&&o.s>=this.end)o.finish=this.time;
  }
  let m=this.me;this.rank=1+this.cars.filter(o=>o!==m&&(o.finish||o.s>m.s)).length;
  if(m.s>=this.lap*L&&this.lap<=this.laps){this.stats.push(this.time-(this.stats[0]||0));if(!m.finish){this.lap++;this.onEvent('lap')}}
  if(this.trial&&this.samples.length<3600&&this.time>=this.samples.length*.05)this.samples.push([+m.s.toFixed(2),+m.x.toFixed(2),+m.air.toFixed(2)])
 }
 playback(){
  const u=this.time*20,i=Math.floor(u),a=this.ghost[i],b=this.ghost[i+1];
  if(!b)return null;
  let [s,x,air]=a.map((v,k)=>v+(b[k]-v)*(u-i));return {s,x,air,i:0,ghost:true,v:(b[0]-a[0])*20,turn:0,roll:0,kick:0,up:0}
 }
}
