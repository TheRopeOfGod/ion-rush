import * as T from './three.module.min.js';
import {route,build,frame,L,wrap,pads,curvature,setup,tunnel,level} from './track.js';
import {tracks,vehicles,names,points,fleetColors,levels} from './series.js';
import {Race} from './physics.js?v=rooms1';
import {racer} from './vehicle.js';
import {lightweight} from './lite.js?v=rooms1';
const $=id=>document.getElementById(id),keys=new Set(),clamp=T.MathUtils.clamp;
let mode='menu',cam=0,muted=false,audio,volume,osc,filter,wind,using=false,clock=0,count=3,rank=6,hit=0,steer=0,flash=0,delay,feedback;
let engine,scene,camera,mirror,target,course,car,bots=[],quality=1,slow=0,lite,race,ghost,ghostView,loaded='',round=0,reverse=false,kind='quick',trial=false,shake=0,spinSide=1;
let save={bank:0,wins:0,car:0,mods:[0,0,0],best:{},ghost:{},cup:null,difficulty:1,events:0,auto:true};
const mobile=matchMedia('(pointer:coarse)').matches;
let thumbs=mobile;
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
button('audio',()=>{muted=!muted;$('audio').querySelector('use').setAttribute('href',muted?'#mute':'#sound');$('audio').ariaLabel=muted?'Enable sound':'Mute';if(!muted){sound();tone(520)}mix();options()});
if(!document.fullscreenEnabled)$('expand').hidden=true;
button('expand',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('expand').hidden=true}});document.addEventListener('fullscreenchange',options);
button('view',()=>cam=(cam+1)%3);button('hold',pause);
function panel(title,content,items,cancel,wide=false,foot=''){
 const p=$('panel'),areas=()=>[p,...p.querySelectorAll('.scroll,.grid')];
 // The same screen drawn again, after picking a car for example, stays where the player had scrolled.
 const at=p.open&&$('body').firstElementChild?.innerHTML===title?areas().map(n=>[n.scrollTop,n.scrollLeft]):[];
 p.classList.toggle("wide",wide);p.scrollTop=0;
 // On touch the heading takes the focus. Otherwise the phone opens its keyboard for the first field.
 $('body').innerHTML='<h2'+(thumbs?' tabindex="-1" autofocus':'')+'>'+title+'</h2><div class="scroll">'+content+'</div>'+foot;
 if(cancel){let b=document.createElement('button');b.className='close';b.ariaLabel='Close';b.innerHTML='<svg><use href="#close"/></svg>';b.onclick=cancel;$('body').append(b)}
 const list=document.createElement('div');list.className='choices';if(items.length)$('body').append(list);
 items.forEach(([label,action],i)=>{let b=document.createElement('button');b.className=i?'ghost':'primary';b.textContent=label;b.onclick=action;list.append(b)});
 p.oncancel=e=>{e.preventDefault();if(cancel)cancel()};if(!p.open)p.showModal();
 areas().forEach((n,i)=>{if(at[i])[n.scrollTop,n.scrollLeft]=at[i]})
}
// Switches for touch players, on the pause and controls screens.
const switches=()=>thumbs?'<div class="tools options"><button id="optAuto">Auto throttle<b></b></button><button id="optSound">Sound<b></b></button>'+(document.fullscreenEnabled?'<button id="optFull">Full screen<b></b></button>':'')+'</div>':'';
function options(){
 for(const [id,on,flip] of [['optAuto',save.auto,()=>{save.auto=!save.auto;persist();throttle();options()}],['optSound',!muted,()=>$('audio').click()],['optFull',!!document.fullscreenElement,()=>$('expand').click()]]){
  const b=$(id);if(!b)continue;
  b.ariaPressed=on;b.lastElementChild.textContent=on?'On':'Off';b.onclick=flip
 }
}
function throttle(){document.documentElement.classList.toggle('manual',!save.auto)}
function help(back){
 const app=matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches||navigator.standalone;
 const list=thumbs?[['Accelerate',save.auto?'Automatic':'Hold GO'],['Steer','Arrows, left thumb'],['Slow down','Hold BRAKE'],['Use energy','Hold BOOST'],['Change view','Camera icon'],...document.fullscreenEnabled||app?[]:[['Full screen','Share, then Add to Home Screen']]]:[['Accelerate','W  /  ↑'],['Steer','A D  /  ← →'],['Brake','S  /  ↓'],['Boost','Shift  /  Space'],['Camera','C'],['Pause','Esc  /  P'],['Restart','R']];
 panel('Controls',switches()+'<div class="rows">'+list.map(([a,b])=>row(a,b)).join('')+'</div><div class="tips"><p>Cross cyan strips for boost. Hit gold ramps above 108 km/h to jump. Draft behind rivals to recharge. Slow down before tight corners and countersteer through bends.</p><p>Heavy impacts cause a spin. Avoid contact for four seconds to start repairing your hull.</p></div>',[['Got it',back]],back);
 options();if($('optAuto'))$('optAuto').addEventListener('click',()=>help(back))
}
// The result screen opens under a thumb that may still be tapping boost, so its buttons wait a moment.
function settle(){if(!thumbs)return;const b=$('body');b.style.pointerEvents='none';setTimeout(()=>b.style.pointerEvents='',800)}
function home(){
 $('carname').textContent=vehicles[save.car].name.toUpperCase();$('bank').textContent=save.bank.toLocaleString('en-US')+' CR';$('wins').textContent=save.wins;
 $('cupText').textContent=save.cup?'Resume cup · '+(save.cup.next+1)+'/6':'Championship'
}
home();
function row(a,b,cls=''){return '<div class="row '+cls+'"><b>'+a+'</b><span>'+b+'</span></div>'}
function showHud(active){$('hud').hidden=$('fx').hidden=$('hold').hidden=$('view').hidden=!active;$('menu').hidden=active}
function clear(){keys.clear();fingers.clear();document.querySelectorAll('.down').forEach(n=>n.classList.remove('down'))}
function menu(){leaveRoom();$('panel').close();$('wait').hidden=true;mode='menu';showHud(false);clear();$('signal').hidden=true;mix();home()}
let before;
function pause(){
 if(room){if(mode==="race"||mode==="count")exitPrompt();return}
 if(mode==='paused'){resume();return}
 if(!['race','count'].includes(mode))return;
 before=mode;mode='paused';clear();mix();pauseMenu()
}
function pauseMenu(){panel('Paused','<div class="kicker">'+level.name+' &nbsp; / &nbsp; '+(trial?'Time trial':levels[save.difficulty])+'</div>'+switches(),[['Resume',resume],['Restart race',start],['Controls',()=>help(pauseMenu)],['Main menu',menu]],resume);options()}
function resume(){mode=before;$('panel').close();prev=performance.now();mix()}
function garage(back){
 let stats=vehicles.map((v,i)=>'<button class="car '+(i===save.car?'active':'')+'" id="v'+i+'"><img src="car'+i+'.webp" alt=""><div class="caption"><b>'+v.name+'</b><small>'+v.type+'</small></div><div class="stats">'+['Speed','Launch','Handling','Armor'].map((a,j)=>'<div class="stat"><span>'+a+'</span><div class="meter"><i style="width:'+Math.min(100,[v.speed*1.04+save.mods[0]*2,v.accel*3.9,v.grip*71+save.mods[1]*4,v.mass*72][j])+'%"></i></div></div>').join('')+'</div></button>').join('');
 let tuning=['Motor','Stabilizers','Boost cell'].map((name,i)=>{
  let n=save.mods[i],cost=(n+1)*300;
  return '<div class="tune"><b>'+name+'</b><span>'+['+'+(2.15*n*3.6).toFixed(0)+' km/h','+'+Math.round(n*6.5)+'% grip','+'+Math.round((.355/(.355-n*.031)-1)*100)+'% duration'][i]+' &nbsp; · &nbsp; '+n+'/3</span><button id="mod'+i+'" '+(n>=3||cost>save.bank?'disabled':'')+'>'+(n>=3?'Max level':'Upgrade · '+cost+' CR')+'</button></div>'
 }).join('')
 panel('Garage','<div class="kicker">'+save.bank+' CR &nbsp; / &nbsp; '+vehicles[save.car].name+' equipped</div><div class="grid cars">'+stats+'</div><div class="tuning"><p>Upgrades apply to your entire garage. Earn credits by finishing races.</p>'+tuning+'</div>',[],back,true,'<div class="bottom"><button class="primary" id="done">Done</button></div>');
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
 panel(trial?'Time trial':'Quick race','<div class="kicker">'+info+'</div><div class="grid circuits">'+cards+'</div>',[],menu,true,'<div class="bottom"><div class="tools"><button id="rev">'+(reverse?'Reverse':'Forward')+'</button>'+(trial?'':difficulty())+'<button id="pick">'+vehicles[save.car].name+'</button></div><button id="race" class="primary">Start race</button></div><p class="best">'+level.name+' • '+level.tubes.length+' tunnels • Best '+format(save.best[recordKey()])+'</p>');
 tracks.forEach((v,i)=>button('track'+i,()=>{round=i;choose()}));button('rev',()=>{reverse=!reverse;choose()});if(!trial)changeDifficulty(choose);
 if(thumbs)$('track'+round).scrollIntoView({block:'nearest',inline:'nearest'});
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
 panel(title,'<div class="split"><div><img src="round'+round+'.webp"><div class="raceinfo"><canvas id="tiny" width="220" height="136"></canvas><div><b>'+level.name+'</b><small>'+level.weather+' • 2 × '+(L/1000).toFixed(2)+' km</small></div></div><p>Earn 15, 11, 8, 5, 3 or 1 point per round. Highest total after six races wins. Progress saves after each finish.</p></div><div><div class="kicker">'+(save.cup?levels[save.difficulty]+' standings':'World series calendar')+'</div>'+(save.cup?board(save.cup.points):tracks.map((t,i)=>row('0'+(i+1)+' &nbsp; '+t.name,t.weather,i===0?'me':'')).join(''))+'</div></div>',[],menu,true,'<div class="bottom"><div class="tools">'+(!save.cup?difficulty():'<button id="abandon">Reset cup</button>')+'<button id="pick">'+vehicles[save.car].name+' · Garage</button></div><button id="race" class="primary">Start race</button></div>')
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
 panel(title,'<div class="kicker">'+level.name+' · '+(trial?'Solo':'P'+rank+' / 6')+' · +'+gain+' CR'+(record?' · New best':'')+'</div><div class="split" style="margin-top:22px"><div>'+details+'</div><div>'+right+'</div></div>',[],menu,true,'<div class="bottom"><div class="tools"><button id="quit">Main menu</button><button id="nextgarage">Garage</button></div><button id="again" class="primary">'+(cupScore?(finale?'New season':'Next round'):'Race again')+'</button></div>');
 settle();button('quit',menu);button('again',cupScore?cup:start);button('nextgarage',()=>garage(cupScore?cup:choose))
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
 let id=[level.id,reverse,trial,save.car,!!race.ghost.length,room?room.grid.map(p=>p.model).join("")+":"+room.slot:"solo"].join();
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
 let fleet=room?race.cars.map((_,i)=>i):trial?[0]:[0,1,2,3,4,5];trail=fleet.map(i=>{let v=room?racer(colors[race.cars[i].slot],!i,race.cars[i].model):racer(i?fleetColors[i]:vehicles[save.car].color,!i,i?i%3:save.car);scene.add(v.root);return v});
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
 if(thumbs&&!muted)navigator.vibrate?.({hit:25,wreck:[70,40,110],boost:14}[type]||0);
 if(type==='hit'){
  hit=.47;shake=clamp(amount*.039,.08,1);spinSide=side;crashSound(amount);
  for(let i=0;i<Math.min(54,5+amount*2.7);i++)spark.push({x:.5+side*.13,y:.63,dx:side*(Math.random()*.68-.2),dy:Math.random()*.88-.7,life:.17+Math.random()*.4})
 }else if(type==='land'){hit=.17;shake=.28;tone(91,.16)}
 else if(type==='boost')tone(711,.19);else if(type==='air')tone(515,.15);else if(type==='lap')tone(910,.32)
 status={hit:'CONTACT',wreck:'CRASH · RECOVERING',boost:'BOOST',land:'',air:'AIRBORNE',lap:'FINAL LAP'}[type];flash=type==='wreck'?1.1:type==='lap'?1.5:.6
}
async function start(){
 if(room)return;
 total(6);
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
 $('km').textContent=Math.round(car.v*3.6);$('energy').style.width=race.energy*100+'%';$('charge').style.clipPath='inset('+(100-race.energy*100)+'% 0 0)';$('time').textContent=clock?format(clock):'00:00.000';$('pos').textContent=rank;$('lap').textContent=race.lap;map('map');
 $('hull').style.width=race.hull+'%';$('hull').style.background=race.hull<35?'#ff633a':'#5ef0e3';$('hp').textContent='HULL '+Math.ceil(race.hull)+'%';
 $('status').textContent=flash>0?status:race.draft>.5?'SLIPSTREAM':using?'BOOST':trial&&ghost?(car.s>ghost.s?'AHEAD ':'BEHIND ')+Math.round(Math.abs(car.s-ghost.s))+' M':mode==='count'?(thumbs&&save.auto&&(save.told||0)<3?'THROTTLE IS AUTOMATIC':level.name.toUpperCase()):''
}
let prev=0;
function tick(now){
 if(now<=prev)return;
 if(mode!=='race'&&mode!=='count')return;
 let delta=(now-prev)/1000,dt=clamp(delta,0,.55);prev=now;
 if(delta>.043)slow++;else slow=Math.max(0,slow-1);
 if(slow>15&&quality>.7){quality*=.83;slow=0;resize()}
 if(room){onlineFrame(dt);return}
 if(mode==='count'){
  let old=Math.ceil(count);count-=clamp(delta,0,1);if(Math.ceil(count)!==old){if(count<=0){mode='race';announce('GO');tone(880,.4);if(thumbs&&save.auto&&(save.told||0)<3){save.told=(save.told||0)+1;persist()}}else{announce(Math.ceil(count));tone(440)}}
 }else{
  let input=controls();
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
 if(bind[e.code]||/^Key[WASD]$/.test(e.code))touching(false);
 if(bind[e.code])e.preventDefault();keys.add(bind[e.code]||e.code);
 if(e.repeat)return;if(['Escape','KeyP'].includes(e.code)){e.preventDefault();pause()}if(e.code==='KeyC')cam=(cam+1)%3;if(e.code==='KeyR')start()
});
window.addEventListener('keyup',e=>keys.delete(bind[e.code]||e.code));
// Touch controls. A finger presses the nearest button of the pad it landed on, and can slide to the next one without lifting.
const fingers=new Map(),keypad=[...document.querySelectorAll('[data-code]')];
function press(){
 const held=new Set(fingers.values());
 for(const b of keypad){const down=held.has(b);if(down===b.classList.contains('down'))continue;b.classList.toggle('down',down);if(down)keys.add(b.dataset.code);else keys.delete(b.dataset.code)}
}
for(const pad of document.querySelectorAll('.pad')){
 const nearest=e=>{
  let best,gap=Infinity;
  for(const b of pad.children){
   if(!b.offsetWidth)continue;
   const r=b.getBoundingClientRect(),d=Math.hypot(Math.max(r.left-e.clientX,0,e.clientX-r.right),Math.max(r.top-e.clientY,0,e.clientY-r.bottom));
   if(d<gap){gap=d;best=b}
  }
  return best
 };
 pad.onpointerdown=e=>{e.preventDefault();pad.setPointerCapture(e.pointerId);fingers.set(e.pointerId,nearest(e));press()};
 pad.onpointermove=e=>{if(fingers.has(e.pointerId)){fingers.set(e.pointerId,nearest(e));press()}};
 pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(fingers.delete(e.pointerId))press()};
 // Keeps iPhones from zooming, selecting text or swiping back a page from the edge.
 pad.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});pad.oncontextmenu=e=>e.preventDefault()
}
// The layout follows what the player uses: a finger brings the touch controls, a driving key hides them.
function touching(on){if(thumbs!==on){thumbs=on;clear()}document.documentElement.classList.toggle('touch',on)}
touching(mobile);throttle();
for(const type of ['pointerdown','click'])window.addEventListener(type,e=>{if(e.pointerType==='touch'&&!thumbs&&(type==='click'||!$('hud').hidden))touching(true)});
// A phone that goes to sleep pauses the race, and closes the room for everyone if it is the host.
let awake;
if(mobile&&navigator.wakeLock)setInterval(async()=>{
 const want=!document.hidden&&(!!room||['race','count'].includes(mode));
 if(want&&!awake){awake=true;try{awake=await navigator.wakeLock.request('screen');awake.onrelease=()=>awake=null}catch{awake=null}}
 else if(!want&&awake?.release)awake.release()
},3000);
window.addEventListener('blur',()=>{clear();if(!room&&['count','race'].includes(mode))pause()});document.onvisibilitychange=()=>{if(document.hidden&&!room&&['count','race'].includes(mode))pause()}

