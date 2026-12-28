import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {Bug,BuildId,CropId,Fish} from '../../store/islandLife'
import type {Kit} from './friends'
import {blade,tone} from './paint'

/** Garden crops, fish, bugs and what can be built on the island, in 3D (store/islandLife). They stand on y 0 and look
 * towards +z. */
type P=[number,number,number]
type O=Parameters<Kit['mesh']>[2]
const WOOD=0xc98842,DEEP=0xa9682f,STONE=0xd3c4b4,LEAF=0x7fae4a
function tools(kit:Kit){
 const g=new THREE.Group()
 const put=(geo:THREE.BufferGeometry,c:number,p:P,o:O={},r?:P,s?:P)=>{const m=kit.mesh(geo,c,{ink:.018,...o});m.position.set(...p);if(r)m.rotation.set(...r);if(s)m.scale.set(...s);g.add(m);return m}
 return {g,put,
  box:(w:number,h:number,d:number,c:number,p:P,o:O={},r?:P)=>put(new RoundedBoxGeometry(w,h,d,2,Math.min(w,h,d)*.2),c,p,{paint:'wood',...o},r),
  rod:(r:number,h:number,c:number,p:P,o:O={},rot?:P)=>put(new THREE.CylinderGeometry(r*.92,r,h,10),c,p,{paint:'wood',...o},rot),
  ball:(r:number,c:number,p:P,s?:P,o:O={})=>put(new THREE.SphereGeometry(r,16,12),c,p,o,undefined,s),
  leaves:(n:number,at:P,len:number,wide:number,c:number,rise=.6,turn=0)=>kit.clump(Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2+turn;return blade(new THREE.Vector3(...at),new THREE.Vector3(Math.cos(a),rise,Math.sin(a)),new THREE.Vector3(Math.cos(a)*.4,1,Math.sin(a)*.4),len,wide,.25)}),c,.012,g)}
}

/** `grown` 0 to 1: a sprout, a young plant, then the crop itself. */
export function cropFigure(id:CropId,grown:number,kit:Kit,night:boolean){
 const {g,rod,ball,leaves,put}=tools(kit),ripe=grown>=1,k=.55+grown*.45
 if(grown<.3){rod(.018,.14,LEAF,[0,.07,0],{paint:undefined,ink:.01});leaves(2,[0,.13,0],.17,.05,0x9fd05c,.5);return g}
 if(id==='radish'){leaves(6,[0,.08,0],.42*k,.07,LEAF,1.3);if(ripe)for(const [x,z] of [[-.17,.12],[.17,.1],[0,-.16]] as const){ball(.115,0xe8527a,[x,.07,z],[1,.95,1]);ball(.03,0xfff4f6,[x+.03,.12,z+.09],undefined,{ink:false,shadow:false})}}
 else if(id==='strawberry'){leaves(8,[0,.06,0],.34*k,.1,0x6da544,.45);leaves(5,[0,.1,0],.26*k,.08,0x8fbe58,1);if(ripe)for(let i=0;i<5;i++){const a=i/5*Math.PI*2+.3;put(new THREE.ConeGeometry(.085,.17,12),0xe2434c,[Math.cos(a)*.3,.11,Math.sin(a)*.3],{ink:.014},[Math.PI,0,0]);ball(.03,0x6da544,[Math.cos(a)*.3,.2,Math.sin(a)*.3],[1.5,.5,1.5],{ink:.008})}else ball(.05,0xfffaf0,[.15,.2,.18],[1,.6,1],{ink:.01})}
 else if(id==='tomato'){rod(.025,.95,WOOD,[0,.47,0]);for(let i=0;i<Math.round(2+k*3);i++)leaves(4,[0,.15+i*.15,0],.28*k,.08,LEAF,.35,i*.8);if(ripe)for(const [x,y,z] of [[.17,.36,.13],[-.17,.5,.12],[.08,.64,.17],[-.1,.27,.2]] as const)ball(.1,0xe2503c,[x,y,z],[1,.9,1],{ink:.014})}
 else if(id==='sunflower'){const h=1.15*k;rod(.03,h,LEAF,[0,h/2,0],{paint:undefined,ink:.012});leaves(3,[0,h*.35,0],.3,.1,LEAF,.3);leaves(3,[0,h*.6,0],.24,.08,LEAF,.35,1);if(ripe){const f=[] as THREE.BufferGeometry[];for(let i=0;i<14;i++){const a=i/14*Math.PI*2;f.push(blade(new THREE.Vector3(Math.cos(a)*.12,h+.04+Math.sin(a)*.12,.06),new THREE.Vector3(Math.cos(a),Math.sin(a),.22),new THREE.Vector3(0,.4,1),.22,.055,.3))}kit.clump(f,0xffc93c,.012,g);put(new THREE.CylinderGeometry(.14,.14,.07,20),0x7a4a2c,[0,h+.04,.1],{ink:.014,paint:'thatch'},[Math.PI/2,0,0]);kit.face(g,h+.06,.142,.05,.02)}else ball(.09,0x9fc65c,[0,h,0],undefined,{ink:.012})}
 else if(id==='pumpkin'){leaves(6,[0,.05,0],.46*k,.13,0x6da544,.28);if(ripe){for(let i=0;i<8;i++){const a=i/8*Math.PI*2;ball(.2,0xea8a35,[Math.cos(a)*.17,.24,Math.sin(a)*.17],[1,1.15,1])}rod(.035,.17,0x7d8a45,[0,.52,0],{paint:undefined},[0,0,.3])}else ball(.09,0xffc23d,[.16,.14,.18],[1,.8,1],{ink:.012})}
 else{leaves(7,[0,.06,0],.4*k,.09,0x5f9a86,.5);if(ripe){ball(.29,0xb7d5f2,[0,.29,0],[1,.95,1],{glow:night?.75:.12,paint:'plaster'});for(let i=0;i<4;i++){const a=i/4*Math.PI;put(new THREE.TorusGeometry(.288,.012,5,28),0x7f9fd8,[0,.29,0],{ink:false,shadow:false},[0,a,0],[1,.95,1])}}else ball(.08,0xd4e6fa,[0,.2,.14],undefined,{ink:.012,glow:night?.6:0})}
 return g
}

