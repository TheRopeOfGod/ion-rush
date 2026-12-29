import * as T from './three.module.min.js';
const V=T.Vector3,pi=Math.PI;
import {tracks} from './series.js';
export let level,route,L,pads,tubes,jumps,reverse;
export const wrap=s=>((s%L)+L)%L;
export function tunnel(s){let d=wrap(s);return tubes.some(([a,b])=>d>=a&&d<b)}
export function setup(id=0,rev=false){
 level=tracks[id];reverse=rev;
 route=rev?new T.CatmullRomCurve3([level.curve.points[0],...level.curve.points.slice(1).reverse()],true,'catmullrom',.48):level.curve;
 route.arcLengthDivisions=3600;L=level.len;
 tubes=level.tubes.map(([a,b])=>rev?[(1-b)*L,(1-a)*L]:[a*L,b*L]).sort((a,b)=>a[0]-b[0]);
 pads=Array.from({length:10},(_,i)=>[L*(.04+i*.098),[2.3,-3,1,-1.7,3.8,-2,0,3,-3,2][(i+id)%10]]);
 jumps=[[.39,.853],[.1,.52,.9],[.285,.65],[.38,.67],[.29,.415,.64,.905],[.185,.39,.69,.923]][id].map(k=>L*(rev?1-k:k));
}
setup()
export function frame(s){
 let f=wrap(s)/L,p=route.getPointAt(f),dir=route.getTangentAt(f),r=new V(-dir.z,0,dir.x);
 return {p,dir,r,yaw:Math.atan2(-dir.x,-dir.z),at:(x=0,h=0,z=0)=>p.clone().addScaledVector(r,x).addScaledVector(dir,z).setY(h)}
}
export function curvature(s,delta=12){
 let a=frame(s-delta).dir,b=frame(s+delta).dir;
 return (a.x*b.z-a.z*b.x)/(2*delta)
}
let seed=13419;const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function texture(w,h,paint){let c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function noise(x,w,h){
 let d=x.createImageData(w,h);
 for(let i=0;i<d.data.length;i+=4){let a=rng()*150+70;d.data[i]=d.data[i+1]=d.data[i+2]=a;d.data[i+3]=255}
 x.putImageData(d,0,0);
 for(let j=0;j<3200;j++){x.fillStyle=rng()>.5?'#161c1f63':'#d5e0dc66';x.fillRect(rng()*w,rng()*h,1+rng()*4,rng()*2)}
 for(let j=0;j<36;j++){let a=rng()*w,b=rng()*h;x.beginPath();x.moveTo(a,b);for(let z=0;z<33;z++)x.lineTo(a+=rng()*16-6,b+=rng()*11-5);x.lineWidth=rng()*2;x.strokeStyle='#11151b96';x.stroke()}
}
function road(scene,rt){
 let p=[],u=[],ix=[],N=Math.ceil(L/2.5);
 for(let i=0;i<=N;i++){let f=frame(L*i/N);for(let x of [-9,9]){p.push(...f.at(x).toArray());u.push(x,L*i/N)}let k=i*2;if(i<N)ix.push(k,k+1,k+2,k+1,k+3,k+2)}
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(u,2));geo.setIndex(ix);
 let grit=texture(1024,1024,noise);grit.wrapS=grit.wrapT=T.RepeatWrapping;grit.colorSpace=T.NoColorSpace;
 let mat=new T.ShaderMaterial({uniforms:{tMirror:{value:rt.texture},grit:{value:grit}},vertexShader:`
 varying vec2 v; varying vec4 clip; varying vec3 pos;
 void main(){v=uv;pos=position;clip=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=clip;}`,
 fragmentShader:`
 varying vec2 v;varying vec4 clip;varying vec3 pos;
 uniform sampler2D tMirror;uniform sampler2D grit;
 float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
 void main(){
 float x=abs(v.x),z=v.y,d=distance(pos,cameraPosition);
 float g=texture2D(grit,v/12.).r;
 float a=n(v*.32)*.49+n(v*1.6)*.25+n(v*6.)*.14+n(v*18.)*.07+.05*g;
 float wet=smoothstep(.42,.64,a);
 vec3 base=vec3(.17,.18,.18)*(.28+1.1*g+.46*a);
 float joint=1.-smoothstep(.0,.04,min(abs(mod(z,5.)-2.5),abs(x-5.7)));
 base*=1.-joint*.42;
 base=mix(base,vec3(.82,.83,.68),step(abs(x-6.28),.082)+step(abs(x-2.48),.053)*step(mod(z,11.),3.8));
 base=mix(base,vec3(1.,.51,.055),step(abs(x-6.68),.077));
 base=mix(base,vec3(.09,.17,.025),smoothstep(6.7,8.,x+1.8*(a-.5)));
 if(z<1.6)base=mix(vec3(.021),vec3(.82),mod(floor(v.x*2.5)+floor(z*2.5),2.));
 float tree=smoothstep(.42,.57,n(v*.25)*.61+n(v*1.55)*.21+n(v*5.7)*.18+.16*(x/8.-.6));
 float shade=.29+.71*tree;
 float inside=0.;
 ${tubes.map(([lo,hi])=>'inside+=smoothstep('+ (lo-7).toFixed(2)+','+lo.toFixed(2)+',z)*(1.-smoothstep('+hi.toFixed(2)+','+(hi+7).toFixed(2)+',z));').join('\n')}
 
 shade*=.44+.56*smoothstep(.17,.25,abs(mod(z+v.x*.46,28.)-1.6));
 shade*=.76+.24*smoothstep(.02,.07,abs(mod(z+v.x*.46,28.)-3.1));
 base*=vec3(.77,.91,1.)*shade+vec3(.23,.095,0.)*tree;
 base*=mix(vec3(${['1.','1.,.72,.5','.14,.13,.29','1.2,1.4,1.6','1.,.62,.42','.17,.19,.32'][level.id]}),vec3(.11,.14,.26),inside);
 wet=max(wet,inside*.75);
 vec2 st=clip.xy/clip.w*.5+.5;st.x=1.-st.x;
 vec2 warp=vec2(g-.5,n(v*8.)-.5)*vec2(.008,.04)*(1.1-wet*.86);
 vec3 refl=texture2D(tMirror,clamp(st+warp,.001,.999)).rgb;
 float fres=pow(1.-clamp(cameraPosition.y/d,0.,1.),3.);
 vec3 col=mix(base,refl*vec3(.8,.92,1.),(.12+.59*wet)*(.48+.52*fres));
 col=mix(col,vec3(${new T.Color(level.fog).toArray().map(n=>n.toFixed(3)).join(",")}),smoothstep(55.,218.,d)*.8);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`});
 let o=new T.Mesh(geo,mat);scene.add(o);return o
}
export function build(scene,rt,grove){
 seed=13419;
 const track=road(scene,rt),groups=new Map(),tmp=new T.Object3D();
 const plain=new T.MeshLambertMaterial(),unlit=new T.MeshBasicMaterial(),box=new T.BoxGeometry(),plane=new T.PlaneGeometry(),up=new V(0,1,0);
 let tex=texture(512,512,noise);tex.wrapS=tex.wrapT=T.RepeatWrapping;
 const concrete=new T.MeshLambertMaterial({map:tex,color:0xffffff});
 const mat=(map,alpha=false)=>new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:alpha?.43:0});
 function leaf(x,y,w,h){let t=grove.clone();t.offset.set(x,1-y-h);t.repeat.set(w,h);t.needsUpdate=true;return mat(t,true)}
 const tree=[leaf(.002,.001,.477,.523),leaf(.49,.04,.51,.475)],bush=leaf(.003,.533,.485,.464),ivy=leaf(.502,.53,.497,.465)
 function instance(m,g,pos,w,h,d,yaw=0,c=0xffffff,angle=0){
  if(!groups.has(m))groups.set(m,{g,items:[]});tmp.position.copy(pos);tmp.scale.set(w,h,d);
  if(typeof yaw==='number')tmp.rotation.set(0,yaw,angle,'YXZ');else tmp.quaternion.copy(yaw);
  tmp.updateMatrix();groups.get(m).items.push([tmp.matrix.clone(),new T.Color(c),pos])
 }
 function block(f,x,y,z,w,h,d,c,m=plain,angle=0){instance(m,box,f.at(x,y,z),w,h,d,f.yaw,c,angle)}
 function card(m,pos,w,h,yaw,c){instance(m,plane,pos,w,h,1,yaw,c)}
 function beam(p,q,r,c,m=plain){let v=q.clone().sub(p);instance(m,box,p.clone().lerp(q,.5),r,v.length(),r,new T.Quaternion().setFromUnitVectors(up,v.normalize()),c)}
 const sign=mat(texture(1024,256,(x,w,h)=>{
  x.fillStyle='#eeeedd';x.fillRect(0,0,w,h);x.strokeStyle='#263438';x.lineWidth=16;x.strokeRect(0,0,w,h);
  x.textAlign='center';x.fillStyle='#142331';x.font='bold 92px sans-serif';x.fillText('高 円 寺',512,102);x.font='bold 43px sans-serif';x.fillText('KŌENJI',512,234);x.fillStyle='#15734e';x.fillRect(6,130,1010,44);x.fillStyle='#252f37';x.fillText('Nakano',156,232);x.fillText('Asagaya',853,232);x.font='bold 45px sans-serif';x.fillText('JC 07',126,88)
 }));
 const gate=mat(texture(1024,128,(x,w,h)=>{x.fillStyle='#0a171f';x.fillRect(0,0,w,h);x.fillStyle='#d5fe36';x.textAlign='center';x.font='italic 1000 91px sans-serif';x.fillText('ION  RUSH',512,98);for(let a of [4,836])for(let i=0;i<6;i++)for(let j=0;j<4;j++)if((i+j)%2)x.fillRect(a+i*31,2+j*31,31,31)}))
 const arrow=mat(texture(256,128,(x,w,h)=>{x.fillStyle='#141e25';x.fillRect(0,0,w,h);x.strokeStyle='#d6ff37';x.lineWidth=24;for(let i=0;i<3;i++){x.beginPath();x.moveTo(20+i*78,10);x.lineTo(68+i*78,64);x.lineTo(20+i*78,118);x.stroke()}}));
 const tower=mat(texture(512,1024,(x,w,h)=>{x.fillStyle='#526c7c';x.fillRect(0,0,w,h);for(let i=0;i<16;i++)for(let j=0;j<34;j++){x.fillStyle='rgba(190,222,239,'+rng()*.59+')';x.fillRect(i*32,j*30,29,25);x.fillStyle='#c8c9bc';x.fillRect(i*32,j*30,32,4);if(i%5==1)x.fillRect(i*32,j*30,6,30)}}))
 const id=level.id,night=id===2||id===5,accent=level.accent;
 const metal=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
 const outline=[[-8.75,-.2],[-8.75,2.1],[-8.75,5.25],[-7.38,7.24],[-4.7,8.48],[0,8.8],[4.7,8.48],[7.38,7.24],[8.75,5.25],[8.75,2.1],[8.75,-.2]];
 for(const [a,b] of tubes){
  let count=Math.ceil((b-a)/6),dd=(b-a)/count,vertices=[],rgb=[];
  for(let j=0;j<=count;j++){
   const f=frame(a+dd*j),q=frame(a+dd*(j+1)),end=j===0||j===count;
   for(let k=0;k<10;k++){
    let [x,y]=outline[k],[X,Y]=outline[k+1],A=f.at(x,y),B=f.at(X,Y),C=q.at(X,Y),D=q.at(x,y);
    let tint=new T.Color(accent),c=new T.Color([0x282e3d,0x151b29,0x343b4f,0x1e2336,0x20273a,0x20273a,0x1e2336,0x343b4f,0x151b29,0x282e3d][k]).lerp(tint,.015);
    if(!end||j===0){
     for(let v of [A,B,C,A,C,D]){vertices.push(...v.toArray());rgb.push(...c.clone().multiplyScalar(v===B||v===A?1.7:.6).toArray())}
     if(k!==0&&k!==9)beam(A,D,.11,0x4f5970,unlit);
     if([1,3,7,9].includes(k)){
      let r=Math.sign(x),ox=x-.16*r;
      beam(f.at(ox,y-.08),q.at(ox,y-.08),.125,k===1||k===9?accent:0xb6f8ff,unlit);
      beam(f.at(ox,y-.34),q.at(ox,y-.34),.043,accent,unlit)
     }
    }
    beam(A,B,end?.83:.22,end?0x35415c:0x101522,unlit);
    if(end||j%4===0)beam(f.at(x*.952,y*.955),f.at(X*.952,Y*.955),end?.21:.082,j%8===0?0xabfaff:accent,unlit)
   }
   if(j<count){
    for(let side of [-1,1]){
     block(f,side*3.48,8.19,1.96,.28,.13,3.8,0xecffff,unlit);
     block(f,side*8.46,3.68,1.12,.15,1.94,.39,0x425676,unlit);
     if(j%3===0)block(f,side*8.34,3.68,1.12,.08,1.83,.21,accent,unlit)
    }
   }
  }
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));scene.add(new T.Mesh(g,metal))
 }
 const city=mat(texture(256,512,(q,w,h)=>{
  q.fillStyle='#0a0c21';q.fillRect(0,0,w,h);
  for(let u=0;u<16;u++)for(let v=0;v<32;v++){q.fillStyle=['#121830','#18244c','#112246','#314788','#ffd19b','#95cbff','#51acde'][Math.floor(rng()**2*7)];q.fillRect(u*16,v*16,13,9)}
  q.fillStyle='#080d26';for(let i=0;i<5;i++)q.fillRect(i*64,0,3,512)
 }));
 const panel=mat(texture(512,256,(x,w,h)=>{
  x.fillStyle='#180b30';x.fillRect(0,0,w,h);x.fillStyle='#ef3699';for(let i=0;i<60;i++)x.fillRect(0,i*5,w,2);
  x.fillStyle='#fff';x.textAlign='center';x.font='bold italic 95px sans-serif';x.fillText('電 光',256,132);x.font='italic 900 48px sans-serif';x.fillText('ION  /  2126',256,210)
 }));
 const cliff=new T.MeshStandardMaterial({flatShading:true,roughness:.94});
 const rock=new T.DodecahedronGeometry(1,0);
 const pine=new T.MeshLambertMaterial({flatShading:true}),cone=new T.ConeGeometry(1,1,7);
 function biome(i,s,f,next,side,D){
  let l=side,alt=i%3,neon=(i+side)%3===0?0x39e6fd:accent;
  if(id===1){
   if(i%5===0){
    block(f,l*10,8,0,1.36,26,1.64,0xd66a48);
    block(f,l*10,21.3,0,1.4,.15,1.7,0xff4841,unlit);
    if(l===1)block(f,0,17.4,0,20,.89,1.32,0xc66a51);
    for(let k=-4;k<=4;k++)if(k)beam(f.at(l*10,20.8),frame(s+15*k).at(l*9.3,.5),.107,0xffc7a6)
   }
   beam(f.at(l*9.45,0),next.at(l*9.45,0),.88,0x81382a);
  }else if(id===2){
   let w=12+rng()*11,h=17+rng()*62,X=l*(w*.6+14+rng()*13);
   if(i%6!==0){
    block(f,X,h/2-5,0,w,h,17,0xffffff,city);
    block(f,X-l*w*.502,h/2-5,7,.13,h,.33,neon,unlit);
    block(f,X,h-5,0,w+.1,.32,17.1,neon,unlit)
   }
   if(i%4===0)card(panel,f.at(l*14.3,7),11,5.5,f.yaw-l*.86);
   block(f,l*9.3,3.2,0,.18,6.6,.18,0x202235);
   block(f,l*8.3,6.52,0,2.27,.134,.24,neon,unlit);
  }else if(id===3){
   for(let j=0;j<6;j++){
    let k=frame(s+j*D/6),a=side*(11+rng()*6),h=1+rng()*2;
    instance(cliff,rock,k.at(a,.12),2.33,h,3.4,k.yaw,0xccdeea)
    if(i%4!==0&&rng()<.54){
     a=side*(17+rng()*12);let size=5+rng()*10;
     for(let z=0;z<4;z++)instance(pine,cone,k.at(a,size*(.21+z*.177)),size*(.239-z*.04),size*.55,size*(.239-z*.04),f.yaw,z%2?0xe0f3ff:0x346071);
    }
   }
  }else if(id===4){
   for(let k=0;k<5;k++){
    let X=side*(13+rng()*5),r=2+rng()*2;
    instance(cliff,rock,frame(s+k*.2*D).at(X,0),r,r*rng()*1.7,r*1.52,rng()*pi,0xbf6436)
   }
   if(i%5!==0){
    let h=8+rng()*28,X=side*(23+rng()*10);
    for(let k=0;k<4;k++)instance(cliff,rock,f.at(X,h*k*.206),10-k*.71,h*.32,12-k,1+k*.11,[0x944326,0xa9512f,0xb65a31,0xc87842][k])
   }
  }else if(id===5){
   if(i%2===0)for(let k=0;k<10;k++){
    let [x,y]=outline[k],[X,Y]=outline[k+1];
    beam(f.at(x*1.26,y*1.26),f.at(X*1.26,Y*1.26),.65,0x29365e,unlit);
    beam(f.at(x*1.212,y*1.212),f.at(X*1.212,Y*1.212),.11,neon,unlit)
   }
   let a=l*(27+rng()*53),h=rng()*34+8;
   block(f,a,h*.21,3,9,h,8,0x13182c);block(f,a,h*.71,3,9.3,.32,8.3,neon,unlit);
   for(let k=0;k<5;k++)instance(cliff,rock,f.at(l*(39+rng()*68),rng()*66-9),2.3,1.8,3.6,rng()*pi,0x636477)
  }
  if(i%2===0){
   block(f,side*8.48,1.96,0,.25,3.93,.3,0x38435a);
   block(f,side*8.39,2.98,0,.27,2.27,.25,neon,unlit);
  }
 }
 const n=Math.ceil(L/28),D=L/n;
 for(let i=0;i<n;i++){
  const s=i*D,f=frame(s),next=frame(s+D),bend=curvature(s),covered=tunnel(s)||tunnel(s+D*.5)||tunnel(s+D),station=!id&&!covered&&(i<5||i>=n-2||i===26||i===27),open=!!id||covered||i>11&&i<21||i>=39&&i<=45;
  for(let side of [-1,1]){
   const edge=side*8.15
   for(let j=0;j<5;j++){
    let a=frame(s+j*D/5),b=frame(s+(j+1)*D/5);
    for(let [y,r,c,m] of [[.22,.58,0xb4b5ac,concrete],[.77,.16,0x69767b,plain],[.86,.049,id?accent:0xb8fcfb,unlit]])beam(a.at(edge,y),b.at(edge,y),r,c,m);
    block(a,edge,.57,0,.24,.89,.24,0x444d4b);block(a,edge,.97,0,.18,.12,.19,0xe7ff53,unlit);
    if(i!==0&&Math.abs(bend)>.006&&bend*side<0&&j%2===0)card(arrow,a.at(edge,1.58),side<0?2.45:-2.45,1.17,a.yaw-side*.69);
    if(id||covered)continue;
    for(let h=0;h<2;h++){
     let w=2+rng()*4;card(bush,a.at(side*(8.7+rng()*2),.19+w*.114,rng()*5),w,.44*w,rng()*pi,0xcedbc5);
    }
    if(rng()<.72)card(bush,a.at(side*(7.61+rng()*.52),.14,rng()*3),.65+rng()*1.7,.3+rng()*.57,a.yaw+.8);
   }
   if(covered)continue;
   if(id){biome(i,s,f,next,side,D);continue}
   for(let j=0;j<6;j++){
    let w=9+rng()*15,xx=side*(11+w*.24+rng()*13),k=j/6*D;
    if(station&&side===1)xx+=10;
    if(open&&side===1)xx+=17;
    let pos=frame(s+k).at(xx,w*.48-1);
    let col=[0xf2f9ed,0xd4e7d8,0xacbdad,0xffffff][j%4];
    card(tree[0],pos,w,w,rng()*pi,col);card(tree[0],pos,w,w,f.yaw+.45,col);
    card(bush,frame(s+k).at(xx,1.08),11.7,6.2,f.yaw+.51,0x93af92);
    card(bush,frame(s+k).at(xx,1.08),10.7,5.3,f.yaw-1.11,0x91ab88);
   }
   if((open||i%4===0)&&side===1){
    let h=24+rng()*65,w=14+rng()*14,x=48+rng()*23;
    block(f,x,h/2-3,0,w,h,w,0xffffff,tower);block(f,x,h-3,0,w+.3,1,w+.4,0xcccfc8);block(f,x,h,0,w*.5,5,w*.54,0x8b9b9f);
   }
   if(!open||side<0){
    block(f,side*8.8,4.76,0,.32,9.52,.38,0x657277);
    block(f,side*8.8,1.32,0,.68,2.64,.72,0xaaa799,concrete);
    beam(f.at(side*8.67,6),f.at(side*6,8.35),.152,0x788589);
    for(let j=0;j<3;j++){
     let x=side*(7.8-j*.66);beam(f.at(x,8.11+j*.24),next.at(x,8.11+j*.24),.036,0x161e23);
     if(j===0)beam(f.at(x,8),next.at(x,8),.115,0x475357)
    }
   }
  }
  if(!open){
   for(let h of [8.35,9.25])block(f,0,h,0,18.3,.16,.27,0x7d8c92);
   for(let j=0;j<14;j++)beam(f.at(-8.8+1.26*j,j%2?8.35:9.25),f.at(-8.8+1.26*(j+1),j%2?9.25:8.35),.11,0x667074);
   for(let j=0;j<3;j++)card(ivy,f.at((rng()-.5)*15,7.99,.23),1+rng()*3,1+rng()*2,f.yaw);
  }
  if(station){
   block(f,11.44,.38,9,6.6,1.1,31,0xc0c1ae,concrete);
   block(f,11,6.6,10,9,.36,31,0x879293);block(f,7,6.7,10,.26,.56,31,0xb3b4a1);
   for(let j=0;j<6;j++){
    beam(f.at(10.3,4.4,j*5),f.at(8,6.26,j*5),.145,0x4d5754);
    block(f,13.55,3.65,j*5-2.27,.28,5.5,.11,0x444c4a);
    block(f,13.54,4.12,j*5,.08,.28,5,0x94a9ae);
    block(f,13.43,3.21,j*5,.11,2.4,.08,0x7d867f);
    block(f,8.86,.98,j*5,.37,.025,5,0xe6b845);
    block(f,10.3,3.8,j*5,.26,6,.24,0x687372);block(f,10.3,6.27,j*5,7.8,.26,.18,0x596168);
    block(f,14.7,3.65,j*5,1.8,5.4,4.95,0xc4d2cc);
    block(f,13.71,3.16,j*5,.28,2.51,4.09,0x243b46);
    block(f,13.68,1.67,j*5,.36,.33,5,0x298670);
    card(ivy,f.at(6.78,6.18,j*5),3+rng()*3,1+rng()*2,f.yaw-pi/2);
   }
   if(i%2===0)card(sign,f.at(8.15,4.77,3),5.7,1.46,f.yaw-.83);
   if(i%2===0)block(f,8.27,5.98,3,.072,1,.072,0x465754)
  }
  if(i===0||(!id&&!covered&&(i===29||i===49))){
   block(f,0,6.51,5,17,.47,.47,0x233440);card(i===0?gate:sign,f.at(0,6.25,4.72),i===0?12:7,1.62,f.yaw);
   for(let k of [-1,1])block(f,7.9*k,3.2,5,.28,6.4,.51,0x242b2e)
  }
 }
 for(let [s,x] of pads)for(let j=0;j<5;j++){
  let f=frame(s-4+j*2);
  for(let side of [-1,1]){let a=f.at(x+side*1.75,.026),b=f.at(x,.026,1.08);beam(a,b,.136,0x21f7fa,unlit);beam(a.clone().setY(.023).addScaledVector(f.dir,-.22),b.clone().setY(.023).addScaledVector(f.dir,-.22),.14,0xeeffff,unlit)}
 }
 for(const s of jumps){
  for(let j=0;j<6;j++){
   let f=frame(s-9+j*1.5);
   for(let l of [-1,1]){
    beam(f.at(l*2.85,.04),f.at(l*2.85,.04,1.55),.14,0xffac20,unlit);
    beam(f.at(l*2.68,.04),f.at(0,.04,1.4),.185,0xffbf22,unlit)
   }
  }
 }
 const ground=new T.Mesh(new T.PlaneGeometry(2000,2000),new T.MeshLambertMaterial({color:[0x263e23,0x624560,0x11112a,0xc2e8ff,0xa64a26,0x070b17][id]}));ground.rotation.x=-pi/2;ground.position.y=id===2?-24:-.12;if(id!==1&&id!==5)scene.add(ground);
 const objects=[];
 for(let [m,{g,items}] of groups){
  let batches=new Map();
  for(let item of items){let p=item[2],id=Math.floor(p.x/110)+','+Math.floor(p.z/110);if(!batches.has(id))batches.set(id,[]);batches.get(id).push(item)}
  for(let batch of batches.values()){
   const obj=new T.InstancedMesh(g,m,batch.length);batch.forEach(([mx,c],i)=>{obj.setMatrixAt(i,mx);obj.setColorAt(i,c)});obj.computeBoundingSphere();scene.add(obj);objects.push(obj)
  }
 }
 let pts=[];for(let i=0;i<(id?0:3700);i++){let a=frame(rng()*L);pts.push(a.at(rng()*18-9,rng()**2*9+.09))}const dust=new T.Points(new T.BufferGeometry().setFromPoints(pts),new T.PointsMaterial({color:0xeefe91,size:.052,transparent:true,opacity:.76}));scene.add(dust);
 return {track,update(p,t){for(let o of objects)o.visible=o.boundingSphere.center.distanceTo(p)<180+o.boundingSphere.radius;dust.position.set(.4*Math.sin(t),.075*Math.sin(2*t),.6*Math.cos(.6*t))}}
}
