import * as T from './three.module.min.js';
export const tracks=[
 ['Kōenji Circuit','Tokyo • Old railway','Daylight',0xc8e0ec,0xfff3d9,0xc3ff42,1,[[.146,.254],[.615,.73]],[[0,0],[0,-175],[55,-262],[238,-310],[323,-260],[344,-145],[268,-79],[228,-10],[251,67],[388,126],[416,204],[352,276],[106,265],[-31,209],[-57,128]]],
 ['Seto Crossing','Seto Inland Sea','Sunset',0xf3a27e,0xffb073,0xffcb70,1,[[.195,.294],[.725,.834]],[[0,0],[0,-335],[46,-430],[132,-441],[214,-360],[221,-170],[277,-77],[458,36],[490,149],[409,248],[293,235],[150,144],[30,99]]],
 ['Shinjuku Run','Tokyo • Neon district','Heavy rain',0x342656,0x697cff,0xff4aba,.9,[[.072,.207],[.423,.54],[.744,.877]],[[0,0],[0,-219],[84,-292],[219,-274],[312,-174],[418,-241],[565,-230],[604,-117],[471,-31],[340,9],[264,158],[182,257],[26,244],[-55,155]]],
 ['Frostline','Nagano • Alpine pass','Snow',0xc0e2fd,0xeaf6ff,0x5cffff,.69,[[.185,.303],[.53,.614],[.78,.942]],[[0,0],[0,-175],[64,-289],[157,-290],[218,-207],[183,-50],[241,12],[328,-60],[389,-233],[462,-299],[544,-255],[563,-128],[465,33],[378,237],[280,292],[211,218],[88,154],[0,108]]],
 ['Ember Rift','Mars • Valles Marineris','Dust storm',0xf1af82,0xffc190,0xff873a,.94,[[.102,.196],[.464,.565],[.705,.833]],[[0,0],[0,-206],[81,-355],[260,-427],[377,-348],[345,-246],[196,-177],[168,-104],[245,-61],[431,-116],[538,-70],[504,34],[393,127],[378,249],[270,326],[191,244],[151,132],[33,85]]],
 ['Zero Sector','Low Earth orbit','Finale',0x2a2057,0xa0abff,0x9d79ff,1,[[.035,.166],[.225,.345],[.477,.666],[.76,.88]],[[0,0],[0,-217],[55,-303],[180,-268],[273,-365],[431,-372],[548,-265],[511,-133],[395,-95],[294,-155],[209,-132],[225,-49],[413,56],[545,181],[506,304],[388,375],[254,318],[238,190],[165,108],[47,117]]]
].map(([name,place,weather,fog,sun,accent,grip,tubes,path],id)=>{
 let curve=new T.CatmullRomCurve3(path.map(([x,z])=>new T.Vector3(x,0,z)),true,'catmullrom',.48);
 curve.arcLengthDivisions=3600;
 return {name,place,weather,fog,sun,accent,grip,tubes,path,id,curve,len:curve.getLength(),sky:id?'env'+(id-1):'sky'}
})
export const vehicles=[
 {name:'Vector 07',type:'Interceptor',color:0xe9eff5,speed:80,accel:21,grip:1,mass:1},
 {name:'Talon R',type:'Lightweight',color:0xff4821,speed:77,accel:25,grip:1.21,mass:.78},
 {name:'Atlas GT',type:'Heavyweight',color:0x218bff,speed:88,accel:18,grip:.91,mass:1.34}
];
export const names=['You','Rei','Kaito','Sora','Aya','Ren'],points=[15,11,8,5,3,1];
export const fleetColors=[0xe9eff5,0xff4821,0x218bff,0xffc320,0xc24aff,0x14e5a1];
export const hex=n=>'#'+n.toString(16).padStart(6,'0');
export const levels=['Rookie','Sport','Elite'];