export function fishFigure(f:Fish,kit:Kit,night:boolean){
 const {g,put,ball}=tools(kit),[body,belly,fin]=f.colors,eye=(x:number,y:number,z:number,r=.035)=>{ball(r,0x2a2030,[x,y,z],undefined,{ink:false,shadow:false});ball(r*.4,0xffffff,[x+Math.sign(x||1)*r*.45,y+r*.45,z+r*.4],undefined,{ink:false,shadow:false})}
 // Fish face +z, seen best from the side
 if(f.shape==='jelly'){put(new THREE.SphereGeometry(.26,22,12,0,Math.PI*2,0,Math.PI*.58),body,[0,.34,0],{glow:night?.6:.25});for(let i=0;i<7;i++){const a=i/7*Math.PI*2;put(new THREE.CapsuleGeometry(.022,.24,3,6),i%2?belly:fin,[Math.cos(a)*.15,.12,Math.sin(a)*.15],{ink:.01,glow:.2},[Math.sin(a)*.2,0,-Math.cos(a)*-.2])}kit.face(g,.36,.24,.08,.032);return g}
 if(f.shape==='crab'){ball(.22,body,[0,.2,0],[1.25,.72,.9]);for(const sx of [-1,1]){for(let i=0;i<3;i++)put(new THREE.CapsuleGeometry(.022,.15,3,6),fin,[sx*.29,.1,-.1+i*.1],{ink:.01},[0,0,sx*.95]);ball(.09,body,[sx*.36,.29,.14],[1,1.2,.7]);put(new THREE.ConeGeometry(.045,.12,8),fin,[sx*.38,.42,.14],{ink:.01});put(new THREE.CylinderGeometry(.013,.013,.12,6),fin,[sx*.08,.37,.12],{ink:false});eye(sx*.08,.44,.13,.04)}return g}
 if(f.shape==='horse'){const pts=[[0,.02,.05],[0,.03,-.06],[0,.12,-.1],[0,.25,-.03],[0,.4,.02],[0,.52,-.01]].map(p=>new THREE.Vector3(...p));put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),20,.065,9),body,[0,0,0]);ball(.1,body,[0,.56,.02],[.85,1,1.05]);put(new THREE.CapsuleGeometry(.03,.1,4,8),belly,[0,.54,.15],{ink:.012},[Math.PI/2,0,0]);ball(.075,belly,[0,.28,.06],[.8,1.4,.7],{ink:false});for(const sx of [-1,1])eye(sx*.08,.59,.06,.026);kit.clump([0,1,2].map(i=>blade(new THREE.Vector3(0,.62-i*.09,-.06),new THREE.Vector3(0,.7,-1),new THREE.Vector3(0,1,0),.12,.04)),fin,.01,g);return g}
 const long=f.shape==='long',flat=f.shape==='flat',round=f.shape==='round',L=long?.72:round?.3:.4,H=long?.11:flat?.09:round?.27:.19,W=flat?.3:round?.23:.11,y=.3
 ball(1,body,[0,y,0],[W,H,L]);ball(1,belly,[0,y-H*.24,L*.06],[W*.9,H*.8,L*.86],{ink:false,shadow:false})
 const tail=[-1,1].map(s=>blade(new THREE.Vector3(0,y,-L*.9),new THREE.Vector3(flat?s:0,flat?0:s*.8,-1),new THREE.Vector3(1,.2,0),long?.2:.26,.09,.3));kit.clump(tail,fin,.014,g)
 if(flat)kit.clump([-1,1].flatMap(s=>[0,1,2,3].map(i=>blade(new THREE.Vector3(s*W*.85,y,.2-i*.14),new THREE.Vector3(s,0,-.35),new THREE.Vector3(0,1,0),.14,.05,.3))),fin,.012,g)
 else{kit.clump(Array.from({length:long?7:3},(_,i)=>blade(new THREE.Vector3(0,y+H*.85,L*(.3-i*(long?.24:.26))),new THREE.Vector3(0,1,-.8),new THREE.Vector3(1,.3,0),long?.13:.17,.06,.3)),fin,.012,g);kit.clump([-1,1].map(s=>blade(new THREE.Vector3(s*W*.9,y-H*.15,L*.22),new THREE.Vector3(s,-.35,-.7),new THREE.Vector3(0,1,.2),.17,.055,.3)),fin,.012,g)}
 for(const sx of [-1,1]){eye(sx*W*.72,y+H*.28+(flat?.05:0),L*.62,round?.045:.036);ball(.035,0xff9fb4,[sx*W*.85,y-H*.05,L*.5],[.5,.7,1],{ink:false,shadow:false})}
 if(f.id==='pinstripe')for(let i=0;i<4;i++)put(new THREE.TorusGeometry(1,.06,5,22),fin,[0,y,.14-i*.12],{ink:false,shadow:false},undefined,[W*1.01*Math.sqrt(1-((.14-i*.12)/L)**2),H*1.01*Math.sqrt(1-((.14-i*.12)/L)**2),.35])
 if(f.id==='frostfin')put(new THREE.TorusGeometry(.13,.04,8,20),0xe2574c,[0,y,.17],{ink:.012},undefined,[.95,1.35,1])
 if(f.id==='old-mossback')kit.clump(Array.from({length:12},(_,i)=>blade(new THREE.Vector3(((i*37)%7-3)*.04,y+H*.85,.18-(i%5)*.09),new THREE.Vector3(((i*13)%5-2)*.3,1,-.2),new THREE.Vector3(0,1,.3),.13,.025)),0x9cc05c,.008,g)
 if(f.rare&&f.id==='wishfish')for(const [z,q] of [[.12,.05],[-.05,.04],[-.2,.032]] as const)for(const sx of [-1,1])ball(q,0xffe28a,[sx*W*.93,y+.05,z],[.4,1,1],{ink:false,glow:.9,shadow:false})
 return g
}