// Private rooms. The host owns the roster, clock, physics and finish order.
// Guests send controls only. Never accept positions or results from a guest.
let room=null
const colors=[...fleetColors,0xff83c5,0x68ebff]
const total=n=>$('pos').nextElementSibling.textContent=' / '+n
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const randomId=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>alphabet[v%32]).join('')
const clean=s=>String(s||'').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,14)||'Pilot'
const valid=s=>/^[A-HJ-NP-Z2-9]{6}$/.test(s)
const invite=new URL(location.href).searchParams.get('room')?.toUpperCase()
let nickname=''
try{nickname=clean(localStorage.getItem('ion-name')||'Pilot '+randomId(3))}catch{nickname='Pilot'}
function leaveRoom(){
 const r=room
 if(!r)return
 if(r.host)tell(r,{type:'closed'});else r.link?.send({type:'leave'})
 room=null;r.stop?.();clearTimeout(r.timeout);r.net?.close()
 total(6);loaded='';clear();announce('');$('wait').hidden=true
}
function entrance(error='',code=''){
 menu()
 panel('Multiplayer',`
 <label class="mpLabel">DRIVER NAME<input id="driver" class="mpField" maxlength="14" autocomplete="off" enterkeyhint="done" value="${nickname}"></label>
 <button class="primary" id="create">Create room</button>
 <div class="mpLine"><input id="code" class="mpField" aria-label="Room code" placeholder="Room code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" style="text-transform:uppercase;margin:0" value="${valid(code)?code:''}"><button id="join">Join room</button></div>
 <div id="mpError" class="mpError"></div>
 <p>2–8 drivers · Two laps · Stock cars<br>Share your code with friends only. The host keeps the game open for everyone. Direct connections may reveal your IP to other players.</p>`,[],menu)
 $('mpError').textContent=error
 function connect(host){
  const key=host?randomId(6):$('code').value.trim().toUpperCase()
  if(!valid(key)){$('mpError').textContent='Enter the six characters from your invite.';return}
  nickname=clean($('driver').value)
  try{localStorage.setItem('ion-name',nickname)}catch{}
  sound();openRoom(host,key)
 }
 button('create',()=>connect(true));button('join',()=>connect(false))
 $('code').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();connect(false)}}
}
button('online',()=>entrance())
if(valid(invite))entrance('',invite)

