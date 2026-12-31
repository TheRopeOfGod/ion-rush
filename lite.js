import {frame,wrap,L,pads,curvature,level,tunnel,jumps} from './track.js';
export async function lightweight(canvas,sky,trees){
 const id=level.id,accent="#"+level.accent.toString(16).padStart(6,"0");
 const x=canvas.getContext('2d',{alpha:false}),cars=await Promise.all([0,1,2,3,4,5].map(async i=>{let img=new Image();img.src='jet'+i+'.webp';try{await img.decode();return img}catch{const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d');g.fillStyle=['#a6c8d6','#d4fc36','#e9a14b','#8bb7e9','#d8dce2','#b98ae5'][i];g.beginPath();g.moveTo(20,88);g.lineTo(45,40);g.lineTo(90,22);g.lineTo(166,22);g.lineTo(211,40);g.lineTo(236,88);g.lineTo(206,108);g.lineTo(50,108);g.closePath();g.fill();g.fillStyle='#182a39';g.fillRect(66,42,124,32);g.fillStyle='#ff5444';g.fillRect(32,85,58,8);g.fillRect(166,85,58,8);return c}}));
 const c=document.createElement('canvas'),q=c.getContext('2d');c.width=c.height=768;
 let im=q.createImageData(768,768);
 for(let i=0;i<im.data.length;i+=4){let a=90+Math.random()*65;im.data.set([a*.85,a*.97,a,255],i)}
 q.putImageData(im,0,0);
 for(let i=0;i<4600;i++){
  q.fillStyle=i%2?'#23343612':'#101b271f';q.beginPath();q.ellipse(Math.random()*768,Math.random()*768,Math.random()*17,Math.random()*7,0,0,Math.PI*2);q.fill()
 }
 const road=x.createPattern(c,'repeat'),layer=document.createElement('canvas'),b=layer.getContext('2d');
 let res=1;function resize(){let scale=Math.min(1,1120/innerWidth,640/innerHeight,Math.sqrt(635000/(innerWidth*innerHeight)))*res;canvas.width=layer.width=Math.floor(innerWidth*scale);canvas.height=layer.height=Math.floor(innerHeight*scale)}
 resize();
 return function paint(car,bots,cam,t,steer,using,ghost,quality=1){
 if(res!==quality){res=quality;resize()}
 if(canvas.dataset.size!==innerWidth+'-'+innerHeight){resize();canvas.dataset.size=innerWidth+'-'+innerHeight}
 const W=canvas.width,H=canvas.height,portrait=W/H<1,dist=cam===2?-.4:cam===1?6.55:9.55,back=dist+(portrait&&cam!==2?5:0),eye=cam===2?1.84:cam===1?2.36:3.58;
 let focal=H*(portrait?.72:.94)*(1-car.v*.00082-(using?.055:0)),hor=H*(cam===2?.445:.325);
 let base=car.s-back,from=frame(base),yaw=from.yaw,offset=car.x*(cam===2?1:.92);
 let sw=H*4.25,dx=-sw*((.5-yaw/(2*Math.PI)+1)%1)+W*.5;
 for(let j=-1;j<=1;j++)if(dx+j*sw<W&&dx+(j+1)*sw>0)b.drawImage(sky,dx+j*sw,hor-sw*.25,sw,sw*.5);
 b.fillStyle=['#283e29','#442c40','#191226','#c9e7ff','#ad5536','#11092b'][id];if(![1,5].includes(id))b.fillRect(0,hor+H*.09,W,H);
 let cache=new Map();
 const pt=(z,l=0,y=0)=>{let r=cache.get(z);if(r==null){r=frame(base+z).p.sub(from.p).dot(from.r);cache.set(z,r)}let scale=focal/z;return [W*.5+(r+l-offset)*scale,hor+scale*(eye+car.air*.52-y),scale]};
 function poly(col,...p){b.fillStyle=col;b.beginPath();for(let [x,y] of p)b.lineTo(x,y);b.closePath();b.fill()}
 function stroke(col,w,...p){b.lineWidth=Math.max(.56,w);b.strokeStyle=col;b.beginPath();for(let [x,y] of p)b.lineTo(x,y);b.stroke()}
 function leaf(type,x,y,w,h){let [u,v,s,r]=[[0,.003,.48,.519],[.002,.53,.49,.466],[.51,.525,.48,.46]][type];b.drawImage(trees,trees.width*u,trees.height*v,trees.width*s,trees.height*r,x-w*.5,y-h,w,h)}
 let step=L/252,ahead=step-(wrap(base)%step);
 let stages=[];
 for(let z=ahead;z<169;z+=step)if(z>1.8)stages.push(z);
 for(let i=stages.length-1;i>=0;i--){
  let z=stages[i],n=Math.round(wrap(base+z)/step)%252,s=focal/z,f=pt(z),far=z+step,station=n<18||n>243||n>=92&&n<101;
  b.globalAlpha=1-Math.min(.85,(z/177)**2);
  if(tunnel(base+z+step*.5)){
   const arc=[[-8.75,0],[-8.75,2.1],[-8.75,5.25],[-7.38,7.24],[-4.7,8.48],[0,8.8],[4.7,8.48],[7.38,7.24],[8.75,5.25],[8.75,2.1],[8.75,0]];
   b.globalAlpha=1;
   let near=i===0?.8:z;
   for(let j=0;j<10;j++){
    let [l,y]=arc[j],[r,h]=arc[j+1],A=pt(near,l,y),B=pt(near,r,h),C=pt(far,r,h),D=pt(far,l,y);
    poly(['#212538','#141629','#373755','#252842','#161e31'][Math.min(j,9-j)],A,B,C,D);
    stroke(n%3===0?accent:'#070d20',.125*s,A,B);
    if([1,3,7,9].includes(j))stroke(j===1||j===9?accent:'#9bfaff',.105*s,A,D);
   }
   for(let l of [-1,1])stroke('#e2ffff',.28*s,pt(z,l*3.3,8.25),pt(z+step*.66,l*3.3,8.25))
   continue
  }
  if(id){
   for(let l of [-1,1]){
    let [a,y]=pt(z,l*10),[a2,y2]=pt(far,l*10);
    if(id===1){
     let top=pt(z,l*10,20);if(n%18===0){stroke('#c86a3b',1.18*s,[a,y],top);stroke('#c86a3b',.85*s,top,pt(z,-l*10,20));for(let k=1;k<7;k++)stroke('#ffe2bb',.077*s,top,pt(z+k*10,l*9))}
    }else if(id===2||id===5){
     let cityH=28+19*Math.sin(n*7.7+l);
     if(n%3===0){
      let [u,v]=pt(z,l*21,cityH);
      b.fillStyle='#11132b';b.fillRect(u-6*s,v,12*s,cityH*s+H*.13);
      if(id===2){for(let h=2;h<cityH;h+=1.3)for(let k=0;k<8;k++){b.fillStyle=Math.sin(h*21+k*35+n)>.33?'#579acb':'#1c2a52';b.fillRect(u+(-5.4+k*1.38)*s,v+h*s,.87*s,.55*s)}}
      b.fillStyle=n%2?'#18eaff':accent;b.fillRect(u-6*s,v,12*s,.22*s);b.fillRect(u-l*5.82*s,v,.23*s,cityH*s)
     }
     if(id===5&&n%7===0)stroke(accent,.24*s,[a,y],pt(z,l*10,5),pt(z,l*6,10),pt(z,-l*6,10));
    }else if(id===3){
     let q=pt(z,l*14),h=8+Math.sin(n*17)*3;
     if(n%4!==0)for(let j=0;j<4;j++){let w=(3-.62*j)*s;poly(j%2?'#eef9ff':'#385967',[q[0]-w,q[1]-j*h*.2*s],[q[0]+w,q[1]-j*h*.2*s],[q[0],q[1]-(.55+j*.2)*h*s])}
     poly('#e3f2ff',[a,y+2*s],[a-l*s,y],[a+3*l*s,y-1.6*s],[a+l*6*s,y+2*s])
    }else{
     let k=6+Math.sin(n*4.77)*5;
     if(n%4!==0){let [u,v]=pt(z,l*16);poly('#934626',[a,y+2*s],[u-l*s,v-k*s],[u+5*l*s,v-1.3*k*s],[u+9*l*s,v+2*s]);poly('#bc6137',[u,v-k*s],[u+l*4*s,v-k*s*1.28],[u+2*l*s,v],[a,y])}
    }
    if(n%4===0)stroke(accent,.174*s,[a,y],pt(z,l*10,3.8));
   }
   if(n!==0)continue;
  }
  if(!id)for(let side of [-1,1]){
   let [X,Y]=pt(z,side*(12.5+Math.sin(n*13)*2)),w=13+Math.sin(n*2.7)*3.1;
   leaf(0,X,Y,w*s,w*s);leaf(1,X,Y+1.5*s,11*s,7*s);
   if(side===1&&station){
    poly('#27373b',pt(z,12),pt(z,12,6.2),pt(far,12,6.2),pt(far,12));
    poly('#82887f',pt(z,12,6.18),pt(z,7.36,6.18),pt(far,7.36,6.18),pt(far,12,6.18));
    poly('#152123',pt(z,7.36,6.18),pt(z,7.36,6.42),pt(far,7.36,6.42),pt(far,7.36,6.18));
    poly('#93a4a8',pt(z,12,4),pt(z,12,5.9),pt(far,12,5.9),pt(far,12,4));
    poly('#23785c',pt(z,12,1),pt(z,12,1.35),pt(far,12,1.35),pt(far,12,1));
    stroke('#43504b',s*.27,pt(z,9),pt(z,9,6.18));
    if(n%2===0)leaf(2,pt(z,7.45)[0],pt(z,7,4.59)[1],3.24*s,1.96*s)
   }
   let m=pt(z,9.3*side);leaf(1,m[0],m[1]+s,6.23*s,3.8*s);
   for(let j=0;j<2;j++)stroke('#192929',s*.026,pt(z,side*(7-j),8.1),pt(far,side*(7-j),8.1));
   if(n%4===0)stroke('#354341',.227*s,pt(z,side*8.6),pt(z,side*8.6,8.85));
  }
  if(n%4===0){
   for(let h of [8,8.8])stroke('#4b5651',s*.15,pt(z,-8.6,h),pt(z,8.6,h));
   for(let j=-8;j<8;j++)stroke('#52605e',s*.096,pt(z,j,j%2?8:8.8),pt(z,j+1,j%2?8.8:8));
   if(n%12===0){
    let [a,h]=pt(z+4,0,6.4);s=focal/(z+4);stroke("#2b3937",.06*s,[a-3*s,h],[a-3*s,pt(z+4,0,8.6)[1]]);stroke("#2b3937",.06*s,[a+3*s,h],[a+3*s,pt(z+4,0,8.6)[1]]);b.fillStyle=n===0?'#0c1820':'#eeeee1';b.fillRect(a-4.2*s,h-s,8.4*s,1.82*s);b.fillStyle=n===0?'#d4fc36':'#18312e';b.font='italic 900 '+s*.94+'px sans-serif';b.textAlign='center';b.fillText(n===0?'ION RUSH':'KŌENJI',a,h+.2*s);b.fillStyle='#27745a';b.fillRect(a-4.2*s,h+.4*s,8.4*s,.2*s)
   }
  }
 }
 b.globalAlpha=1;
 x.drawImage(layer,0,0);
 x.save();x.beginPath();
 for(let side of [-1,1])for(let i=0;i<100;i++){let p=pt(side===1?1.7+i*1.7:170-i*1.7,side*8.2);x.lineTo(p[0],p[1])}
 x.clip();x.fillStyle=road;x.translate(0,car.s*17%768);x.fillRect(0,-768,W,H+768);x.translate(0,-(car.s*17%768));
 x.translate(0,hor*3.18);x.scale(1,-2.18);x.globalAlpha=.41;x.drawImage(layer,0,0);
 if(tunnel(base+10)||id===2||id===5){x.fillStyle='#10123477';x.fillRect(0,-H,W,H*3)}
 x.restore();
 b.clearRect(0,0,W,H);
 for(let j=stages.length-1;j>=-1;j--){
  let z=j<0?1.8:stages[j],z2=j<0?stages[0]:z+step,s=focal/z,idx=Math.round(wrap(base+z)/step)%252;
  if(j>=0){
   poly('#06152a43',pt(z,-8),pt(z+.5,-8),pt(z+3,8),pt(z+2.55,8));
   if(idx===0)for(let k=-16;k<16;k++)for(let m=0;m<3;m++)poly((k+m)%2?'#111a22bb':'#efefedcc',pt(z+m*.5,k*.5),pt(z+m*.5,k*.5+.5),pt(z+m*.5+.5,k*.5+.5),pt(z+m*.5+.5,k*.5));
  }
  for(let side of [-1,1]){
   let l=side*8;
   poly('#515c54',pt(z,l),pt(z,l,.52),pt(z2,l,.52),pt(z2,l));
   poly('#c1cec8',pt(z,l,.48),pt(z,l,.55),pt(z2,l,.55),pt(z2,l,.48));poly('#243231',pt(z,l,.72),pt(z,l,.88),pt(z2,l,.88),pt(z2,l,.72));
   stroke('#f9ff48',s*.105,pt(z,l,.59),pt(z,l,.97));poly('#c9c7ae',pt(z,6.6*side),pt(z,6.68*side),pt(z2,6.68*side),pt(z2,6.6*side));
   if(j>=0)stroke('#eeeee8b0',s*.05,pt(z,2.4*side),pt(z+2.7,2.4*side));
   let turn=curvature(base+z);
   if(j>=0&&turn*side<-.0075&&idx!==0){
    let [a,y]=pt(z,l,1.4);b.fillStyle='#16282a';b.fillRect(a-s,y-s*.5,2*s,s);
    for(let k=-1;k<=1;k++){let X=a+k*.57*s;stroke('#d4fc36',s*.14,[X,y-.41*s],[X-side*s*.31,y],[X,y+.41*s])}
   }
  }
 }
 for(let [d,l] of pads){let z=wrap(d-base);if(z>2&&z<160)for(let k=0;k<5;k++)stroke('#5affff',focal/z*.19,pt(z+k*1.65,l-1.6),pt(z+k*1.65+1,l),pt(z+k*1.65,l+1.6))}
 for(let d of jumps){let z=wrap(d-base);if(z>2&&z<160)for(let k=0;k<6;k++){let a=z-k*1.5;if(a>1)stroke('#ffab15',focal/a*.22,pt(a,-2.83),pt(a+1.41),pt(a,2.83))}}
 function drawCar(o,i,z){
  const [a,y,s]=pt(z,o.x),w=s*4.1,h=w*.573,cY=y-(1.48+o.air+Math.sin(t*3+i)*.078)*s;
  b.save();if(o.ghost)b.globalAlpha=.31;
  b.save();b.translate(a,y);b.scale(1,.27);let g=b.createRadialGradient(0,0,0,0,0,2.66*s);g.addColorStop(0,'#000511');g.addColorStop(.52,'#030913bd');g.addColorStop(1,'#02080c00');b.fillStyle=g;b.fillRect(-3*s,-3*s,6*s,6*s);b.restore();
  b.save();b.translate(a,cY);b.rotate(o.turn*.18+o.kick*.56+o.roll);
  b.drawImage(cars[i?1+(i-1)%5:o.model||0],-w/2,-h/2,w,h);b.restore();
  b.save();b.translate(a,2*y-cY);b.scale(1,-1);b.globalAlpha=o.ghost?.085:.27;b.drawImage(cars[i?1+(i-1)%5:o.model||0],-w/2,-h/2,w,h);b.restore();
  b.restore();if(!i&&using&&!o.ghost){for(let k of [-1,1]){let X=a+k*s*.612,Y=cY+.46*s;let g=b.createLinearGradient(0,Y,0,Y+s*1.94);g.addColorStop(0,'#fbffff');g.addColorStop(.21,'#00eeffb0');g.addColorStop(1,'#1cfaff00');poly(g,[X-s*.18,Y],[X+s*.18,Y],[X+s*.05,Y+s*2.25],[X-s*.05,Y+s*2.25])}}
 }
 bots.map((o,i)=>[o,i+1,wrap(o.s-base)]).sort((a,b)=>b[2]-a[2]).forEach(([o,i,z])=>{if(o.s<2*L+115&&z>2&&z<150)drawCar(o,i,z)});
 if(ghost&&wrap(ghost.s-base)>2&&wrap(ghost.s-base)<150)drawCar(ghost,0,wrap(ghost.s-base));
 if(cam!==2)drawCar(car,0,back);
 x.drawImage(layer,0,0)
 }
}