export function bugFigure(b:Bug,kit:Kit){
 const {g,put,ball,rod}=tools(kit),[c,d]=b.colors
 if(b.kind==='flutter'){
  for(const s of [-1,1]){const p=new THREE.Group();for(const [x,z,r] of [[.14,.05,.14],[.1,-.11,.1]] as const){const w=kit.mesh(new THREE.SphereGeometry(r,14,8),c,{ink:.014,glow:.2});w.scale.y=.1;w.position.set(s*x,0,-z);p.add(w);const m=kit.mesh(new THREE.SphereGeometry(r*.42,10,6),tone(c,.55).getHex(),{ink:false,shadow:false,glow:.2});m.scale.y=.14;m.position.set(s*x*1.1,.012,-z);p.add(m)}p.userData.wing=s;g.add(p)}
  put(new THREE.CapsuleGeometry(.026,.18,4,8),d,[0,0,0],{ink:false},[Math.PI/2,0,0])
 }else{
  ball(.14,c,[0,.1,-.02],[1,.75,1.15],{glow:b.kind==='glow'?.9:0});ball(.08,d,[0,.09,.15],[1.1,.85,.8]);for(const s of [-1,1]){rod(.008,.1,d,[s*.035,.18,.19],{paint:undefined,ink:false},[.6,0,-s*.5]);for(let i=0;i<3;i++)rod(.01,.1,d,[s*.13,.04,.08-i*.08],{paint:undefined,ink:false},[0,0,s*.9])}
  if(b.kind==='beetle'){put(new THREE.BoxGeometry(.012,.02,.28),d,[0,.205,-.02],{ink:false,shadow:false});if(b.id==='polka')for(const [x,z] of [[-.07,.04],[.07,.04],[-.08,-.08],[.08,-.08]] as const)ball(.024,d,[x,.185,z],[1,.5,1],{ink:false,shadow:false})}
  if(b.kind==='hum'){for(const z of [-.09,.02])put(new THREE.TorusGeometry(.122,.022,6,18),d,[0,.1,z],{ink:false,shadow:false},undefined,[1.05,.82,1]);for(const s of [-1,1]){const p=new THREE.Group();const w=kit.mesh(new THREE.SphereGeometry(.09,10,6),0xf4fbff,{ink:.01});w.scale.set(1.2,.1,.75);w.position.set(s*.12,.2,-.02);p.add(w);p.userData.wing=s;g.add(p)}}
 }
 return g
}