function tell(r,data){for(const p of r.players)p.link?.send(data)}
function fail(msg){entrance(msg,room?.host?'':room?.code)}
function deadline(r,ms,msg){
 clearTimeout(r.timeout)
 r.timeout=setTimeout(()=>{if(room===r)fail(msg===NO_HOST&&!r.net?.reachable()?BLOCKED:msg)},ms)
}
const BLOCKED='This network blocks the connection between players. Try another one, such as mobile data.'
const NO_HOST='The host did not answer. Ask them to keep the game open on their screen, then try again.'
async function openRoom(host,code){
 const me={name:nickname,model:save.car,ready:host}
 const r=room={host,code,me,players:[me],key:randomId(20),phase:'connecting',track:0,round:0}
 panel(host?'Creating room':'Joining '+code,'<p>Connecting to the grid…</p>',[['Cancel',menu]],menu)
 deadline(r,25000,host?'Could not open a room. Check your internet connection.':NO_HOST)
 try{
  const net=await import('./net.js?v=rooms3')
  if(room!==r)return
  if(host){
   r.net=net.openHost(code,{ready(){if(room===r&&r.phase==='connecting'){r.phase='lobby';syncLobby()}},link:l=>meet(r,l)})
   const rest=net.ticker(()=>{if(room===r)sweep(r);else rest()},1000)
  }else r.net=net.openGuest(code,{link:l=>enter(r,l),missing(){if(room===r)fail('Room not found. Check the code, and that the host has the game open.')}})
  r.ticker=net.ticker
 }catch(e){console.error(e);if(room===r)fail('Unable to open multiplayer in this browser.')}
}

