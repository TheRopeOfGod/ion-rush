import * as T from './three.module.min.js';
import {route,build,frame,L,wrap,pads,curvature,setup,tunnel,level} from './track.js';
import {tracks,vehicles,names,points,fleetColors,levels} from './series.js';
import {Race} from './physics.js';
import {racer} from './vehicle.js';
import {lightweight} from './lite.js';
const $=id=>document.getElementById(id),keys=new Set(),clamp=T.MathUtils.clamp;
let mode='menu',cam=0,muted=false,audio,volume,osc,filter,wind,using=false,clock=0,count=3,rank=6,hit=0,steer=0,flash=0,delay,feedback;
let engine,scene,camera,mirror,target,course,car,bots=[],quality=1,slow=0,lite,race,ghost,ghostView,loaded='',round=0,reverse=false,kind='quick',trial=false,shake=0,spinSide=1;
let save={bank:0,wins:0,car:0,mods:[0,0,0],best:{},ghost:{},cup:null,difficulty:1,events:0};
const mobile=matchMedia('(pointer:coarse)').matches;
try{Object.assign(save,JSON.parse(localStorage.getItem('ion-series-2')||'{}'));let old=+localStorage.getItem('ion-koenji-two');if(old&&!save.best['0-f-r'])save.best['0-f-r']=old}catch{}
function persist(){try{localStorage.setItem('ion-series-2',JSON.stringify(save))}catch{try{localStorage.setItem('ion-series-2',JSON.stringify({...save,ghost:{}}))}catch{}}}
const recordKey=()=>round+'-'+(reverse?'b':'f')+'-'+(trial?'t':'r');
const format=t=>!t?'--:--.---':[Math.floor(t/60),Math.floor(t)%60].map(n=>String(n).padStart(2,'0')).join(':')+'.'+String(Math.floor(1000*t)%1000).padStart(3,'0');
function map(id){
 let c=$(id);if(!c)return;
 let x=c.getContext('2d'),w=c.width,h=c.height;
 x.clearRect(0,0,w,h);x.save();x.translate(w/2,h/2);x.rotate(-Math.PI/2);
 let X=level.path.map(v=>v[0]),Z=level.path.map(v=>v[1]),a=Math.min(...X),b=Math.max(...X),d=Math.min(...Z),e=Math.max(...Z),k=Math.min(h/(b-a+85),w/(e-d+100));
 let coord=s=>{let p=route.getPointAt(wrap(s)/L);return [(p.x-(a+b)/2)*k,(p.z-(d+e)/2)*k]};
 x.lineJoin='round';x.beginPath();for(let i=0;i<200;i++)x.lineTo(...coord(L*i/200));x.closePath();x.strokeStyle='#101e2d99';x.lineWidth=w*.047;x.stroke();x.strokeStyle='#ffffffed';x.lineWidth=w*.023;x.stroke();
 function dot(s,r,color){x.fillStyle=color;x.beginPath();x.arc(...coord(s),r,0,Math.PI*2);x.fill();x.strokeStyle='#112136';x.lineWidth=2;x.stroke()}
 if(id==='map'){bots.forEach(o=>dot(Math.min(o.s,race.end),7,'white'));if(ghost)dot(ghost.s,8,'#00e7ff');dot(car.s,11,'#d4fc36')}else dot(0,7,'#d4fc36');x.restore()
}
function sound(){
 if(audio){audio.resume();return}
 try{
 audio=new AudioContext();volume=audio.createGain();volume.gain.value=0;volume.connect(audio.destination);
 filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=280;filter.connect(volume);delay=audio.createDelay();delay.delayTime.value=.138;feedback=audio.createGain();feedback.gain.value=0;filter.connect(delay).connect(feedback);feedback.connect(delay);feedback.connect(volume);
 osc=[1,1.008,1.5,2.01,3].map((r,i)=>{let o=audio.createOscillator();o.type=i%2?'triangle':'sawtooth';let g=audio.createGain();g.gain.value=.18/(i+1);o.connect(g).connect(filter);o.start();return [o,r]});
 let b=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 let source=audio.createBufferSource();source.buffer=b;source.loop=true;wind=audio.createGain();wind.gain.value=0;source.connect(wind).connect(filter);source.start()
 }catch{audio=null}
}
function tone(f,d=.12){if(!audio||muted)return;let t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();o.connect(g).connect(audio.destination);o.frequency.value=f;g.gain.setValueAtTime(.08,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.start();o.stop(t+d)}
function mix(){
 if(!audio)return;
 const t=audio.currentTime,v=car?.v||0;feedback.gain.setTargetAtTime(mist*.42,t,.08);
 volume.gain.setTargetAtTime(!muted&&['race','count'].includes(mode)?.34:0,t,.045);
 for(let [o,r] of osc)o.frequency.setTargetAtTime((47+v*1.17+(using?34:0))*r,t,.063);
 filter.frequency.setTargetAtTime(190+v*6+(using?590:0),t,.064);wind.gain.setTargetAtTime(.002+v*.0018+(hit>.22?.38:0),t,.035)
}
function button(id,fn){$(id).onclick=()=>{$(id).blur();fn()}}
button('audio',()=>{muted=!muted;$('audio').querySelector('use').setAttribute('href',muted?'#mute':'#sound');$('audio').ariaLabel=muted?'Enable sound':'Mute';if(!muted){sound();tone(520)}mix()});
if(!document.fullscreenEnabled)$('expand').hidden=true;
button('expand',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('expand').hidden=true}});
button('view',()=>cam=(cam+1)%3);button('hold',pause);
function panel(title,content,items,cancel,wide=false){
 $("panel").classList.toggle("wide",wide);$("panel").scrollTop=0;
 $('body').innerHTML='<h2>'+title+'</h2>'+content;
 if(cancel){let b=document.createElement('button');b.className='close';b.ariaLabel='Close';b.innerHTML='<svg><use href="#close"/></svg>';b.onclick=cancel;$('body').append(b)}
 items.forEach(([label,action],i)=>{let b=document.createElement('button');b.className=i?'ghost':'primary';b.textContent=label;b.onclick=action;$('body').append(b)});
 $('panel').oncancel=e=>{e.preventDefault();if(cancel)cancel()};if(!$('panel').open)$('panel').showModal()
}
function help(back){
 const list=mobile?[['Accelerate','Hold GO'],['Steer','‹  /  ›'],['Slow down','BRAKE'],['Use energy','BOOST'],['Change view','Camera icon']]:[['Accelerate','W  /  ↑'],['Steer','A D  /  ← →'],['Brake','S  /  ↓'],['Boost','Shift  /  Space'],['Camera','C'],['Pause','Esc  /  P'],['Restart','R']];
 panel('Controls',list.map(([a,b])=>row(a,b)).join('')+'<p>Cross cyan strips for boost. Hit gold ramps above 108 km/h to jump. Draft behind rivals to recharge. Slow down before tight corners and countersteer through bends.</p><p>Heavy impacts cause a spin. Avoid contact for four seconds to start repairing your hull.</p>',[['Got it',back]],back)
}
function home(){
 $('carname').textContent=vehicles[save.car].name.toUpperCase();$('bank').textContent=save.bank.toLocaleString('en-US')+' CR';$('wins').textContent=save.wins;
 $('cupText').textContent=save.cup?'Resume cup · '+(save.cup.next+1)+'/6':'Championship'
}
home();
function row(a,b,cls=''){return '<div class="row '+cls+'"><b>'+a+'</b><span>'+b+'</span></div>'}
function showHud(active){$('hud').hidden=$('fx').hidden=$('hold').hidden=$('view').hidden=!active;$('menu').hidden=active}
function clear(){keys.clear();document.querySelectorAll('.down').forEach(n=>n.classList.remove('down'))}
function menu(){$('panel').close();$('wait').hidden=true;mode='menu';showHud(false);clear();$('signal').hidden=true;mix();home()}
let before;
function pause(){
 if(mode==='paused'){resume();return}
 if(!['race','count'].includes(mode))return;
 before=mode;mode='paused';clear();mix();pauseMenu()
}
function pauseMenu(){panel('Paused','<div class="kicker">'+level.name+' &nbsp; / &nbsp; '+(trial?'Time trial':levels[save.difficulty])+'</div>',[['Resume',resume],['Restart race',start],['Controls',()=>help(pauseMenu)],['Main menu',menu]],resume)}
function resume(){mode=before;$('panel').close();prev=performance.now();mix()}
function garage(back){
 let stats=vehicles.map((v,i)=>'<button class="car '+(i===save.car?'active':'')+'" id="v'+i+'"><img src="car'+i+'.webp" alt=""><div class="caption"><b>'+v.name+'</b><small>'+v.type+'</small></div><div class="stats">'+['Speed','Launch','Handling','Armor'].map((a,j)=>'<div class="stat"><span>'+a+'</span><div class="meter"><i style="width:'+Math.min(100,[v.speed*1.04+save.mods[0]*2,v.accel*3.9,v.grip*71+save.mods[1]*4,v.mass*72][j])+'%"></i></div></div>').join('')+'</div></button>').join('');
 let tuning=['Motor','Stabilizers','Boost cell'].map((name,i)=>{
  let n=save.mods[i],cost=(n+1)*300;
  return '<div class="tune"><b>'+name+'</b><span>'+['+'+(2.15*n*3.6).toFixed(0)+' km/h','+'+Math.round(n*6.5)+'% grip','+'+Math.round((.355/(.355-n*.031)-1)*100)+'% duration'][i]+' &nbsp; · &nbsp; '+n+'/3</span><button id="mod'+i+'" '+(n>=3||cost>save.bank?'disabled':'')+'>'+(n>=3?'Max level':'Upgrade · '+cost+' CR')+'</button></div>'
 }).join('')
 panel('Garage','<div class="kicker">'+save.bank+' CR &nbsp; / &nbsp; '+vehicles[save.car].name+' equipped</div><div class="grid">'+stats+'</div><p>Upgrades apply to your entire garage. Earn credits by finishing races.</p>'+tuning+'<div class="bottom"><button class="primary" id="done">Done</button></div>',[],back,true);
 vehicles.forEach((v,i)=>{button('v'+i,()=>{save.car=i;persist();home();garage(back)});button('mod'+i,()=>{let n=save.mods[i],cost=(n+1)*300;if(n<3&&cost<=save.bank){save.bank-=cost;save.mods[i]++;persist();home();garage(back);tone(730)}})});
 button('done',back)
}
function difficulty(){
 return '<button id="diff">'+levels[save.difficulty]+' AI</button>'
}
function changeDifficulty(fn){button('diff',()=>{save.difficulty=(save.difficulty+1)%3;persist();fn()})}
function choose(){
 setup(round,reverse);
 let cards=tracks.map((v,i)=>'<button id="track'+i+'" class="'+(round===i?'active':'')+'"><img src="round'+i+'.webp" alt=""><div class="caption"><b>'+v.name+'</b><small>'+(v.len/1000).toFixed(2)+' km &nbsp; / &nbsp; '+v.weather+'</small></div>'+(round===i?'<span class="picked">SELECTED</span>':'')+'</button>').join('');
 let info=trial?'One lap. Beat your personal ghost.':'Two laps. Six racers.';
 panel(trial?'Time trial':'Quick race','<div class="kicker">'+info+'</div><div class="grid">'+cards+'</div><div class="bottom"><div class="tools"><button id="rev">'+(reverse?'Reverse':'Forward')+'</button>'+(trial?'':difficulty())+'<button id="pick">'+vehicles[save.car].name+'</button></div><button id="race" class="primary">Start race</button></div><p>'+level.name+' • '+level.tubes.length+' tunnels • Best '+format(save.best[recordKey()])+'</p>',[],menu,true);
 tracks.forEach((v,i)=>button('track'+i,()=>{round=i;choose()}));button('rev',()=>{reverse=!reverse;choose()});if(!trial)changeDifficulty(choose);
 button('pick',()=>garage(choose));button('race',start)
}
function standings(scores){
 return names.map((name,i)=>({name,i,total:scores[i]})).sort((a,b)=>b.total-a.total||a.i-b.i)
}
function board(scores){
 return standings(scores).map(({name,total,i},j)=>row((j+1)+' &nbsp; '+name,total+' PTS',!i?'me':'')).join('')
}
function cup(){
 kind='cup';trial=false;reverse=false;round=save.cup?.next||0;setup(round);
 if(save.cup)save.difficulty=save.cup.diff;
 const title=save.cup?'Round '+(round+1)+' / 6':'Championship';
 panel(title,'<div class="split"><div><img src="round'+round+'.webp"><div class="raceinfo"><canvas id="tiny" width="220" height="136"></canvas><div><b>'+level.name+'</b><small>'+level.weather+' • 2 × '+(L/1000).toFixed(2)+' km</small></div></div><p>Earn 15, 11, 8, 5, 3 or 1 point per round. Highest total after six races wins. Progress saves after each finish.</p></div><div><div class="kicker">'+(save.cup?levels[save.difficulty]+' standings':'World series calendar')+'</div>'+(save.cup?board(save.cup.points):tracks.map((t,i)=>row('0'+(i+1)+' &nbsp; '+t.name,t.weather,i===0?'me':'')).join(''))+'</div></div><div class="bottom"><div class="tools">'+(!save.cup?difficulty():'<button id="abandon">Reset cup</button>')+'<button id="pick">'+vehicles[save.car].name+' · Garage</button></div><button id="race" class="primary">Start race</button></div>',[],menu,true)
 map('tiny');button('pick',()=>garage(cup));button('race',start);
 if(!save.cup)changeDifficulty(cup);else button('abandon',()=>panel('Reset cup?','<p>Your current championship standings will be lost. You keep your credits, cars, upgrades and records.</p>',[['Keep progress',cup],['Reset cup',()=>{save.cup=null;persist();home();cup()}]],cup))
}
button('controls',()=>help(menu));button('garage',()=>garage(menu));button('cup',cup);
for(let id of ['quick','trial'])button(id,()=>{kind=id;trial=id==='trial';choose()});
function finish(){
 mode='finish';mix();clear();tone(940,.5);announce('');
 let key=recordKey(),best=save.best[key],record=!best||clock<best;
 if(record){save.best[key]=clock;if(trial&&race.samples.length<3600)save.ghost[key]=race.samples;else if(trial)delete save.ghost[key]}
 const order=race.cars.slice().sort((a,b)=>(a.finish||1e6)-(b.finish||1e6)||b.s-a.s);
 const finale=kind==='cup'&&round===5;
 let gain=(trial?100:[540,410,320,250,195,150][rank-1])+(record?90:0)+(race.crashes?0:60),cupScore,winner=false;
 if(kind==='cup'){
  cupScore=save.cup.points;
  order.forEach((o,j)=>cupScore[o.i]+=points[j]);
  if(finale){winner=standings(cupScore)[0].total===cupScore[0];if(winner){save.wins++;gain+=1200}save.cup=null}
  else save.cup.next++;
 }
 save.bank+=gain;save.events++;persist();home();
 const title=finale?(winner?'Series champion':'Series complete'):trial?(record?'New record':'Trial complete'):['Victory','2nd place','3rd place','4th place','5th place','6th place'][rank-1];
 let details=row('Finish',format(clock))+race.stats.map((lap,i)=>row('Lap '+(i+1),format(lap))).join('')+row('Top speed',Math.round(race.peak*3.6)+' km/h')+row('Crashes',race.crashes);
 let right=cupScore?board(cupScore):trial?row('Previous best',format(best))+row('Personal best',format(save.best[key]))+'<p>Ghost playback is saved locally for best laps under three minutes.</p>':order.map((o,i)=>row((i+1)+' &nbsp; '+names[o.i],o.finish?format(o.finish):Math.max(1,Math.round(race.end-o.s))+' m left',o.i?'':'me')).join('');
 panel(title,'<div class="kicker">'+level.name+' · '+(trial?'Solo':'P'+rank+' / 6')+' · +'+gain+' CR'+(record?' · New best':'')+'</div><div class="split" style="margin-top:22px"><div>'+details+'</div><div>'+right+'</div></div><div class="bottom"><div class="tools"><button id="quit">Main menu</button><button id="nextgarage">Garage</button></div><button id="again" class="primary">'+(cupScore?(finale?'New season':'Next round'):'Race again')+'</button></div>',[],menu,true);
 button('quit',menu);button('again',cupScore?cup:start);button('nextgarage',()=>garage(cupScore?cup:choose))
}
function announce(s){$('signal').hidden=!s;$('signal').textContent=s}
let sun,hemi,rim,trail=[],status='',spark=[],flashColor='',mist=0;
const canvas=$('fx'),ctx=canvas.getContext('2d');
function dispose(){
 if(!scene)return;
 const list=new Set();
 scene.traverse(o=>{if(o.geometry)list.add(o.geometry);if(o.isInstancedMesh)list.add(o);if(o.material){list.add(o.material);if(o.material.map)list.add(o.material.map);if(o.material.uniforms?.grit)list.add(o.material.uniforms.grit.value)}});
 list.add(scene.environment);list.forEach(o=>o?.dispose());scene.clear()
}
async function init(){
 let id=[level.id,reverse,trial,save.car,!!race.ghost.length].join();
 if(id===loaded)return;
 const loader=new T.TextureLoader();
 const [sky,leaves]=await Promise.all([level.sky+'.webp','grove.webp'].map(url=>loader.loadAsync(url)));
 const props={antialias:true,powerPreference:'high-performance'};
 if(!engine&&!$('world').getContext('webgl2',props)){
  lite=await lightweight($('world'),sky.image,leaves.image);loaded=id;resize();return
 }
 dispose();
 if(!engine){
  engine=new T.WebGLRenderer({canvas:$('world'),...props});
  camera=new T.PerspectiveCamera(58,1,.12,340);mirror=camera.clone();target=new T.WebGLRenderTarget(1,1)
 }
 scene=new T.Scene();scene.fog=new T.FogExp2(level.fog,.007);
 sky.mapping=T.EquirectangularReflectionMapping;sky.colorSpace=leaves.colorSpace=T.SRGBColorSpace;scene.environment=scene.background=sky;
 scene.environmentIntensity=1.1;scene.backgroundIntensity=1.04;
 hemi=new T.HemisphereLight(0xe4f6ff,0xaab698,1.48);scene.add(hemi);sun=new T.DirectionalLight(level.sun,2.33);sun.position.set(-20,25,-9);scene.add(sun);
 rim=new T.PointLight(level.accent,0,13);scene.add(rim);
 course=build(scene,target,leaves);resize();
 let fleet=trial?[0]:[0,1,2,3,4,5];trail=fleet.map(i=>{let v=racer(i?fleetColors[i]:vehicles[save.car].color,!i,i?i%3:save.car);scene.add(v.root);return v});
 ghostView=null;
 if(trial&&race.ghost.length){
  ghostView=racer(0x56e5ff,false,save.car);let mat=new T.MeshBasicMaterial({transparent:true,opacity:.115,depthWrite:false,color:0x26ecff});
  ghostView.root.traverse(o=>{if(o.material)o.material=mat;if(o.isSprite||o.parent===ghostView.root&&o!==ghostView.body)o.visible=false});scene.add(ghostView.root)
 }
 loaded=id
}
function resize(){
 let w=innerWidth,h=innerHeight;canvas.width=w;canvas.height=h;
 if(!camera)return;
 camera.aspect=w/h;let r=quality*Math.min(1.5,devicePixelRatio,Math.sqrt((mobile?1250000:2350000)/(w*h)));
 engine.setSize(Math.floor(w*r),Math.floor(h*r),false);target.setSize(Math.ceil(w*r*.47),Math.ceil(h*r*.47))
}
window.addEventListener('resize',resize);
function crashSound(strength){
 if(!audio||muted)return;
 let t=audio.currentTime,src=audio.createBufferSource(),g=audio.createGain(),low=audio.createBiquadFilter(),buf=audio.createBuffer(1,Math.floor(audio.sampleRate*.52),audio.sampleRate),d=buf.getChannelData(0);
 for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(.5+.5*Math.cos(i*.006));
 src.buffer=buf;low.frequency.setValueAtTime(4200,t);low.frequency.exponentialRampToValueAtTime(170,t+.37);
 g.gain.setValueAtTime(Math.min(.67,.025*strength),t);g.gain.exponentialRampToValueAtTime(.0001,t+.48);
 src.connect(low).connect(g).connect(audio.destination);src.start();tone(69,.28)
}
function event(type,amount,side){
 if(type==='hit'){
  hit=.47;shake=clamp(amount*.039,.08,1);spinSide=side;crashSound(amount);
  for(let i=0;i<Math.min(54,5+amount*2.7);i++)spark.push({x:.5+side*.13,y:.63,dx:side*(Math.random()*.68-.2),dy:Math.random()*.88-.7,life:.17+Math.random()*.4})
 }else if(type==='land'){hit=.17;shake=.28;tone(91,.16)}
 else if(type==='boost')tone(711,.19);else if(type==='air')tone(515,.15);else if(type==='lap')tone(910,.32)
 status={hit:'CONTACT',wreck:'CRASH · RECOVERING',boost:'BOOST',land:'',air:'AIRBORNE',lap:'FINAL LAP'}[type];flash=type==='wreck'?1.1:type==='lap'?1.5:.6
}
async function start(){
 if(mode==='loading')return;setup(round,reverse);
 if(kind==='cup'&&!save.cup){save.cup={next:0,points:[0,0,0,0,0,0],diff:save.difficulty};persist()}
 race=new Race({trial,model:save.car,mods:save.mods,difficulty:save.difficulty,onEvent:event,record:trial?save.ghost[recordKey()]||[]:[]});
 car=race.me;bots=race.cars.slice(1);ghost=null;mode='loading';$('panel').close();clear();sound();
 $('wait').hidden=false;$('wait').textContent='Loading · '+level.name;
 try{
  await init();clock=hit=steer=flash=shake=mist=0;count=3;rank=race.rank;using=false;cam=0;status='';spark=[];
  $('score').firstElementChild.hidden=trial;$('laps').textContent=' / '+race.laps;
  showHud(true);announce('3');draw(0);hud();$('wait').hidden=true;prev=performance.now();mode='count';tone(440);mix()
 }catch(e){console.error(e);$('wait').hidden=true;panel('Unable to start','<p>Reload the race to retry loading this course.</p>',[['Reload',()=>location.reload()],['Main menu',menu]],menu)}
}
function draw(dt){
 let t=clock+3-Math.max(0,count),f=frame(car.s);
 let dark=tunnel(car.s);
 mist+=(+dark-mist)*Math.min(1,dt*9);hit=Math.max(0,hit-dt);
 ghost=race.playback();
 if(lite)lite(car,bots,cam,t,steer,using,ghost,quality);
 else{
 let night=level.id===2||level.id===5;
 sun.intensity=(night?.78:2.33)*(1-.9*mist);hemi.intensity=(night?.91:1.48)*(1-.62*mist);scene.environmentIntensity=1.06-mist*.64;
 rim.position.copy(f.at(car.x+3*Math.sin(car.s*.38),4.4,-1.7));rim.intensity=(night?18:0)+mist*(31+15*Math.cos(car.s*.88));
 function position(o,carView){
  let mine=o===car,a=mine?f:frame(o.s);carView.root.position.copy(a.at(o.x));carView.root.rotation.y=a.yaw-o.turn*.12+o.kick+o.roll;
  carView.root.visible=mine?cam!==2:o.s<race.end+115&&carView.root.position.distanceTo(f.p)<170;
  if(!carView.root.visible)return;
  if(o.ghost){carView.body.position.y=.54+o.air;return}
  carView.animate(t+(mine?0:o.x),o.v,mine?using:o.bonus>0,mine&&keys.has('KeyS'),clamp(curvature(o.s)*o.v*-.18-o.turn*.215+o.kick*.37,-.45,.45));
  carView.body.position.y+=o.air;carView.body.rotation.x+=o.up*.019
 }
 race.cars.forEach((o,i)=>position(o,trail[i]));
 if(ghostView){ghostView.root.visible=false;if(ghost)position(ghost,ghostView)}
 let close=cam===1,front=cam===2,portrait=camera.aspect<1,dist=front?-.52:(close?6.55:9.55)+(portrait?3:0)+car.v*.006;
 let h=front?1.86:close?2.29:3.58;
 let chase=frame(car.s-dist);
 camera.position.copy(chase.at(car.x*(front?1:.92),h+car.air*(front?.91:.58)+Math.sin(t*5)*.019+hit*shake*Math.sin(t*83)*.57));
 let look=frame(car.s+(front?25:10+car.v*.042));
 camera.lookAt(look.at(car.x*.75,(front?1.04:.46)+car.air*.52));camera.rotateZ(steer*.026+hit*shake*spinSide*.11);
 camera.fov=(portrait?68:56)+car.v*.061+(using?5:0);camera.updateProjectionMatrix();course.update(f.p,t);
 mirror.copy(camera);mirror.position.y*=-1;mirror.quaternion.x*=-1;mirror.quaternion.z*=-1;mirror.rotateZ(Math.PI);
 course.track.visible=false;engine.setRenderTarget(target);engine.render(scene,mirror);course.track.visible=true;engine.setRenderTarget(null);engine.render(scene,camera)
 }
 effects(dt,t,dark)
}
function effects(dt,t,dark){
 const w=canvas.width,h=canvas.height,x=ctx;x.clearRect(0,0,w,h);
 if(lite)$('world').style.transform=hit>0?'scale(1.035) translateY('+Math.sin(t*62)*hit*shake*12+'px)':'';
 if((level.id===2||level.id===3||level.id===4)&&!dark){
  let rain=level.id===2,snow=level.id===3;
  x.fillStyle=snow?'#ffffffb0':'#ffaf674d';x.strokeStyle='#c2e8ff50';x.lineWidth=1.15;x.beginPath();
  for(let i=0;i<170;i++){
   let f=(i*71%80)*.01+.28,Y=(i*.397+t*f*(rain?1.87:snow?.26:.03))%1*h,X=(i*.837+t*f*(rain?.061:snow?.116:.61))%1*w;
   if(rain){x.moveTo(X,Y);x.lineTo(X+f*3,Y+f*(12+car.v*.09))}
   else x.fillRect(X,Y,f*(snow?3:11),f*3)
  }x.stroke();
 }
 if(using||car.v>88){
  x.strokeStyle='rgba(198,248,255,'+(using?.41:.16)+')';x.beginPath();
  for(let i=0;i<53;i++){let a=i*19.73,r=((i*.37+t*1.82)%1)*.34+.31,b=w*.5+Math.cos(a)*w*r,c=h*.39+Math.sin(a)*h*r;x.moveTo(b,c);x.lineTo(b+(b-w*.5)*.19,c+(c-h*.39)*.19)}x.stroke()
 }
 if(hit>0||using){let g=x.createRadialGradient(w/2,h/2,h*.2,w/2,h/2,w*.64);g.addColorStop(0,'#00000000');g.addColorStop(1,hit?'rgba(255,60,8,'+hit*1.6+')':'#0bf2ff50');x.fillStyle=g;x.fillRect(0,0,w,h)}
 for(let p of spark){p.life-=dt;p.x+=p.dx*dt;p.y+=p.dy*dt;p.dy+=1.46*dt;x.strokeStyle=p.life>.21?'#fff5b4':'#ff8b0b';x.lineWidth=2;x.beginPath();x.moveTo(p.x*w,p.y*h);x.lineTo((p.x+p.dx*.026)*w,(p.y+p.dy*.026)*h);x.stroke()}spark=spark.filter(p=>p.life>0)
}
function hud(){
 $('km').textContent=Math.round(car.v*3.6);$('energy').style.width=race.energy*100+'%';$('time').textContent=clock?format(clock):'00:00.000';$('pos').textContent=rank;$('lap').textContent=race.lap;map('map');
 $('hull').style.width=race.hull+'%';$('hull').style.background=race.hull<35?'#ff633a':'#5ef0e3';$('hp').textContent='HULL '+Math.ceil(race.hull)+'%';
 $('status').textContent=flash>0?status:race.draft>.5?'SLIPSTREAM':using?'BOOST':trial&&ghost?(car.s>ghost.s?'AHEAD ':'BEHIND ')+Math.round(Math.abs(car.s-ghost.s))+' M':mode==='count'?level.name.toUpperCase():''
}
let prev=0;
function tick(now){
 if(now<=prev)return;
 if(mode!=='race'&&mode!=='count')return;
 let delta=(now-prev)/1000,dt=clamp(delta,0,.55);prev=now;
 if(delta>.043)slow++;else slow=Math.max(0,slow-1);
 if(slow>15&&quality>.7){quality*=.83;slow=0;resize()}
 if(mode==='count'){
  let old=Math.ceil(count);count-=clamp(delta,0,1);if(Math.ceil(count)!==old){if(count<=0){mode='race';announce('GO');tone(880,.4)}else{announce(Math.ceil(count));tone(440)}}
 }else{
  let input={gas:keys.has('KeyW'),turn:+keys.has('KeyD')-keys.has('KeyA'),boost:keys.has('ShiftLeft'),brake:keys.has('KeyS')};
  let left=dt;flash=Math.max(0,flash-dt);
  while(left>0){let step=Math.min(1/90,left);race.step(step,input);left-=step}
  clock=race.time;rank=race.rank;steer=car.turn;using=race.using;
  if(clock>.68)announce('')
 }
 draw(Math.min(.1,dt));hud();mix();if(car.finish)finish()
}
function renderLoop(){requestAnimationFrame(renderLoop);tick(performance.now())}
requestAnimationFrame(renderLoop);
// Some low-power browsers suspend animation callbacks on a visible canvas.
setInterval(()=>{
 if(document.hidden||!['race','count'].includes(mode))return;
 let now=performance.now();if(now-prev>68)tick(now)
},32);
const bind={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD',ShiftRight:'ShiftLeft',Space:'ShiftLeft'};
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 if($('panel').open){if(e.code==='KeyP'&&mode==='paused')resume();return}
 if(mode==='menu'){if(e.code==='Enter'&&document.activeElement===document.body)cup();return}
 if(!['race','count'].includes(mode))return;
 if(bind[e.code])e.preventDefault();keys.add(bind[e.code]||e.code);
 if(e.repeat)return;if(['Escape','KeyP'].includes(e.code)){e.preventDefault();pause()}if(e.code==='KeyC')cam=(cam+1)%3;if(e.code==='KeyR')start()
});
window.addEventListener('keyup',e=>keys.delete(bind[e.code]||e.code));
for(let b of document.querySelectorAll('[data-code]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.code);b.classList.add('down')};
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>{keys.delete(b.dataset.code);b.classList.remove('down')}
}
window.addEventListener('blur',()=>{clear();if(['count','race'].includes(mode))pause()});document.onvisibilitychange=()=>{if(document.hidden&&['count','race'].includes(mode))pause()}
