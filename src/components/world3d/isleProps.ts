import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {IsleId,Material} from '../../store/lanternIsles'
import type {Kit} from './friends'
import {tools} from './lifeFigures'
import {blade} from './paint'

/** What stands about on the Lantern Isles: the old lantern, the stalls, things to pick up, and everything there is to
 * have a look at (store/lanternIsles › curios). */
type P=[number,number,number]
const WOOD=0xc98842,DEEP=0xa9682f,SNOW=0xfbfcff,STONE=0xc3a98f,LEAF=0x8fb551
export function palmFigure(kit:Kit,size:number,lean:number){
 const {g,ball}=tools(kit),pts=[0,.35,.7,1].map(u=>new THREE.Vector3(lean*u*u*1.1,u*2.7,0)),top=pts[3];const trunk=kit.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),14,.13,9),0xb98a5c,{paint:'wood',ink:.028});g.add(trunk)
 for(let i=1;i<7;i++){const u=i/7,r=kit.mesh(new THREE.TorusGeometry(.135,.022,6,14),0x9a6b42,{ink:false});r.rotation.x=Math.PI/2;r.position.set(lean*u*u*1.1,u*2.7,0);g.add(r)}
 const lists=[[],[],[]] as THREE.BufferGeometry[][];for(let i=0;i<9;i++){const a=i/9*Math.PI*2+.2,c=Math.cos(a),s=Math.sin(a);for(let k=0;k<7;k++){const u=(k+.5)/7,x=c*u*1.55,z=s*u*1.55,y=.28*Math.sin(u*2.4)-u*u*.85;for(const q of [-1,1])lists[(i+k)%3].push(blade(new THREE.Vector3(top.x+x,top.y+y,z),new THREE.Vector3(c*.75-s*q*.8,-.42-u*.3,s*.75+c*q*.8),new THREE.Vector3(c*.2,1,s*.2),.5-u*.2,.085,.2))}lists[0].push(blade(new THREE.Vector3(top.x,top.y,0),new THREE.Vector3(c,.18,s),new THREE.Vector3(0,1,0),.8,.05))}
 lists.forEach((l,i)=>kit.clump(l,[0x6fa348,0x8fc05a,0xaed372][i],i===2?false:.016,g));for(const [x,z] of [[.12,.12],[-.13,.08],[.02,-.13]] as const)ball(.115,0x8a5a38,[top.x+x,top.y-.1,z],undefined,{paint:'wood',ink:.014});g.scale.setScalar(size);return g
}
/** The old lantern on its crooked post. `glow` holds what shines once it's lit. */
export function lanternFigure(kit:Kit,winter:boolean){
 const {g,put,ball,leaves,box}=tools(kit),post=(a:P,b:P,r:number)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A),m=kit.mesh(new THREE.CylinderGeometry(r*.88,r,d.length(),10),DEEP,{paint:'wood',ink:.026});m.position.copy(A).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());g.add(m)}
 for(let i=0;i<8;i++){const a=i/8*Math.PI*2;put(new THREE.IcosahedronGeometry(.15+(i%3)*.03,1),winter?0xd5dbe8:STONE,[Math.cos(a)*.42,.07,Math.sin(a)*.42],{paint:'plaster',ink:.018},undefined,[1.15,.75,1])}
 post([0,0,0],[-.05,2.1,0],.12);post([-.05,2.05,0],[.78,2.2,0],.085);post([-.04,1.5,0],[.38,2.1,0],.055);ball(.11,DEEP,[-.05,2.14,0],undefined,{paint:'wood'});if(winter){ball(.13,SNOW,[-.05,2.2,0],[1.2,.6,1.2]);ball(.12,SNOW,[.45,2.23,0],[2.4,.5,1])}else{leaves(7,[-.02,.35,.05],.26,.08,LEAF,.6);leaves(6,[-.04,1.1,.05],.22,.07,0xa9c65c,.5,1);leaves(5,[.1,2.14,.05],.2,.07,LEAF,.4)}
 put(new THREE.CylinderGeometry(.012,.012,.2,5),0x5a4a4a,[.66,2.08,0],{ink:false});const cage=new THREE.Group();cage.position.set(.66,1.98,0);g.add(cage);const c=(geo:THREE.BufferGeometry,col:number,p:P,o={})=>{const m=kit.mesh(geo,col,{ink:.018,...o});m.position.set(...p);cage.add(m);return m}
 c(new THREE.ConeGeometry(.25,.17,8),0x4f5a6e,[0,-.06,0]);c(new THREE.CylinderGeometry(.21,.19,.05,8),0x4f5a6e,[0,-.51,0]);for(let i=0;i<6;i++){const a=i/6*Math.PI*2;c(new THREE.CylinderGeometry(.014,.014,.36,5),0x4f5a6e,[Math.cos(a)*.18,-.32,Math.sin(a)*.18],{ink:false})}
 const glass=c(new THREE.CylinderGeometry(.155,.155,.34,14),0x8fa3b4,[0,-.32,0],{ink:.01}),glow=new THREE.Group();glow.position.set(0,-.32,0);const flame=kit.mesh(new THREE.CylinderGeometry(.165,.165,.35,14),0xffdf80,{glow:1,ink:.012,shadow:false}),core=kit.mesh(new THREE.SphereGeometry(.09,12,10),0xfff8dc,{glow:1,ink:false,shadow:false});core.scale.y=1.5;glow.add(flame,core);glow.visible=false;cage.add(glow)
 box(.5,.05,.02,0xf0dcb0,[-.02,.72,.13],{ink:.012},[0,0,-.06]);g.scale.setScalar(1.2);return {g,cage,glow,glass}
}
export function stallFigure(kit:Kit,isle:IsleId){
 const {g,put,box,rod,ball}=tools(kit),c=isle==='beach'?0xef7f6d:isle==='forest'?0x6f9a58:0x6f8fd0,winter=isle==='snow'
 box(2.1,.75,.7,WOOD,[0,.38,0]);box(2.25,.08,.85,0xe7b87c,[0,.8,0]);for(let i=0;i<4;i++)box(.04,.62,.03,DEEP,[-.75+i*.5,.38,.36],{ink:false});for(const x of [-1,1])for(const z of [-.36,.36])rod(.05,1.95,DEEP,[x*1.02,.98,z])
 for(let i=0;i<8;i++){const q=put(new RoundedBoxGeometry(.3,.05,1.25,2,.02),i%2?0xfff6e4:c,[-1.05+i*.3,2.02,.12],{ink:.014},[.26,0,0]);q.castShadow=true;put(new THREE.SphereGeometry(.15,12,6,0,Math.PI*2,Math.PI/2,Math.PI/2),i%2?0xfff6e4:c,[-1.05+i*.3,1.86,.72],{ink:.012},undefined,[1,.8,.3])}
 if(winter)box(2.4,.1,1,SNOW,[0,2.12,.02],{paint:undefined,ink:.02},[.26,0,0])
 // A few things out on the counter
 put(new THREE.CylinderGeometry(.15,.12,.2,14),0x9cc7d8,[-.7,.94,.05],{ink:.014});ball(.13,0xf2c14e,[-.7,1.1,.05],[1,.7,1]);box(.36,.24,.28,0xdba56c,[-.1,.96,.02]);for(const [x,k] of [[-.2,0xe2574c],[-.08,0xf7a57c],[.04,0xa9c65c]] as const)ball(.085,k,[x,1.11,.02],undefined,{ink:.01});put(new THREE.CylinderGeometry(.05,.13,.34,12),c,[.6,1,.02],{ink:.014});ball(.07,0xffe08a,[.6,1.2,.02],undefined,{glow:.5,ink:.01});return g
}
export function pickFigure(kit:Kit,m:Material){
 const {g,rod,ball,put,leaves}=tools(kit)
 if(m==='wood'){rod(.065,.62,0xb08a68,[0,.09,0],{ink:.016},[0,.5,Math.PI/2]);rod(.045,.4,0xc09a78,[.05,.17,.05],{ink:.014},[.2,-.6,Math.PI/2-.2])}
 else if(m==='shell'){for(let i=0;i<5;i++)put(new THREE.CapsuleGeometry(.05,.2,4,9),i%2?0xffd3dc:0xffb3c4,[(i-2)*.066,.11-Math.abs(i-2)*.015,.02],{ink:.01},[-1.05,0,-(i-2)*.3]);ball(.055,0xfff0f3,[0,.05,.16],undefined,{ink:.01})}
 else if(m==='fern'){leaves(7,[0,.05,0],.36,.085,0x7fae4a,1.1);leaves(5,[0,.09,0],.26,.07,0xa9cf62,1.7,.5)}
 else if(m==='mushroom')for(const [x,z,k,c] of [[0,0,1,0xe58a4a],[.16,.07,.68,0xf0a868]] as const){rod(.055*k,.2*k,0xfff1dc,[x,.1*k,z],{paint:undefined,ink:.012});put(new THREE.SphereGeometry(.16*k,18,9,0,Math.PI*2,0,Math.PI/2),c,[x,.18*k,z],{ink:.014})}
 else if(m==='pinecone'){for(let r=0;r<5;r++)for(let i=0;i<7;i++){const a=(i+(r%2)*.5)/7*Math.PI*2,q=.11*Math.sin((r+1)/6*Math.PI*.95);put(new THREE.SphereGeometry(.05,8,6),r%2?0x9a6a44:0x7d5236,[Math.cos(a)*q,.07+r*.055,Math.sin(a)*q],{ink:.007},undefined,[1,.6,1])}ball(.045,0x7d5236,[0,.35,0])}
 else for(const [x,z,h,t] of [[0,0,.42,0],[.12,.04,.28,-.3],[-.12,.03,.3,.32]] as const)put(new THREE.ConeGeometry(.075,h,6),0xbfe6f7,[x,h/2,z],{ink:.012,glow:.3},[0,0,t]);
 g.scale.setScalar(1.35);return g
}
export function moundFigure(kit:Kit,winter:boolean){const {g,put,rod}=tools(kit);put(new THREE.SphereGeometry(.42,18,9,0,Math.PI*2,0,Math.PI/2),winter?0xe2e8f6:0xcf9f68,[0,0,0],{paint:'plaster',ink:.02},undefined,[1,.42,1]);for(const s of [-1,1])rod(.045,.62,0xe2574c,[0,.23,.05],{paint:undefined,ink:.012},[Math.PI/2-.22,0,s*.8]);return g}
/** A cottage with lit windows, for the village on the snowy isle and for the chart. */
export function hutFigure(kit:Kit,o:{wall:number;roof:number;snow:boolean;glow:number}){
 const {g,put,box,rod}=tools(kit),s=new THREE.Shape([new THREE.Vector2(-.8,0),new THREE.Vector2(.8,0),new THREE.Vector2(.8,.95),new THREE.Vector2(0,1.75),new THREE.Vector2(-.8,.95)]);put(new THREE.ExtrudeGeometry(s,{depth:1.5,bevelEnabled:false}),o.wall,[0,0,-.75],{paint:'plaster',ink:.028});for(const x of [-.8,.8])box(.1,.95,.1,DEEP,[x,.48,.76]);box(1.6,.09,.08,DEEP,[0,.95,.77])
 for(const q of [-1,1])put(new RoundedBoxGeometry(1.32,.13,1.95,2,.05),o.snow?SNOW:o.roof,[q*.46,1.42,0],{paint:o.snow?undefined:'thatch',ink:.03},[0,0,-q*.785]);if(o.snow)for(let i=0;i<6;i++)put(new THREE.ConeGeometry(.03,.16,6),0xdff2fb,[-.85+i*.34,.93+(1-Math.abs(-.85+i*.34)/.85)*.72,.98],{ink:false},[Math.PI,0,0])
 box(.36,.62,.06,0x8a4f38,[-.25,.31,.78]);put(new THREE.SphereGeometry(.025,8,6),0xffc93c,[-.14,.32,.83],{ink:false});box(.36,.34,.05,o.glow?0xffd98a:0x9fd0e6,[.36,.52,.78],{paint:undefined,glow:o.glow*.9,ink:.016});rod(.012,.34,DEEP,[.36,.52,.815],{ink:false});box(.24,.5,.24,0xb9a48f,[.42,1.75,-.3],{paint:'stone'});if(o.snow)put(new THREE.SphereGeometry(.18,12,8),SNOW,[.42,2.02,-.3],{ink:.016},undefined,[1,.5,1]);return g
}
const rocks=(t:ReturnType<typeof tools>,snow:boolean,list:readonly (readonly [number,number,number])[])=>list.forEach(([x,z,r],i)=>{t.put(new THREE.IcosahedronGeometry(r,1),snow?0xbdb4b8:STONE,[x,r*.62,z],{paint:'plaster',ink:.03},[0,i*1.3,0],[1.05,.9,.95]);if(snow)t.put(new THREE.SphereGeometry(r*.85,14,8),SNOW,[x,r*1.12,z],{ink:.014},undefined,[1.1,.5,1])})
/** Something to have a look at, by its name in the store. */
export function curioFigure(kit:Kit,id:string,glow:number):THREE.Group{
 const t=tools(kit),{g,put,box,rod,ball,leaves}=t
 if(id==='palm')g.add(palmFigure(kit,1.35,.9))
 else if(id==='log'){put(new THREE.CylinderGeometry(.24,.29,1.9,16),0xb79a80,[0,.24,0],{paint:'wood',ink:.028},[0,.25,Math.PI/2]);for(const s of [-1,1])put(new THREE.CylinderGeometry(.18,.18,.03,16),0xe3cdb0,[s*.93,.24,s*-.24],{ink:.01},[0,.25,Math.PI/2]);rod(.07,.5,0xb79a80,[.35,.5,-.05],{ink:.018},[0,0,-.6])}
 else if(id==='rocks'||id==='boulder'){rocks(t,false,id==='rocks'?[[0,0,.85],[.95,.15,.55],[-.9,.2,.6],[.4,.6,.35]]:[[0,0,1],[.95,.35,.45]]);ball(.7,0x9cbf4f,[-.05,1.1,-.05],[1.25,.42,1],{paint:'leaf',ink:.02});leaves(6,[.6,.7,.45],.34,.08,LEAF,.7);leaves(6,[-.8,.6,.55],.3,.08,0xa9c65c,.7)}
 else if(id==='logs'){for(const [x,y] of [[-.4,.19],[0,.19],[.4,.19],[-.2,.52],[.2,.52],[0,.85]] as const){put(new THREE.CylinderGeometry(.19,.19,1.1,14),DEEP,[x,y,0],{paint:'wood',ink:.022},[Math.PI/2,0,0]);put(new THREE.CylinderGeometry(.14,.14,.03,14),0xe7bd88,[x,y,.55],{ink:.008},[Math.PI/2,0,0])}for(const z of [-.25,.25])put(new THREE.TorusGeometry(.62,.028,6,26),0xf0dcb0,[0,.45,z],{ink:.01},undefined,[1,.86,1])}
 else if(id==='flower'){leaves(9,[0,.05,0],.75,.17,0x6fa348,.8);leaves(7,[0,.12,0],.55,.14,0x8fc05a,1.2,.4);for(const [x,y,z] of [[-.3,.62,.2],[.25,.75,.12],[.02,.5,.42],[.45,.5,.3]] as const){for(let i=0;i<5;i++){const a=i/5*Math.PI*2;ball(.095,0xe8434a,[x+Math.cos(a)*.1,y+Math.sin(a)*.1,z],[1,1,.45],{ink:.01})}ball(.045,0xffd25e,[x,y,z+.06],undefined,{ink:.006})}}
 else if(id==='oak'){put(new THREE.CylinderGeometry(.48,.8,2.6,16),0x8a5f42,[0,1.3,0],{paint:'wood',ink:.036});for(const a of [.3,1.6,2.9,4.4,5.4])put(new THREE.SphereGeometry(.42,14,10),0x8a5f42,[Math.cos(a)*.75,.14,Math.sin(a)*.75],{paint:'wood',ink:.022},[0,-a,0],[1.6,.6,.8]);put(new THREE.SphereGeometry(.2,14,10),0x3a2a2e,[.1,1.15,.62],{ink:.02},undefined,[.8,1.3,.4]);ball(.05,0xffe08a,[.05,1.2,.72],undefined,{glow:.6,ink:false});ball(.05,0xffe08a,[.18,1.2,.72],undefined,{glow:.6,ink:false})}
 else if(id==='stump'){put(new THREE.CylinderGeometry(.5,.62,.6,18),DEEP,[0,.3,0],{paint:'wood',ink:.03});put(new THREE.CylinderGeometry(.46,.46,.04,20),0xe7bd88,[0,.61,0],{ink:.012});for(const r of [.34,.22,.1])put(new THREE.TorusGeometry(r,.014,5,24),0xb97f4a,[0,.635,0],{ink:false},[Math.PI/2,0,0]);leaves(6,[.45,.05,.35],.3,.07,LEAF,.8)}
 else if(id==='toadstools')for(const [x,z,k] of [[-.55,.1,1],[-.1,.25,.75],[.3,.05,1.2],[.72,.25,.65]] as const){rod(.09*k,.42*k,0xfff1dc,[x,.2*k,z],{paint:undefined,ink:.014});put(new THREE.SphereGeometry(.28*k,20,10,0,Math.PI*2,0,Math.PI/2),0xf0894a,[x,.38*k,z],{ink:.018,glow:glow*.3});for(const [a,b] of [[0,.14],[.13,.02],[-.13,.03]] as const)ball(.036*k,0xfff6e6,[x+a*k,.6*k,z+b*k],undefined,{ink:false,shadow:false})}
 else if(id==='bush'){for(const [x,y,z,r] of [[0,.45,0,.55],[.5,.36,.1,.42],[-.48,.34,.12,.4]] as const)put(new THREE.IcosahedronGeometry(r,3),0x86a84a,[x,y,z],{paint:'leaf',ink:.028});for(const s of [-1,1])ball(.045,0xffffff,[s*.1+.08,.42,.55],undefined,{ink:.008,glow:.3})}
 else if(id==='houses'){const a=hutFigure(kit,{wall:0xf1dcc0,roof:0xe0ae58,snow:true,glow:Math.max(.5,glow)});a.position.x=-.9;a.rotation.y=.25;const b=hutFigure(kit,{wall:0xd9c3b0,roof:0xe0ae58,snow:true,glow:Math.max(.5,glow)});b.position.set(1.25,0,-.5);b.scale.setScalar(.85);b.rotation.y=-.3;g.add(a,b)}
 else if(id==='fence'){for(let i=0;i<4;i++){rod(.08,.85,WOOD,[-.9+i*.6,.42,0]);ball(.12,SNOW,[-.9+i*.6,.88,0],[1.15,.65,1.15],{ink:.014})}for(const y of [.32,.62])box(1.95,.09,.06,0xdba56c,[0,y,0])}
 else if(id==='ledge'){rocks(t,true,[[0,0,.8],[.85,.1,.5],[-.8,.15,.5]]);for(let i=0;i<6;i++)put(new THREE.ConeGeometry(.05,.24+(i%3)*.1,7),0xcdeaf8,[-.55+i*.22,.5,.7],{ink:.01,glow:.2},[Math.PI,0,0])}
 else if(id==='berries'){leaves(9,[0,.05,0],.6,.13,0x5c9a5e,.9);for(const [x,y,z] of [[-.25,.45,.2],[-.13,.52,.24],[-.2,.36,.3],[.2,.5,.15],[.3,.4,.24],[.12,.38,.34],[.02,.62,.05]] as const)ball(.075,0xd9363f,[x,y,z],undefined,{ink:.01});ball(.22,SNOW,[-.05,.6,-.12],[1.6,.45,1.1],{ink:.014})}
 return g
}