// Host side. A driver keeps their seat for a moment when their connection drops, and gets it back with their private key.
const COMEBACK=15000
function meet(r,link){
 let player
 const late=setTimeout(()=>{if(!player)link.close()},12000)
 link.onmessage=m=>{
  if(room!==r)return
  if(!player){
   if(m.type!=='join')return
   clearTimeout(late)
   const key=typeof m.key==='string'&&m.key.length===20?m.key:''
   player=key&&r.players.find(p=>p.key===key)
   if(player){
    const old=player.link
    player.link=link;player.lost=0;old?.close();welcomeBack(r,player,m.round);return
   }
   if(r.phase!=='lobby'||r.players.length>=8||!key){
    link.send({type:'reject',reason:r.phase!=='lobby'?'Race in progress. Try again after the finish.':'Room full. All eight seats are taken.'})
    setTimeout(()=>link.close(),2500);return
   }
   player={name:clean(m.name),key,model:[1,2].includes(m.model)?m.model:0,link,ready:false,lost:0}
   r.players.push(player);syncLobby();return
  }
  if(player.link!==link||player.left)return
  if(m.type==='leave'){drop(r,player);return}
  if(m.type==='ready'&&r.phase==='lobby'&&m.track===r.track){player.ready=!!m.ready;syncLobby()}
  if(m.round!==r.round)return
  if(m.type==='loaded'&&r.phase==='loading'){player.loaded=true;beginIfReady()}
  if(m.type==='input'&&r.phase==='running'){
   player.last=performance.now()
   player.input={gas:!!m.gas,turn:[-1,1].includes(m.turn)?m.turn:0,boost:!!m.boost,brake:!!m.brake}
  }
 }
 link.onclose=()=>{
  clearTimeout(late)
  if(room!==r||!player||player.link!==link||player.left)return
  player.link=null;player.lost=performance.now()
  if(r.phase==='lobby')syncLobby()
 }
}
function welcomeBack(r,player,round){
 if(r.phase==='lobby'){syncLobby();return}
 player.link.send({type:'back'})
 // Missed the start of this round: show the lobby again, then load.
 if(round!==r.round&&r.phase==='loading'){player.link.send(lobbyFor(r,player));player.link.send({type:'load',round:r.round})}
 if(r.phase==='results')player.link.send({type:'results',round:r.round,rows:r.rows})
}
function sweep(r){
 // Friends can only reach this room directly, and that often fails. Say so before they try.
 r.cut=r.net.reachable()?0:(r.cut||0)+1
 if(r.cut>10&&r.phase==='lobby'&&r.list.length<2&&$('note'))$('note').textContent='This network limits connections, so friends may not get in. Another one, such as mobile data, can help.'
 for(const p of r.players.slice(1))if(p.lost&&performance.now()-p.lost>COMEBACK)drop(r,p)
}
function drop(r,player){
 if(player.left||room!==r)return
 player.left=true;r.players=r.players.filter(p=>p!==player)
 const link=player.link;player.link=null;link?.close()
 if(r.phase==='lobby')syncLobby()
 else if(r.phase==='loading'||r.players.length<2)resetLobby('Driver left. Grid reset.')
}