export function buildFigure(id:BuildId,kit:Kit,dark:boolean,winter:boolean){
 const {g,put,box,rod,ball,leaves}=tools(kit),glow=dark?.95:.35,top=winter?0xfbfcff:0x9cc05c
 const flowers=(at:P[],cs=[0xf59aa8,0xffd972,0xb9a4e0])=>at.forEach((p,i)=>{for(let k=0;k<5;k++){const a=k/5*Math.PI*2;ball(.042,winter?0xfbfcff:cs[i%cs.length],[p[0]+Math.cos(a)*.05,p[1],p[2]+Math.sin(a)*.05],[1,.7,1],{ink:.01,shadow:false})}ball(.03,winter?0xe2574c:0xffc23d,[p[0],p[1]+.02,p[2]],undefined,{ink:false,shadow:false})})
 if(id==='stepping-stone')for(const [x,z,r] of [[-.3,.12,.27],[.26,-.14,.3]] as const)put(new THREE.CylinderGeometry(r,r*1.08,.07,18),STONE,[x,.035,z],{paint:'plaster'},[0,x*3,0],[1,1,.82])
 else if(id==='fence'){for(let i=-2;i<=2;i++){box(.13,.62,.07,0xfff1da,[i*.24,.32,0]);put(new THREE.ConeGeometry(.092,.13,4),0xfff1da,[i*.24,.69,0],{},[0,Math.PI/4,0],[1,1,.55])}for(const y of [.22,.46])box(1.2,.08,.05,0xf2dcb8,[0,y,-.05])}
 else if(id==='flower-box'){box(.95,.28,.42,WOOD,[0,.16,0]);box(.84,.05,.32,0x7a5238,[0,.3,0],{ink:false});leaves(9,[0,.28,0],.36,.08,LEAF,.8);leaves(6,[-.25,.28,0],.26,.07,LEAF,1);leaves(6,[.25,.28,0],.26,.07,LEAF,1);flowers([[-.32,.5,.06],[-.1,.58,-.05],[.13,.52,.09],[.33,.55,-.02],[0,.46,.17]])}
 else if(id==='signpost'){rod(.06,1.15,DEEP,[0,.57,0]);const a=new THREE.Shape();a.moveTo(-.42,-.13);a.lineTo(.3,-.13);a.lineTo(.46,0);a.lineTo(.3,.13);a.lineTo(-.42,.13);a.closePath();const plank=(y:number,r:number,c:number)=>put(new THREE.ExtrudeGeometry(a,{depth:.05,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2}),c,[0,y,.05],{paint:'wood'},[0,r,.05]);plank(.95,.25,WOOD);plank(.66,Math.PI-.3,0xdba262);if(winter)ball(.1,top,[0,1.17,0],[1.2,.6,1.2])}
 else if(id==='lantern'){for(const [r,h,y] of [[.3,.12,.06],[.13,.4,.32],[.25,.1,.56]] as const)put(new THREE.CylinderGeometry(r*.92,r,h,10),STONE,[0,y,0],{paint:'plaster'});box(.3,.28,.3,0xffd98a,[0,.74,0],{paint:undefined,glow});for(const x of [-.15,.15])for(const z of [-.15,.15])box(.07,.3,.07,STONE,[x,.74,z],{paint:'plaster'});put(new THREE.ConeGeometry(.4,.26,4),winter?top:STONE,[0,1,0],{paint:winter?undefined:'plaster'},[0,Math.PI/4,0]);ball(.06,STONE,[0,1.16,0]);g.userData.lamp=.75}
 else if(id==='birdhouse'){rod(.055,1.1,DEEP,[0,.55,0]);box(.42,.42,.36,0x8fc4cf,[0,1.28,0],{paint:'plaster'});for(const s of [-1,1])box(.42,.06,.5,winter?top:0xe2574c,[s*.15,1.56,0],{paint:winter?undefined:'wood'},[0,0,-s*.72]);put(new THREE.CylinderGeometry(.085,.085,.03,18),0x4a2f2a,[0,1.32,.185],{ink:.012},[Math.PI/2,0,0]);rod(.018,.12,WOOD,[0,1.17,.23],{},[Math.PI/2,0,0]);ball(.075,0xffd25e,[.1,1.76,.08],[1,1,1.15],{ink:.014});ball(.055,0xffd25e,[.1,1.86,.13],undefined,{ink:.012});put(new THREE.ConeGeometry(.02,.05,6),0xf08a4b,[.1,1.86,.2],{ink:false},[Math.PI/2,0,0])}
 else if(id==='bench'){for(const s of [-1,1])put(new THREE.CylinderGeometry(.17,.17,.42,14),DEEP,[s*.46,.2,0],{paint:'wood'},[Math.PI/2,0,0]);box(1.35,.12,.46,0xdba262,[0,.42,.02]);box(1.35,.3,.09,WOOD,[0,.78,-.22],{},[-.15,0,0]);for(const s of [-1,1])rod(.05,.5,DEEP,[s*.5,.62,-.2],{},[-.15,0,0]);if(winter)box(1.2,.05,.34,top,[0,.5,.03],{paint:undefined,ink:.014})}
 else if(id==='beehive'){for(let i=0;i<5;i++){const r=[.33,.36,.33,.25,.13][i];put(new THREE.TorusGeometry(r-.06,.1,9,24),i%2?0xe8b04a:0xf2c564,[0,.34+i*.15,0],{paint:'thatch'},[Math.PI/2,0,0]);put(new THREE.CylinderGeometry(r-.05,r-.05,.14,18),0xe8b04a,[0,.34+i*.15,0],{ink:false,paint:'thatch'})}for(const x of [-.2,.2])for(const z of [-.16,.16])rod(.045,.26,DEEP,[x,.13,z]);box(.62,.07,.56,WOOD,[0,.26,0]);ball(.075,0x4a2f2a,[0,.42,.34],[1,1,.4],{ink:.01});for(const [x,y,z] of [[.36,.85,.3],[-.4,.62,.25]] as const){ball(.05,0xffd25e,[x,y,z],[1,.9,1.3],{ink:.012});ball(.035,0xf4fbff,[x,y+.055,z-.01],[1.6,.3,1],{ink:.008})}}
 else if(id==='arch'){for(const s of [-1,1]){rod(.055,1.5,0xfff1da,[s*.7,.75,.16]);rod(.055,1.5,0xfff1da,[s*.7,.75,-.16]);for(let i=0;i<4;i++)box(.06,.05,.32,0xf2dcb8,[s*.7,.3+i*.35,0])}for(const z of [-.16,.16])put(new THREE.TorusGeometry(.7,.055,8,26,Math.PI),0xfff1da,[0,1.5,z],{paint:'wood'});for(let i=0;i<13;i++){const t=i/12,a=t*Math.PI,x=Math.cos(a)*.74,y=1.5+Math.sin(a)*.74;leaves(5,[x,y,0],.26,.075,i%2?LEAF:0x5f9a45,.4,i);if(i%2)flowers([[x*1.04,y+.08,.2]],[0xf27a94,0xfff0f3])}for(const s of [-1,1])for(let i=0;i<3;i++)leaves(4,[s*.72,.35+i*.4,.05],.22,.07,LEAF,.5,i)}
 else if(id==='swing'){for(const s of [-1,1])for(const z of [-1,1])rod(.065,2,WOOD,[s*.85,.98,z*.3],{},[-z*.3,0,0]);put(new THREE.CylinderGeometry(.075,.075,2,12),DEEP,[0,1.92,0],{paint:'wood'},[0,0,Math.PI/2]);const seat=new THREE.Group();seat.position.y=1.9;for(const s of [-1,1]){const r=kit.mesh(new THREE.CylinderGeometry(.018,.018,1.4,7),0xf0dcb0,{ink:.01});r.position.set(s*.32,-.7,0);seat.add(r)}const b=kit.mesh(new RoundedBoxGeometry(.82,.08,.32,2,.03),0xe2574c,{paint:'wood',ink:.018});b.position.y=-1.42;seat.add(b);seat.userData.swings=true;g.add(seat)}
 else if(id==='well'){put(new THREE.CylinderGeometry(.62,.66,.62,22,1,true),STONE,[0,.31,0],{paint:'stone'});put(new THREE.TorusGeometry(.6,.09,8,26),tone(STONE,.2).getHex(),[0,.63,0],{paint:'plaster'},[Math.PI/2,0,0]);put(new THREE.CylinderGeometry(.56,.56,.03,22),winter?0xc6e2f2:0x5fa8d0,[0,.45,0],{ink:false});for(const s of [-1,1])rod(.06,1.25,DEEP,[s*.6,1.15,0]);put(new THREE.CylinderGeometry(.045,.045,1.2,10),WOOD,[0,1.5,0],{},[0,0,Math.PI/2]);for(const s of [-1,1])box(1.5,.08,.62,winter?top:0xc9694a,[0,1.9,s*.24],{paint:winter?undefined:'wood'},[s*.7,0,0]);rod(.015,.5,0xf0dcb0,[0,1.25,0],{ink:false});put(new THREE.CylinderGeometry(.13,.1,.18,14),WOOD,[0,.95,0],{paint:'wood'})}
 else if(id==='windmill'){put(new THREE.CylinderGeometry(.36,.56,1.5,10),0xfff1da,[0,.75,0],{paint:'plaster'});put(new THREE.CylinderGeometry(.6,.64,.22,12),STONE,[0,.11,0],{paint:'stone'});put(new THREE.ConeGeometry(.5,.55,12),winter?top:0xe2574c,[0,1.77,0],{paint:winter?undefined:'thatch'});box(.28,.5,.08,DEEP,[0,.45,.5],{},[-.12,0,0]);put(new THREE.CylinderGeometry(.1,.1,.05,16),0xffd98a,[0,1.05,.45],{glow},[Math.PI/2-.12,0,0]);const s=new THREE.Group();s.position.set(0,1.5,.52);for(let i=0;i<4;i++){const arm=new THREE.Group();arm.rotation.z=i*Math.PI/2;const r=kit.mesh(new RoundedBoxGeometry(.05,.85,.05,2,.015),DEEP,{ink:.014,paint:'wood'});r.position.y=.42;arm.add(r);const c=kit.mesh(new RoundedBoxGeometry(.24,.62,.02,2,.008),i%2?0xfff6e4:0xf5c9b0,{ink:.014});c.position.set(.13,.52,0);arm.add(c);s.add(arm)}const hub=kit.mesh(new THREE.SphereGeometry(.08,12,10),0xffc93c,{ink:.014});s.add(hub);s.userData.turns=true;g.add(s)}
 else{rod(.05,1.3,DEEP,[0,.65,0]);put(new THREE.TorusGeometry(.2,.035,8,18,Math.PI),DEEP,[.2,1.3,0],{paint:'wood'});const st=new THREE.Shape();for(let i=0;i<10;i++){const a=i/10*Math.PI*2+Math.PI/2,r=i%2?.13:.27;if(i)st.lineTo(Math.cos(a)*r,Math.sin(a)*r);else st.moveTo(Math.cos(a)*r,Math.sin(a)*r)}put(new THREE.ExtrudeGeometry(st,{depth:.08,bevelEnabled:true,bevelSize:.04,bevelThickness:.04,bevelSegments:3}),0xffd95e,[.4,1.02,-.04],{glow:dark?1:.45});rod(.012,.1,DEEP,[.4,1.31,0],{ink:false});put(new THREE.CylinderGeometry(.2,.26,.12,14),STONE,[0,.06,0],{paint:'plaster'});g.userData.lamp=1}
 return g
}
