import * as T from './three.module.min.js';
const V=T.Vector3, pi=Math.PI;
const basic=color=>new T.MeshBasicMaterial({color}),finish=(color,metalness=.6,roughness=.24)=>new T.MeshStandardMaterial({color,metalness,roughness,envMapIntensity:1.55});
const carbon=finish(0x151b21,.74,.34), black=finish(0x05080a,.28,.46), alloy=finish(0x84959d,.87,.19),glass=finish(0x192833,.78,.056), lamp=basic(0xff1436),ice=basic(0xbbffff),aqua=basic(0x00eeff);
function radial(){
 const c=document.createElement('canvas');c.width=c.height=128;
 let x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);
 [1,.75,.32,.12,.04,0].forEach((a,i)=>g.addColorStop(i/5,'rgba(255,255,255,'+a+')'));x.fillStyle=g;x.fillRect(0,0,128,128);return new T.CanvasTexture(c)
}
const soft=radial();
export function racer(color,hero=false,kind=0){
 let root=new T.Group(),body=new T.Group();root.add(body);
 let paint=new T.MeshPhysicalMaterial({color,metalness:.39,roughness:.2,clearcoat:1,clearcoatRoughness:.075,envMapIntensity:1.24});
 function mesh(geo,mat,x=0,y=0,z=0,parent=body){let o=new T.Mesh(geo,mat);parent.add(o);o.position.set(x,y,z);return o}
 function box(mat,x,y,z,w,h,d){return mesh(new T.BoxGeometry(w,h,d),mat,x,y,z)}
 // Loft a series of sculpted cross sections [depth, center x, center height, half width, half height].
 function loft(mat,sections,exp=.72,side=1){
  const n=hero?48:20,m=sections.length*(hero?5:2),p=[],idx=[];
  let paths=[1,3].map(k=>new T.CatmullRomCurve3(sections.map(a=>new V(a[k],a[k+1],a[0])),false,'catmullrom',.38));
  const pow=t=>Math.sign(t)*Math.pow(Math.abs(t),exp)
  for(let i=0;i<=m;i++){
   const a=paths[0].getPoint(i/m),b=paths[1].getPoint(i/m);
   for(let j=0;j<n;j++){
    const t=j*2*pi/n*side,h=pow(Math.sin(t)),w=pow(Math.cos(t));
    p.push(side*(a.x+b.x*w*(1+.085*h)),a.y+b.y*h,a.z);
    const k=i*n+j,l=i*n+(j+1)%n;
    if(i<m)idx.push(k,l,k+n,l,l+n,k+n);
   }
  }
  for(let j=1;j<n-1;j++)idx.push(0,j+1,j,m*n,m*n+j,m*n+j+1)
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return mesh(g,mat);
 }
 function line(mat,r,points){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(q=>new V(...q))),hero?24:9,r,hero?8:4,false),mat)}
 function glow(x,y,z,w,h,color,opacity){let s=new T.Sprite(new T.SpriteMaterial({map:soft,color,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));s.position.set(x,y,z);s.scale.set(w,h,1);body.add(s);return s}
 let jets=[],rings=[],brakes=[];
 loft(carbon,[[-2.8,0,.4,.76,.045],[-2.37,0,.37,1.3,.16],[-1.4,0,.4,1.45,.29],[.15,0,.43,1.24,.32],[1.45,0,.44,1.49,.37],[2.12,0,.45,1.32,.4],[2.46,0,.52,1.06,.31]],.54);
 loft(paint,[[-2.84,0,.51,.71,.06],[-2.56,0,.56,1.22,.13],[-1.5,0,.69,1.34,.27],[-.65,0,.76,1.22,.31],[.6,0,.84,1.25,.32],[1.75,0,.84,1.48,.21],[2.29,0,.86,1.42,.105],[2.52,0,.93,.91,.032]],.65);
 loft(glass,[[-1.95,0,.84,.54,.035],[-1.6,0,.88,.86,.12],[-.48,0,1.03,1.03,.47],[.16,0,1.08,1.035,.495],[.83,0,1.035,.975,.341],[1.75,0,1,.71,.105],[1.95,0,.98,.46,.035]],.88);
 
 for(let s of [-1,1]){
  const path=(mat,r,pts)=>line(mat,r,pts.map(([x,y,z])=>[x*s,y,z]));
  loft(paint,[[-2.7,.89,.54,.18,.065],[-2.16,1.14,.6,.35,.29],[-1.53,1.19,.67,.39,.39],[-.87,1.195,.64,.34,.33],[-.11,1.18,.55,.215,.24],[.59,1.28,.6,.285,.35],[1.36,1.285,.69,.411,.5],[1.95,1.255,.68,.424,.457],[2.33,1.255,.73,.331,.29],[2.41,1.27,.91,.29,.052]],.75,s)
  loft(black,[[-.99,1.46,.52,.025,.085],[-.32,1.389,.515,.123,.175],[.32,1.405,.6,.117,.263],[.84,1.461,.56,.052,.23]],.62,s)
  loft(carbon,[[-2.33,1.19,.29,.232,.053],[-1.54,1.275,.206,.36,.078],[.32,1.22,.18,.315,.056],[1.41,1.295,.154,.38,.077],[2.3,1.172,.202,.24,.062]],.43,s);
  path(aqua,.012,[[1.55,.18,-1.7],[1.53,.145,.2],[1.595,.121,1.32],[1.4,.175,2.32]]);
  path(paint,.046,[[.79,.915,-1.7],[.96,1.035,-.82],[.86,1.277,-.03],[.84,1.25,.52],[.872,1.11,1.32],[1,1.096,1.83]]);
  path(carbon,.055,[[.87,1,-.77],[1.255,1.04,-.645],[1.385,1.123,-.72]]);
  loft(paint,[[-.835,1.41,1.134,.064,.029],[-.71,1.43,1.115,.159,.074],[-.565,1.41,1.1,.135,.047]],.65,s);
  path(ice,.023,[[.72,.66,-2.636],[1.131,.785,-2.364],[1.431,.857,-2.06]]);
  // Floating rear shoulder, light blade and vent
  loft(black,[[1.98,1.08,.726,.49,.19],[2.335,1.12,.73,.486,.215],[2.43,1.077,.795,.43,.115],[2.49,.95,.839,.245,.039]],.57,s)
  let tail=[[.12,.905,2.534],[.68,.916,2.504],[1.16,.95,2.46],[1.54,.998,2.337],[1.651,1.022,1.942]];
  path(black,.067,tail);path(lamp,.032,tail.map(([x,y,z])=>[x+.012,y,z+.046]));
  path(basic(0xff9284),.009,tail.map(([x,y,z])=>[x+.012,y+.004,z+.072]));
  brakes.push(glow(1.05*s,.96,2.56,1.52,.23,0xff1525,.54));
  path(paint,.032,[[.11,.979,2.534],[.76,1.002,2.486],[1.2,1.04,2.427],[1.58,1.073,2.243],[1.625,1.101,1.885]]);
  if(hero){
   for(let j=0;j<5;j++){
    let z=1.38+j*.105;
    path(carbon,.022,[[1.047,1.126-j*.013,z],[1.262,1.195-j*.011,z+.018],[1.454,1.151-j*.011,z+.022]]);
   }
   for(let j=0;j<4;j++)path(alloy,.012,[[.985,.62+j*.058,2.43],[1.295-j*.027,.61+j*.062,2.405],[1.42,.651+j*.051,2.374]]);
  }
  const X=.591*s,Y=.501;
  function cyl(m,r,r2,d,z){let a=mesh(new T.CylinderGeometry(r,r2,d,hero?48:18),m,X,Y,z);a.rotation.x=pi/2;return a}
  function ring(m,r,d,z){return mesh(new T.TorusGeometry(r,d,hero?10:5,hero?48:20),m,X,Y,z)}
  cyl(black,.372,.435,.346,2.381);ring(alloy,.357,.026,2.55);cyl(carbon,.312,.345,.115,2.559);ring(black,.301,.032,2.62);ring(aqua,.255,.029,2.637);ring(ice,.23,.012,2.645);cyl(black,.208,.208,.08,2.59);cyl(ice,.12,.169,.039,2.633);ring(aqua,.147,.019,2.662);
  if(hero){
   let rotor=new T.Group();body.add(rotor);rotor.position.set(X,Y,2.662);rings.push(rotor);
   for(let i=0;i<20;i++){let a=pi*i/10;let vane=mesh(new T.BoxGeometry(.012,.061,.035),alloy,Math.cos(a)*.189,Math.sin(a)*.189,0,rotor);vane.rotation.z=a+pi*.37}
  }
  jets.push(glow(X,Y,2.75,1.6,1.6,0x04eaff,.88));
  let plume=mesh(new T.ConeGeometry(.185,1,16,1,true),new T.MeshBasicMaterial({color:0x36efff,transparent:true,opacity:.32,depthWrite:false,blending:T.AdditiveBlending}),X,Y,2.83);plume.rotation.x=pi/2;jets.push(plume)
  for(let i=0;i<3;i++){let fin=box(carbon,s*(.092+i*.129),.187,2.355,.034,.261,.58);fin.rotation.x=.22;fin.rotation.z=-s*.18}
 }
 box(black,0,.76,2.483,.338,.138,.059);box(ice,0,.78,2.518,.149,.013,.008);
 if(hero){
  let c=document.createElement('canvas');c.width=256;c.height=100;let ctx=c.getContext('2d');ctx.fillStyle='#070b0e';ctx.fillRect(0,0,256,100);ctx.fillStyle='#e7eaeb';ctx.font='italic 900 78px sans-serif';ctx.textAlign='center';ctx.fillText('07',128,78);
  mesh(new T.PlaneGeometry(.31,.12),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}),0,.742,2.53)
 }
 if(kind===1){
  for(let s of [-1,1]){
   let blade=box(carbon,s*1.235,1.198,1.95,.063,.496,.47);blade.rotation.x=-.54;
   let fin=box(paint,s*1.57,1.432,2.038,.052,.25,.71);fin.rotation.x=-.12;
   line(aqua,.018,[[1.58*s,1.565,1.72],[1.58*s,1.58,2.08],[1.58*s,1.59,2.36]]);
   loft(paint,[[-2.15,1.42,.235,.12,.02],[-1.4,1.57,.196,.24,.05],[1.99,1.5,.205,.157,.068]],.6,s)
  }
  let spoiler=box(carbon,0,1.419,2.066,3.17,.063,.45);spoiler.rotation.x=-.155;
  box(paint,0,1.47,2.291,3.15,.048,.049);
  body.scale.set(.958,1,1.022)
 }else if(kind===2){
  for(let s of [-1,1]){
   loft(carbon,[[-2.24,1.43,.34,.06,.076],[-1,1.439,.466,.277,.28],[.95,1.462,.513,.367,.429],[2.43,1.345,.497,.315,.26]],.55,s)
   loft(paint,[[-2.02,1.503,.49,.118,.043],[.6,1.48,.652,.29,.238],[1.83,1.507,.88,.305,.44],[2.349,1.477,.946,.25,.207],[2.483,1.34,.9,.16,.12]],.57,s)
   for(let j=0;j<3;j++)box(lamp,s*1.349,.407+j*.089,2.48,.408,.031,.042);
   for(let j=0;j<5;j++)box(carbon,.89*s,.965+j*.066,1.72-j*.21,.48,.054,.13);
   box(alloy,1.59*s,.25,2.004,.088,.128,.735)
  }
  body.scale.y=1.07
 }
 const shade=(color,w,h,opacity,y,blend)=>{let o=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color,map:soft,transparent:true,opacity,depthWrite:false,blending:blend}),0,y,.27,root);o.rotation.x=-pi/2;return o}
 shade(0x001222,6.6,10.5,1,.026,T.NormalBlending);shade(0x010509,4.4,8,.95,.027,T.NormalBlending);shade(0x00fcff,5,6,.47,.03,T.AdditiveBlending).position.z=1.66;
 return {root,body,paint,animate(t,v,boost,brake,bank){
  body.position.y=.53+.071*Math.sin(3*t)+v*.00045;body.rotation.z=bank;body.rotation.x=(brake?-.051:boost?.055:.006)+.009*Math.sin(t*4);
  rings.forEach(o=>o.rotation.z=t*(3+v*.45));brakes.forEach(o=>o.material.opacity=brake?1.8:.58);
  jets.forEach((o,i)=>{if(i%2){let len=(boost?2.45:.08+v*.0055)*(1+.12*Math.sin(42*t));o.scale.y=len;o.position.z=2.66+len*.5}else{o.material.opacity=(boost?1.5:.72+v*.003)+.075*Math.cos(t*42)}})
 }}
}