// Guest side.
function enter(r,link){
 if(room!==r){link.close();return}
 r.link=link;r.fresh=performance.now()
 link.onmessage=m=>{
  if(room!==r||r.link!==link)return
  if(m.type==='reject'){fail(m.reason);return}
  if(m.type==='closed'){fail('The host closed the room.');return}
  if(m.type==='back'){
   clearTimeout(r.timeout);r.fresh=performance.now()
   if(r.phase==='loading'||mode==='loading')deadline(r,60000,'The race could not start in time.')
   return
  }
  if(m.type==='lobby'){
   r.phase='lobby';r.track=m.track;r.slot=m.slot;r.list=m.list;r.round=m.round
   lobby(m.note);return
  }
  if(m.type==='load'&&r.phase==='lobby'){r.round=m.round;loadGrid(r);return}
  if(m.round!==r.round)return
  if(m.type==='state'&&r.phase==='running')receive(r,m)
  if(m.type==='results'){r.phase='results';results(m.rows)}
 }
 link.onclose=()=>{
  if(room!==r||r.link!==link)return
  r.link=null
  if($('note'))$('note').textContent='Connection lost. Reconnecting…'
  if($('goGrid'))$('goGrid').disabled=true
  deadline(r,25000,r.phase==='connecting'?NO_HOST:'Lost the connection to the host.')
  r.net.dial()
 }
 link.send({type:'join',name:nickname,model:r.me.model,key:r.key,round:r.round})
 if(r.phase==='running')link.send({type:'loaded',round:r.round})
}
function syncLobby(note=''){
 const r=room
 r.list=r.players.map(({name,model,ready,lost})=>({name,model,ready:ready&&!lost,away:!!lost}))
 r.slot=0
 for(const p of r.players)p.link?.send(lobbyFor(r,p,note))
 lobby(note)
}
function lobbyFor(r,player,note=''){
 return {type:'lobby',slot:r.players.indexOf(player),list:r.list,track:r.track,round:r.round,note}
}
function lobby(note=''){
 const r=room,sharing=thumbs&&!!navigator.share
 clearTimeout(r.timeout);r.stop?.();menuView()
 const ready=r.list[r.slot].ready
 const roster=r.list.map((p,i)=>`<div class="mpRow"><i style="background:#${colors[i].toString(16).padStart(6,'0')}"></i>${clean(p.name)}${i===r.slot?' · You':''}<small>${i===0?'HOST':p.away?'RECONNECTING':p.ready?'READY':'WAITING'}</small></div>`).join('')
 panel('Room · '+r.list.length+'/8',`<div class="lobby"><div class="mpLine"><span class="gridcode">${r.code}</span><button id="share">${sharing?'Invite friends':'Copy invite'}</button></div>
 <div class="mpLine">${r.host?'<button id="prevTrack" aria-label="Previous circuit"><svg><use href="#left"/></svg></button>':''}<b>${tracks[r.track].name}</b>${r.host?'<button id="nextTrack" aria-label="Next circuit"><svg><use href="#right"/></svg></button>':''}</div>
 <div class="roster">${roster}</div><p id="note"></p></div>`,[],menu,false,`<div class="choices"><button class="primary" id="goGrid">${r.host?'Start race':ready?'Cancel ready':'Ready up'}</button>
 <button class="ghost" id="leaveGrid">${r.host?'Close room':'Leave room'}</button></div>`)
 $('note').textContent=note||(r.host?r.list.length<2?'Share the code and keep this page open.':'Start when everyone is ready.':'The host chooses the circuit.')
 button('share',async()=>{
  const url=new URL(location.href);url.search='';url.hash='';url.searchParams.set('room',r.code)
  if(sharing){navigator.share({title:'ION RUSH',text:'Race me in ION RUSH. Room '+r.code,url:url.href}).catch(()=>{});return}
  try{await navigator.clipboard.writeText(url.href);if($('share'))$('share').textContent='Copied!'}catch{prompt('Copy invite',url.href)}
 })
 button('leaveGrid',menu)
 if(r.host){
  for(const [id,d] of [['prevTrack',-1],['nextTrack',1]])button(id,()=>{
   r.track=(r.track+d+tracks.length)%tracks.length
   r.players.slice(1).forEach(p=>p.ready=false);syncLobby()
  })
  $('goGrid').disabled=r.list.length<2||!r.list.every(p=>p.ready)
  button('goGrid',()=>{
   r.round++;r.players.forEach(p=>{p.loaded=false;p.input={}})
   tell(r,{type:'load',round:r.round});loadGrid(r)
  })
 }else button('goGrid',()=>{sound();r.link?.send({type:'ready',ready:!ready,track:r.track})})
}
function menuView(){
 mode='menu';showHud(false);clear();announce('');mix();$('wait').hidden=true
}
function resetLobby(note){
 const r=room
 r.phase='lobby';r.players.slice(1).forEach(p=>p.ready=false);syncLobby(note)
}
function exitPrompt(){
 if($('panel').open){$('panel').close();return}
 clear()
 const back=()=>$('panel').close()
 panel('Race in progress','<p>The clock keeps running.</p>'+switches(),[['Keep racing',back],[room.host?'End room for everyone':'Leave room',menu]],back)
 options()
}