/** A sandcastle in the making: `steps` are what each go adds. */
export function castleFigure(kit:Kit){
 const {g}=tools(kit),SAND=0xe9c98a,DARK=0xd3a868,steps=[0,1,2,3].map(()=>{const s=new THREE.Group();g.add(s);return s}),on=(i:number,geo:THREE.BufferGeometry,c:number,p:P,o:Parameters<Kit['mesh']>[2]={},r?:P)=>{const m=kit.mesh(geo,c,{ink:.02,paint:'plaster',...o});m.position.set(...p);if(r)m.rotation.set(...r);steps[i].add(m);return m}
 // The bucket and spade, and a heap to start from
 on(0,new THREE.SphereGeometry(.85,24,10,0,Math.PI*2,0,Math.PI/2),SAND,[0,0,0],{ink:.024}).scale.y=.22;on(0,new THREE.CylinderGeometry(.2,.15,.32,16),0x6fb3d8,[1.15,.16,.35],{paint:undefined});on(0,new THREE.TorusGeometry(.18,.018,6,18,Math.PI),0xfff4e0,[1.15,.32,.35],{ink:.01,paint:undefined});on(0,new THREE.CylinderGeometry(.025,.025,.5,8),0xe8655a,[-1.05,.28,.45],{ink:.012,paint:undefined},[0,0,.35]);on(0,new THREE.BoxGeometry(.17,.22,.03),0xe8655a,[-.96,.06,.45],{ink:.014,paint:undefined},[0,0,.35])
 on(1,new THREE.CylinderGeometry(.62,.72,.42,26),SAND,[0,.32,0]);for(let i=0;i<8;i++){const a=i/8*Math.PI*2+.2;on(1,new THREE.BoxGeometry(.17,.13,.13),SAND,[Math.cos(a)*.55,.58,Math.sin(a)*.55],{ink:.014},[0,-a+Math.PI/2,0])}on(1,new THREE.CylinderGeometry(.15,.15,.02,18,1,false,0,Math.PI),0x9a6b42,[0,.18,.7],{ink:false,paint:undefined},[Math.PI/2,Math.PI/2,0])
 for(const [x,z,h] of [[-.6,.38,.7],[.6,.38,.7],[-.42,-.5,.9],[.46,-.46,.82]] as const){on(2,new THREE.CylinderGeometry(.18,.21,h,16),SAND,[x,h/2,z]);on(2,new THREE.ConeGeometry(.24,.32,16),DARK,[x,h+.15,z])}on(2,new THREE.CylinderGeometry(.27,.31,.62,18),SAND,[0,.8,-.05])
 on(3,new THREE.ConeGeometry(.35,.44,18),DARK,[0,1.32,-.05]);on(3,new THREE.CylinderGeometry(.016,.016,.6,6),0x9a6b42,[0,1.75,-.05],{ink:false});const flag=on(3,new THREE.ConeGeometry(.15,.38,3),0xf0705f,[.2,1.93,-.05],{ink:.014,paint:undefined},[0,0,-Math.PI/2]);flag.scale.z=.2;for(let i=0;i<7;i++){const a=.35+i*.4;on(3,new THREE.SphereGeometry(.06,10,8),i%2?0xf3b8c4:0xfff4ea,[Math.cos(a)*.7,.36,Math.sin(a)*.7],{ink:.01,paint:undefined})}
 return {g,steps}
}
/** The big springy mushroom. `cap` is what gives under KONO's feet. */
export function bouncerFigure(kit:Kit){
 const {g,put,leaves}=tools(kit),cap=new THREE.Group();put(new THREE.CylinderGeometry(.34,.44,.5,20),0xfff0d8,[0,.25,0],{ink:.022});cap.position.y=.46;g.add(cap)
 const top=kit.mesh(new THREE.SphereGeometry(.92,30,14,0,Math.PI*2,0,Math.PI/2),0xe9604f,{ink:.03});top.scale.y=.52;cap.add(top);const under=kit.mesh(new THREE.CylinderGeometry(.9,.42,.1,28),0xffe2c0,{ink:.016});under.position.y=-.04;cap.add(under)
 for(const [a,r,q] of [[.3,.5,.15],[1.7,.58,.12],[2.9,.46,.16],[4.1,.6,.11],[5.2,.5,.14],[0,0,.17]] as const){const d=kit.mesh(new THREE.SphereGeometry(q,14,8),0xfff8ea,{ink:.01,shadow:false});d.position.set(Math.cos(a)*r,.52*Math.sqrt(Math.max(0,.92*.92-r*r)),Math.sin(a)*r);d.scale.y=.35;d.rotation.set(Math.sin(a)*r*.7,0,-Math.cos(a)*r*.7);cap.add(d)}
 for(const [x,z,k] of [[.95,.35,.5],[-.9,.5,.38],[-.75,-.6,.55]] as const){put(new THREE.CylinderGeometry(.08,.1,.34*k*1.6,10),0xfff0d8,[x,.13*k*2,z],{ink:.012});put(new THREE.SphereGeometry(.42*k,18,9,0,Math.PI*2,0,Math.PI/2),0xf08a55,[x,.26*k*2,z],{ink:.018},undefined,[1,.62,1])}
 leaves(9,[0,.05,0],.62,.14,LEAF,1);return {g,cap}
}
/** A frozen pond, swept clear for skating. */
export function icePond(kit:Kit,r:number){
 const {g,put,ball}=tools(kit);put(new THREE.CylinderGeometry(r,r,.03,48),0xa9dcf0,[0,.016,0],{ink:.02,shadow:false},undefined,[1.15,1,.85]);put(new THREE.CylinderGeometry(r*.8,r*.8,.01,44),0xc3ebf8,[.05,.036,-.04],{ink:false,shadow:false},undefined,[1.15,1,.82])
 for(const [x,z,l,a] of [[-.5,.2,.9,.5],[.4,-.35,1.1,.5],[.75,.35,.5,.5],[-.7,-.45,.5,.5]] as const)put(new THREE.BoxGeometry(l,.006,.035),0xffffff,[x,.045,z],{ink:false,shadow:false},[0,a,0])
 for(let i=0;i<15;i++){const a=i/15*Math.PI*2;if(a>1.1&&a<2.05)continue;ball(.2+(i*7%5)*.035,SNOW,[Math.cos(a)*r*1.18,.03,Math.sin(a)*r*.89],[1.35,.6,1],{ink:.02})}return g
}