async function loadGrid(r){
 const roundId=r.round
 r.phase='loading';mode='loading';kind='online';trial=reverse=false;round=r.track
 setup(round,false);clear();$('panel').close();$('wait').hidden=false
 $('wait').textContent='Loading · '+level.name
 r.grid=r.list.map((p,slot)=>({...p,slot}))
 r.grid.unshift(...r.grid.splice(r.slot,1))
 race=new Race({model:r.grid[0].model,onEvent:event})
 race.cars=r.grid.map(({model,slot})=>({...new Race({model}).me,slot,s:-Math.floor(slot/2)*7,x:slot%2?2.7:-2.7}))
 car=race.me=race.cars[0];bots=race.cars.slice(1);ghost=null
 r.target=null;r.shown=-Infinity;clock=hit=steer=flash=shake=mist=0;count=3;rank=r.slot+1;using=false;cam=0;status='';spark=[]
 total(r.grid.length);$('score').firstElementChild.hidden=false;$('laps').textContent=' / 2'
 deadline(r,60000,'The race could not start in time.')
 if(r.host)r.timeout=late(r)
 try{
  await init()
  if(room!==r||r.phase!=='loading'||roundId!==r.round){loaded='';return}
  showHud(true);draw(0);hud();$('wait').textContent='Waiting for drivers…'
  if(r.host){r.me.loaded=true;beginIfReady()}
  else{
   r.phase='running';r.fresh=performance.now()
   let said='',at=0,last=r.fresh
   r.stop=r.ticker(()=>{
    const t=performance.now()
    if(t-last>2000)r.fresh=t // this device was asleep, not the host
    last=t
    // Mid-race the host is never quiet. If nothing arrives, find another route.
    if(mode!=='loading'&&r.link&&t-r.fresh>5000){r.link.close();return}
    const input=controls(),what=JSON.stringify(input)
    if(r.link?.kind==='relay'&&what===said&&t-at<120)return
    said=what;at=t;r.link?.cast({type:'input',round:r.round,...input})
   },33)
   r.link?.send({type:'loaded',round:r.round})
  }
 }catch(e){console.error(e);if(room===r)fail('Unable to load this circuit. Please retry.')}
}
// Whoever cannot load the track in time leaves the grid. Everyone else keeps the room.
function late(r){
 clearTimeout(r.timeout)
 return setTimeout(()=>{
  if(room!==r||r.phase!=='loading')return
  if(!r.me.loaded){fail('Unable to load this circuit. Please retry.');return}
  for(const p of r.players.slice(1))if(!p.loaded){p.link?.send({type:'reject',reason:'The track took too long to load on this device.'});p.link=null;drop(r,p)}
 },45000)
}
function controls(){
 const boost=keys.has('ShiftLeft')
 // On touch the car accelerates by itself, unless the player turned that off or is reading a menu mid-race.
 const auto=thumbs&&(boost||save.auto&&!$('panel').open)
 return {gas:auto||keys.has('KeyW'),brake:keys.has('KeyS'),boost,turn:+keys.has('KeyD')-keys.has('KeyA')}
}
function beginIfReady(){
 const r=room
 if(!r.players.every(p=>p.loaded))return
 clearTimeout(r.timeout);r.phase='running';r.beat=0
 const owners=new Map()
 r.drivers=r.players.map((p,i)=>{
  const events=[],held=[]
  const sim=new Race({model:p.model,onEvent:(...args)=>events.push(args)})
  // The race runs on its own copies. The cars on screen glide after them, on the host as on every guest.
  sim.me={...race.cars[i]};sim.cars=[sim.me];sim.owners=owners
  owners.set(sim.me,sim)
  return {p,sim,events,held,slot:i}
 })
 r.start=performance.now()+3000;r.elapsed=0;r.cutoff=240
 r.stop=r.ticker(()=>simulate(r),1000/30)
 simulate(r)
}
function simulate(r){
 const now=performance.now(),time=(now-r.start)/1000
 r.me.input=controls();r.me.last=now
 const field=r.drivers.filter(d=>!d.p.left).map(d=>d.sim.me)
 for(const d of r.drivers){
  d.sim.field=field
  if(d.p.left)d.sim.me.s=d.sim.end+150
 }
 let left=Math.min(.25,time-r.elapsed)
 while(left>0){
  const dt=Math.min(1/90,left)
  for(const {p,sim} of r.drivers)if(!p.left)sim.step(dt,now-p.last<600?p.input:{})
  for(const {sim} of r.drivers){
   const a=sim.me
   for(const b of field)if(a.slot<b.slot)sim.contact(a,b)
  }
  left-=dt;r.elapsed+=dt
 }
 const order=r.drivers.slice().sort((a,b)=>Number(!!a.p.left)-Number(!!b.p.left)||(a.sim.me.finish||Infinity)-(b.sim.me.finish||Infinity)||b.sim.me.s-a.sim.me.s||a.slot-b.slot)
 if(order[0].sim.me.finish)r.cutoff=Math.min(r.cutoff,order[0].sim.me.finish+30)
 const round=v=>Math.round(v*1000)/1000
 const cars=r.drivers.map(({sim:{me:o}})=>fields.map(f=>round(o[f])))
 const you=r.drivers.map(d=>{const {energy,hull,draft,using,lap}=d.sim;return [round(energy),round(hull),round(draft),+using||0,lap,order.indexOf(d)+1]})
 const news=r.drivers.map(d=>{const list=d.events.splice(0);d.held.push(...list);return list})
 const state=events=>({type:'state',round:r.round,time:round(time<0?time:r.elapsed),cars,you,events})
 for(const d of r.drivers)if(d.p.link?.kind==='direct')d.p.link.cast(state(news))
 // One note at half the rate serves everybody on the relay.
 if(++r.beat%2===0){
  const held=r.drivers.map(d=>d.held.splice(0))
  if(r.drivers.some(d=>d.p.link?.kind==='relay'))r.net.castRelay(state(held))
 }
 receive(r,state(news))
 if(r.elapsed>=r.cutoff||field.every(o=>o.finish)){
  const rows=order.map(({p,sim})=>({name:p.name,time:p.left?0:sim.me.finish}))
  r.rows=rows;tell(r,{type:'results',round:r.round,rows});results(rows)
 }
}
function setClock(time){
 const old=Math.ceil(count)
 count=Math.max(0,-time);clock=Math.max(0,time)
 if(count&&Math.ceil(count)!==old){announce(Math.ceil(count));tone(440)}
 if(!count&&mode==='count'){mode='race';announce('GO');tone(880,.4)}
}
function receive(r,m){
 const mine=m.you?.[r.slot]
 if(!mine||!Array.isArray(m.cars))return
 clearTimeout(r.timeout);r.fresh=performance.now()
 if(mode==='loading'){mode='count';prev=performance.now();$('wait').hidden=true;announce(3);tone(440)}
 r.target=m.cars;r.time=m.time
 ;[race.energy,race.hull,race.draft,using,race.lap,rank]=mine;using=!!using
 for(const args of m.events?.[r.slot]||[])event(...args)
}
const fields=['s','x','v','air','up','turn','kick','roll','bonus','finish','dx']
// Updates arrive 15 to 30 times a second, and not evenly. Cars keep moving between them and glide onto the newest one.
function onlineFrame(dt){
 const r=room
 if(!r.target)return
 const age=Math.min(.3,(performance.now()-r.fresh)/1000),pull=1-Math.exp(-dt*15)
 const glide=(from,to,most)=>Math.abs(to-from)<most?from+(to-from)*pull:to
 setClock(r.shown=Math.max(r.shown,r.time+age))
 for(const o of race.cars){
  const values=r.target[o.slot]
  if(!values)continue
  const [s,x,v,air,up,turn,kick,roll,bonus,finish,dx]=values,on=!finish&&!count
  Object.assign(o,{v,up,roll,bonus,finish,dx})
  o.s=glide(o.s+(on?v*dt:0),s+(on?v*age:0),14)
  o.x=clamp(glide(o.x+(on?dx*dt:0),x+(on?dx*Math.min(age,.12):0),4),-6.08,6.08)
  o.air=Math.max(0,glide(o.air,air,3));o.turn=glide(o.turn,turn,2);o.kick=glide(o.kick,kick,2)
 }
 steer=car.turn;flash=Math.max(0,flash-dt)
 if(!r.host&&!r.link)announce('RECONNECTING')
 else if(clock>.68||$('signal').textContent==='RECONNECTING')announce(car.finish?'FINISHED':'')
 draw(Math.min(.1,dt));hud();mix()
 if(car.finish)$('status').textContent=format(car.finish)+' · WAITING FOR DRIVERS'
}
function results(rows){
 const r=room
 r.stop?.();r.phase='results';mode='results';clear();announce('');mix()
 panel('Race results',rows.map((p,i)=>row((i+1)+' · '+clean(p.name),p.time?format(p.time):'DNF')).join('')+
 (r.host?'':'<p>Waiting for the host to reopen the grid.</p>'),
 r.host?[['Back to lobby',()=>resetLobby('')],['Close room',menu]]:[['Leave room',menu]],null)
 settle()
}
window.addEventListener('pagehide',()=>{if(room)menu()})
