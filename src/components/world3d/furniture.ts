import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {Kit} from './friends'
import {blade,tone} from './paint'

/** The furniture for KONO's house (store/konoFurniture) in 3D, each piece modelled after its own picture in
 * public/garden/house. A piece stands on y 0 and looks towards +z; wall pieces hang with their back at z 0 and
 * their middle at y 0. `userData.seat` is how high KONO sits on it, `userData.lamp` where its light is. */
type P=[number,number,number]
type O=Parameters<Kit['mesh']>[2]
const WOOD=0xc98842,DEEP=0xa9682f,CREAM=0xf6e6c6,GOLD=0xe9b04a,STONE=0xd9c3a0,LEAF=0x6f9f45,RED=0xb8443a

/** Squares of cloth in turn, like the quilts. */
function patchwork(colors:number[],n=4){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')!,q=256/n
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const col=colors[(x+y*3)%colors.length];g.fillStyle='#'+tone(col,0).getHexString();g.fillRect(x*q,y*q,q,q);g.strokeStyle='#'+tone(col,.45).getHexString();g.lineWidth=2.5;g.setLineDash([7,6]);g.strokeRect(x*q+6,y*q+6,q-12,q-12)}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t
}

export function furnitureFigure(id:string,kit:Kit,dark:boolean){
 const g=new THREE.Group();let into:THREE.Object3D=g
 const put=(geo:THREE.BufferGeometry,c:number,p:P,o:O={},r?:P,s?:P)=>{const m=kit.mesh(geo,c,{ink:.018,...o});m.position.set(...p);if(r)m.rotation.set(...r);if(s)m.scale.set(...s);into.add(m);return m}
 const box=(w:number,h:number,d:number,c:number,p:P,o:O={},r?:P)=>put(new RoundedBoxGeometry(w,h,d,2,Math.min(w,h,d)*.22),c,p,{paint:'wood',...o},r)
 const soft=(w:number,h:number,d:number,c:number,p:P,o:O={},r?:P)=>put(new RoundedBoxGeometry(w,h,d,4,Math.min(w,h,d)*.42),c,p,{paint:'plaster',...o},r)
 const rod=(r:number,h:number,c:number,p:P,o:O={},rot?:P)=>put(new THREE.CylinderGeometry(r,r*1.1,h,12),c,p,{paint:'wood',...o},rot)
 const ball=(r:number,c:number,p:P,s?:P,o:O={})=>put(new THREE.SphereGeometry(r,18,13),c,p,o,undefined,s)
 const turned=(pts:[number,number][],c:number,p:P=[0,0,0],o:O={})=>put(new THREE.LatheGeometry(pts.map(q=>new THREE.Vector2(...q)),26),c,p,o)
 const glow=dark?.9:.35
 const books=(w:number,p:P,seed:number)=>{const cols=[0xb8443a,0x4f7d6a,0xe0a94a,0x4a6f96,0x8a5a86,0xd9824a];let x=-w/2,i=seed;while(x<w/2-.07){const bw=.055+((i*37)%5)*.008,h=.2+((i*53)%5)*.018;if(i%6===5){for(let k=0;k<2;k++)box(.2,.05,.17,cols[(i+k)%6],[p[0]+x+.11,p[1]+.03+k*.052,p[2]],{paint:undefined,ink:.01});x+=.23}else{box(bw,h,.17,cols[i%6],[p[0]+x+bw/2,p[1]+h/2,p[2]],{paint:undefined,ink:.01});x+=bw+.004}i++}}
 const posts=(xs:number,z:number,h:number,t=.13,c=WOOD)=>{for(const sx of [-1,1])for(const sz of [-1,1])box(t,h,t,c,[sx*xs,h/2,sz*z])}
 const pillow=(c:number,p:P,r:P=[0,0,0],k=1)=>soft(.36*k,.3*k,.13*k,c,p,{},r)
 const fire=(y:number,z:number,k=1)=>{for(const [r,h,c,dz] of [[.2,.42,0xe8541c,0],[.14,.31,0xff9a24,.05],[.075,.19,0xffdf70,.1]] as const)for(const sx of h===.42?[-.13,.13,0]:[0])put(new THREE.ConeGeometry(r*k*(sx?.7:1),h*k*(sx?.75:1),10),c,[sx*k,y+h*k*(sx?.375:.5),z+dz],{glow:.8,ink:false,shadow:false});for(const a of [-.35,.35])rod(.05*k,.5*k,DEEP,[0,y+.05,z+.08],{ink:.012},[0,a,Math.PI/2])}
 const bow=(p:P,k=1)=>{for(const sx of [-1,1]){ball(.085*k,RED,[p[0]+sx*.09*k,p[1],p[2]],[1.1,.8,.55],{ink:.012});put(new THREE.CapsuleGeometry(.026*k,.1*k,3,6),RED,[p[0]+sx*.05*k,p[1]-.1*k,p[2]],{ink:.01},[0,0,sx*.4],[1,1,.6])}ball(.045*k,tone(RED,.2).getHex(),[p[0],p[1],p[2]+.03],undefined,{ink:.01})}
 const swag=(w:number,drop:number,fn:(x:number,y:number,i:number,t:number)=>void,n:number)=>{for(let i=0;i<=n;i++){const t=i/n*2-1;fn(t*w/2,-(1-t*t)*drop,i,t)}}
 const greens=(w:number,drop:number,p:P,k=1)=>{const a:THREE.BufferGeometry[]=[],b:THREE.BufferGeometry[]=[];swag(w,drop,(x,y,i)=>{for(let j=0;j<4;j++)(j%2?a:b).push(blade(new THREE.Vector3(p[0]+x,p[1]+y,p[2]+.03),new THREE.Vector3(Math.cos(j*1.6+i)*1,Math.sin(j*1.6+i)*.9,.35),new THREE.Vector3(0,.5,1),.17*k,.028*k))},Math.round(w*16));kit.clump(a,0x4f7d45,.01,into);kit.clump(b,0x6b9a52,.01,into);swag(w,drop,(x,y,i)=>{if(i%2)ball(.032*k,i%4===1?RED:0xffd36a,[p[0]+x,p[1]+y-.02,p[2]+.1],undefined,{ink:.008,glow:i%4===1?0:glow,shadow:false})},12)}
 const seat=(h:number)=>{g.userData.seat=h},lamp=(y:number)=>{g.userData.lamp=y}

 if(id==='round-rug'){
  const c=[0xdca05e,0xedcb8c,0xe0a66a,0xc97a4a,0xedcb8c,0xdca05e,0xefd49c]
  c.forEach((col,i)=>put(new THREE.TorusGeometry(.98-i*.14,.075,6,44),col,[0,.02,0],{paint:'thatch',ink:i?false:.018,shadow:false},[Math.PI/2,0,0],[1,1,.42]));put(new THREE.CylinderGeometry(.09,.09,.05,18),0xc97a4a,[0,.02,0],{paint:'thatch',ink:false,shadow:false})
 }else if(id==='bed'||id==='quilted-bed'){
  const blue=id==='quilted-bed';turned([[.98,0],[1.02,.05],[1.02,.36],[.93,.4],[.88,.36],[.88,.1]],WOOD,[0,0,0],{paint:'wood'})
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2+Math.PI/8,back=Math.sin(a)<-.3;box(.17,back?.78:.5,.17,DEEP,[Math.cos(a)*.98,back?.39:.25,Math.sin(a)*.98],{},[0,-a,0])}
  put(new THREE.TorusGeometry(.98,.075,8,26,Math.PI*.8),WOOD,[0,.66,0],{paint:'wood'},[Math.PI/2,0,Math.PI*1.1])
  put(new THREE.SphereGeometry(.9,30,14,0,Math.PI*2,0,Math.PI/2),CREAM,[0,.3,0],{paint:'plaster'},undefined,[1,.3,1])
  const quilt=new THREE.SphereGeometry(.915,30,12,0,Math.PI,0,Math.PI/2);{const uv=quilt.attributes.uv,q=quilt.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,q.getX(i)*.62+.5,q.getZ(i)*.62)}
  put(quilt,CREAM,[0,.315,-.12],{map:patchwork(blue?[0xf3ead6,0x6f92c4,0xf3ead6,0x89a9d4]:[0xf0b45a,0x9cb06a,0xf7e3bd,0xe08a55,0xf7e3bd])},undefined,[1,.33,1.12])
  pillow(CREAM,[-.3,.62,-.5],[-.75,.15,.1],1.25);pillow(blue?0x7f9fd0:0xf0a85c,[.28,.62,-.48],[-.75,-.15,-.1],1.15);seat(.56)
 }else if(id==='potted-plant'){
  turned([[.17,0],[.26,.3],[.31,.31],[.31,.41],[.25,.41],[.22,.36],[0,.36]],0xcf7d45,[0,0,0],{paint:'plaster'})
  const a:THREE.BufferGeometry[]=[],b:THREE.BufferGeometry[]=[];for(let i=0;i<17;i++){const q=i*2.4,o=.25+((i*7)%10)/14,d=new THREE.Vector3(Math.cos(q)*o,1.1-o*.55,Math.sin(q)*o),l=.42+((i*3)%5)*.05;(i%2?a:b).push(blade(new THREE.Vector3(Math.cos(q)*o*.18,.45+(i%3)*.12,Math.sin(q)*o*.18),d,new THREE.Vector3(d.x*.6,1,d.z*.6),l,.085,.22))}
  kit.clump(a,LEAF,.014,g);kit.clump(b,0x8fbe58,.014,g)
 }else if(id==='floor-lamp'){
  turned([[.23,0],[.23,.08],[.12,.13],[.05,.17]],WOOD,[0,0,0],{paint:'wood'});rod(.035,1.05,WOOD,[0,.68,0]);turned([[.31,1.12],[.15,1.52],[.13,1.52]],0xffd682,[0,0,0],{glow})
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2;rod(.012,.44,DEEP,[Math.cos(a)*.235,1.32,Math.sin(a)*.235],{ink:false},[Math.sin(a)*.38,0,-Math.cos(a)*-.38])}put(new THREE.TorusGeometry(.31,.022,7,26),DEEP,[0,1.12,0],{ink:.01},[Math.PI/2,0,0]);ball(.05,DEEP,[0,1.56,0]);lamp(1.3)
 }else if(id==='acorn-lamp'){
  turned([[.24,0],[.24,.09],[.1,.15],[.08,.27],[.18,.33]],WOOD,[0,0,0],{paint:'wood'});ball(.29,0xffd77e,[0,.58,0],[1,1.05,1],{glow});put(new THREE.SphereGeometry(.34,22,10,0,Math.PI*2,0,Math.PI/2),DEEP,[0,.7,0],{paint:'thatch'},undefined,[1,.72,1]);rod(.03,.16,DEEP,[.02,1,0],{},[0,0,-.25]);lamp(.6)
 }else if(id==='shell-lamp'){
  turned([[.23,0],[.25,.06],[.12,.16],[.06,.24],[.12,.32],[.05,.4]],GOLD,[0,0,0]);for(let i=0;i<8;i++){const a=i/8*Math.PI*2;ball(.2,0xffd682,[Math.cos(a)*.2,.56,Math.sin(a)*.2],[.85,1,.85],{glow,ink:.012})}put(new THREE.SphereGeometry(.24,20,10,0,Math.PI*2,0,Math.PI/2),0xffe0a0,[0,.62,0],{glow},undefined,[1,.8,1]);ball(.06,GOLD,[0,.85,0]);lamp(.58)
 }else if(id==='beanbag'){
  ball(.62,0xecb877,[0,.36,0],[1.06,.6,1],{paint:'plaster'});for(let i=0;i<7;i++){const a=i/7*Math.PI*2;put(new THREE.TorusGeometry(.62,.008,5,20,Math.PI/2),DEEP,[0,.36,0],{ink:false,shadow:false},[0,a,0],[1.07,.61,1.07])}
  ball(.42,0xf2c68c,[0,.62,-.26],[1.12,.86,.68],{paint:'plaster'});ball(.4,0xd98f45,[0,.56,.12],[1.02,.34,.86],{paint:'plaster'});seat(.62)
 }else if(id==='armchair'){
  posts(.52,.42,.34);soft(1.06,.34,.86,CREAM,[0,.36,0]);soft(.8,.16,.66,tone(CREAM,.35).getHex(),[0,.57,.06]);soft(.94,.72,.24,CREAM,[0,.86,-.34],{},[-.12,0,0]);for(const x of [-.22,0,.22])ball(.025,DEEP,[x,.95,-.22],undefined,{ink:false})
  for(const sx of [-1,1]){soft(.2,.38,.8,CREAM,[sx*.5,.62,.02]);box(.14,.14,.2,WOOD,[sx*.52,.76,.42]);box(.12,.8,.12,WOOD,[sx*.5,.96,-.4],{},[-.12,0,0])}box(1.06,.12,.13,WOOD,[0,1.31,-.44],{},[-.12,0,0]);seat(.64)
 }else if(id==='shell-armchair'){
  for(const sx of [-1,1])for(const z of [-.3,.32])turned([[.05,0],[.09,.05],[.05,.12],[.07,.26]],0xd9a35c,[sx*.38,0,z],{});put(new THREE.CylinderGeometry(.58,.48,.26,24),0xd9a35c,[0,.36,0],{paint:'thatch'});soft(.86,.2,.78,0x8fd0cd,[0,.56,.06])
  for(let i=0;i<7;i++){const a=(i-3)*.32;put(new THREE.CapsuleGeometry(.125,.46,5,12),i%2?0x9ed8d4:0x84c6c6,[Math.sin(a)*.5,.93+Math.cos(a)*.16,-.33+Math.abs(a)*.12],{paint:'plaster',ink:.014},[-.16,0,-a*.75],[1,1,.6]);ball(.12,0xf0cd96,[Math.sin(a)*.66,1.12+Math.cos(a)*.24,-.42+Math.abs(a)*.14],[1,1,.6],{paint:'thatch',ink:.012})}
  for(const sx of [-1,1])put(new THREE.CapsuleGeometry(.12,.46,5,12),0xe0ad68,[sx*.55,.66,.06],{paint:'thatch'},[Math.PI/2-.15,0,0]);seat(.65)
 }else if(id==='leaf-armchair'){
  for(const sx of [-1,1])for(const z of [-.26,.3])put(new THREE.CapsuleGeometry(.055,.16,4,8),DEEP,[sx*.36,.11,z],{paint:'wood'},[0,0,sx*.3]);ball(.52,0x6d9c3c,[0,.42,.02],[1.06,.42,.86],{paint:'leaf'});ball(.42,0x8fbd4c,[0,.56,.08],[1,.3,.84],{paint:'leaf'})
  const l=new THREE.Shape();l.moveTo(-.44,-.35);l.bezierCurveTo(-.72,.2,-.34,.55,0,.92);l.bezierCurveTo(.34,.55,.72,.2,.44,-.35);l.closePath();put(new THREE.ExtrudeGeometry(l,{depth:.1,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:3,curveSegments:14}),0x7fb045,[0,.82,-.42],{paint:'plaster'},[-.16,0,0])
  rod(.018,1,0xb6d67a,[0,1,-.28],{ink:false,shadow:false},[-.16,0,0]);for(const sx of [-1,1])for(const y of [.72,.95,1.18])rod(.011,.38,0xb6d67a,[sx*.15,y+.06,-.29-(y-.72)*.14],{ink:false,shadow:false},[-.16,0,-sx*1]);for(const sx of [-1,1])put(new THREE.CapsuleGeometry(.13,.42,5,12),0x6d9c3c,[sx*.53,.66,.06],{paint:'leaf'},[Math.PI/2-.2,0,0]);seat(.63)
 }else if(id==='knitted-armchair'){
  const wool=0xf1e2c4;for(const sx of [-1,1])for(const z of [-.3,.34])rod(.06,.2,WOOD,[sx*.4,.1,z],{},[0,0,sx*.15]);soft(1.12,.36,.9,wool,[0,.36,0],{paint:'fur'});soft(.84,.18,.7,tone(wool,.3).getHex(),[0,.58,.08],{paint:'fur'});soft(1.02,.78,.34,wool,[0,.92,-.32],{paint:'fur'},[-.12,0,0])
  for(const sx of [-1,1])put(new THREE.CapsuleGeometry(.18,.52,6,14),wool,[sx*.55,.66,.06],{paint:'fur'},[Math.PI/2,0,0]);pillow(0x7fa3d2,[.1,.85,-.05],[-.3,.2,.15],1.1);seat(.66)
 }else if(id==='quilt-rocker'){
  for(const sx of [-1,1]){put(new THREE.TorusGeometry(1.1,.045,7,22,.95),DEEP,[sx*.4,1.14,0],{paint:'wood'},[0,Math.PI/2,-Math.PI/2-.475]);for(const z of [-.32,.32])rod(.04,.62,WOOD,[sx*.4,.37,z]);box(.13,.07,.76,WOOD,[sx*.42,.74,.06]);rod(.035,.2,WOOD,[sx*.4,.63,.34]);box(.09,.95,.09,WOOD,[sx*.38,.98,-.38],{},[-.18,0,0])}
  soft(.78,.15,.74,0xe6cfa6,[0,.5,.02]);for(let i=-1;i<=1;i++)box(.07,.72,.05,WOOD,[i*.2,.92,-.37],{},[-.18,0,0]);box(.86,.13,.1,WOOD,[0,1.4,-.46],{},[-.18,0,0])
  put(new RoundedBoxGeometry(.6,.62,.16,3,.05),RED,[0,1.18,-.39],{map:patchwork([0xb8443a,0xf0dfb8,0x5f7d4a,0xe0bd7a],4)},[-.18,0,0]);seat(.58)
 }else if(id==='toy-chest'){
  box(1.1,.5,.66,WOOD,[0,.27,0]);put(new THREE.CylinderGeometry(.34,.34,1.08,22,1,false,0,Math.PI),0xd69348,[0,.52,0],{paint:'wood'},[0,0,Math.PI/2],[.72,1,.98]);for(const x of [-.46,.46]){box(.12,.56,.72,DEEP,[x,.28,0]);put(new THREE.TorusGeometry(.335,.05,6,18,Math.PI),DEEP,[x,.52,0],{paint:'wood'},[0,Math.PI/2,0],[1,.74,1])}
  box(.2,.22,.06,GOLD,[0,.5,.35],{paint:undefined});ball(.035,DEEP,[0,.49,.39],undefined,{ink:false})
 }else if(id==='cocoa-hutch'){
  box(1.06,.66,.5,WOOD,[0,.36,0]);for(const sx of [-1,1]){box(.4,.46,.05,0xd69a55,[sx*.23,.36,.255]);ball(.03,DEEP,[sx*.06,.38,.3]);box(.12,1.6,.5,DEEP,[sx*.52,.8,-.02])}box(1.12,.08,.56,0xdba262,[0,.72,0]);box(.94,.8,.06,tone(WOOD,-.2).getHex(),[0,1.14,-.2]);box(.96,.06,.36,WOOD,[0,1.2,-.05])
  put(new THREE.CylinderGeometry(.56,.56,.42,22,1,false,-Math.PI/2,Math.PI),WOOD,[0,1.52,-.04],{paint:'wood'},[-Math.PI/2,0,0],[1,1,.4]);for(const x of [-.28,-.06]){turned([[.07,0],[.08,.14],[.065,.14],[.06,.02]],0xfff6e4,[x,.77,.08],{});put(new THREE.TorusGeometry(.04,.012,6,12),0xfff6e4,[x+.095,.84,.08],{ink:.008})}
  turned([[.12,0],[.14,.12],[.09,.27],[.1,.29],[0,.34]],RED,[.26,.76,.04],{});put(new THREE.ConeGeometry(.035,.14,8),RED,[.13,.92,.04],{ink:.01},[0,0,.8]);books(.6,[-.1,1.24,-.04],3)
 }else if(id==='stocking-hearth'||id==='fireplace'||id==='hearth'){
  const sock=id==='stocking-hearth',st=sock?0xb9987c:STONE,w=id==='hearth'?1.1:1.42
  for(const sx of [-1,1])box(.34,.98,.6,st,[sx*(w/2-.17),.55,0],{paint:'stone'});box(w,.3,.6,st,[0,1,0],{paint:'stone'});box(w-.5,.8,.1,0x4a2f2a,[0,.5,-.2],{paint:undefined,ink:false})
  put(new THREE.TorusGeometry(w/2-.32,.09,7,18,Math.PI),tone(st,.25).getHex(),[0,.62,.3],{paint:'plaster'});box(w+.24,.14,.86,tone(st,.15).getHex(),[0,.07,.06],{paint:'plaster'});box(w+.24,.15,.74,DEEP,[0,1.22,.02]);fire(.15,.02,id==='hearth'?.85:1)
  if(!sock){box(w*.62,.5,.46,st,[0,1.54,-.04],{paint:'stone'});box(w*.72,.12,.56,id==='hearth'?tone(st,.2).getHex():DEEP,[0,1.84,-.04])}
  else{const cs=[RED,0xf3e7cf,RED];cs.forEach((c,i)=>{const x=(i-1)*.32;put(new THREE.CapsuleGeometry(.06,.15,4,8),c,[x,1.03,.41],{ink:.012});put(new THREE.CapsuleGeometry(.055,.1,4,8),c,[x+.05,.91,.43],{ink:.012},[0,0,1.25]);put(new THREE.CylinderGeometry(.078,.078,.07,12),i===1?RED:0xfff6e8,[x,1.14,.41],{ink:.01})})
   for(const [x,h] of [[-.42,.2],[-.26,.28]] as const){rod(.05,h,0xfff3d9,[x,1.3+h/2,.04],{paint:undefined});put(new THREE.ConeGeometry(.025,.07,7),0xffb545,[x,1.34+h,.04],{glow:.9,ink:false})}for(const [y,c] of [[1.33,0x5f7d4a],[1.4,RED],[1.46,0xe0bd7a]] as const)box(.34,.065,.24,c,[.34,y,.04],{paint:undefined,ink:.01});greens(.5,.02,[-.34,1.32,.16],.8)}
  g.userData.fire=true;lamp(.5)
 }else if(id==='evergreen-garland'){greens(1.7,.34,[0,.16,.05],1.15);bow([0,-.2,.18],1.2)
 }else if(id==='string-lights'){
  put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length:13},(_,i)=>{const t=i/6-1;return new THREE.Vector3(t*.85,.18-(1-t*t)*.36,.06)})),30,.014,6),0x7a4a30,[0,0,0],{ink:false});for(const sx of [-1,1])box(.12,.2,.09,WOOD,[sx*.88,.2,.04]);swag(1.4,.3,(x,y,i)=>{if(i%1===0){rod(.024,.06,GOLD,[x,y+.08,.07],{paint:undefined,ink:.008});ball(.065,0xffe9b4,[x,y+.01,.07],undefined,{glow:dark?1:.5,ink:.01})}},5);lamp(0)
 }else if(id==='gingerbread-house'){
  const ginger=0xc07a42,ice=0xfff8ee;put(new THREE.CylinderGeometry(.5,.53,.09,22),ice,[0,.045,0],{});const wall=new THREE.Shape([new THREE.Vector2(-.3,0),new THREE.Vector2(.3,0),new THREE.Vector2(.3,.34),new THREE.Vector2(0,.68),new THREE.Vector2(-.3,.34)]);put(new THREE.ExtrudeGeometry(wall,{depth:.5,bevelEnabled:false}),ginger,[0,.08,-.25],{})
  for(const sx of [-1,1]){box(.52,.07,.66,tone(ginger,-.22).getHex(),[sx*.19,.62,0],{paint:'thatch'},[0,0,-sx*.84]);for(let i=0;i<5;i++)ball(.052,ice,[sx*.38,.42,-.28+i*.14],undefined,{ink:.008});for(let i=0;i<5;i++)ball(.04,i%2?RED:0x8fbe58,[sx*(.06+i*.075),.8-i*.085,.335],undefined,{ink:.008})}
  const door=new THREE.Shape();door.moveTo(-.085,0);door.lineTo(-.085,.17);door.absarc(0,.17,.085,Math.PI,0,true);door.lineTo(.085,0);put(new THREE.ExtrudeGeometry(door,{depth:.02,bevelEnabled:true,bevelSize:.012,bevelThickness:.01,bevelSegments:2}),RED,[0,.09,.25],{ink:.01});put(new THREE.TorusGeometry(.105,.02,6,14,Math.PI),ice,[0,.26,.265],{ink:false});for(const sx of [-1,1])box(.11,.11,.02,0xffd98a,[sx*.2,.32,.26],{paint:undefined,glow,ink:.01});box(.12,.24,.12,ginger,[.16,.86,-.08]);ball(.085,ice,[.16,.98,-.08],[1,.5,1],{ink:.01})
 }else if(id==='bookshelf'||id==='holiday-bookshelf'){
  box(1.1,.12,.46,DEEP,[0,.08,0]);box(.98,1.36,.05,tone(WOOD,-.25).getHex(),[0,.76,-.19]);for(const sx of [-1,1]){box(.13,1.5,.46,WOOD,[sx*.52,.78,0]);box(.17,.12,.5,DEEP,[sx*.52,1.5,0])}for(const y of [.14,.56,.98])box(.95,.06,.4,WOOD,[0,y,0]);put(new THREE.CylinderGeometry(.6,.6,.44,22,1,false,-Math.PI/2,Math.PI),WOOD,[0,1.42,0],{paint:'wood'},[-Math.PI/2,0,0],[.95,1,.34])
  books(.86,[0,.17,.03],1);books(.86,[0,.59,.03],4);books(.86,[0,1.01,.03],8);if(id==='holiday-bookshelf'){greens(1,.12,[0,1.44,.22],.85);bow([0,1.36,.32],.8)}
 }else if(id==='log-bookshelf'){
  for(const x of [-.5,.5])rod(.14,.72,DEEP,[x,.13,0],{},[Math.PI/2,0,0]);put(new THREE.CylinderGeometry(.5,.5,1.5,26,1,true,.95,Math.PI*2-1.9),0xb67a3e,[0,.68,0],{paint:'wood'},[0,0,Math.PI/2]);
  box(1.4,.8,.06,tone(DEEP,-.2).getHex(),[0,.68,-.22],{ink:false});for(const sx of [-1,1]){put(new THREE.CylinderGeometry(.5,.5,.09,26),0xe6b672,[sx*.76,.68,0],{paint:'thatch'},[0,0,Math.PI/2]);put(new THREE.TorusGeometry(.28,.012,5,22),DEEP,[sx*.81,.68,0],{ink:false},[0,Math.PI/2,0])}
  box(1.42,.05,.5,WOOD,[0,.36,.06]);box(1.42,.05,.56,WOOD,[0,.7,.06]);books(1.3,[0,.39,.14],2);books(1.3,[0,.73,.14],7);kit.clump([[-.5,.9],[.55,1]].flatMap(([x,k])=>[-1,1].map(sx=>blade(new THREE.Vector3(x,1.17,0),new THREE.Vector3(sx,.9,.2),new THREE.Vector3(0,1,.4),.24*k,.07))),LEAF,.012,g)
 }else if(id==='desk'){
  box(1.6,.1,.76,0xd69a55,[0,.78,0]);box(.46,.66,.64,WOOD,[.5,.38,0]);for(const y of [.24,.5]){box(.36,.2,.04,0xdba262,[.5,y,.33]);ball(.028,GOLD,[.5,y,.37])}for(const z of [-.28,.28])box(.12,.74,.12,DEEP,[-.7,.37,z]);box(1.4,.34,.05,DEEP,[0,.56,-.3])
  into=new THREE.Group();into.position.set(-.5,.83,-.1);g.add(into);turned([[.1,0],[.1,.03],[.02,.05]],GOLD);rod(.016,.34,GOLD,[0,.2,0],{paint:undefined});turned([[.17,.34],[.06,.5],[.05,.5]],0xffd682,[0,0,0],{glow});ball(.025,GOLD,[0,.52,0]);into=g;box(.3,.03,.22,0xfffdf4,[.05,.845,.08],{paint:undefined,ink:.01},[0,.2,0]);lamp(1.2)
 }else if(id==='window-seat'){
  box(1.74,.4,.68,WOOD,[0,.22,0]);box(.7,.24,.04,0xd69a55,[-.4,.22,.34]);box(.7,.24,.04,0xd69a55,[.4,.22,.34]);soft(1.6,.18,.62,CREAM,[0,.5,.02]);box(1.7,.12,.12,WOOD,[0,1.08,-.32]);for(let i=-3;i<=3;i++)box(.07,.56,.06,WOOD,[i*.22,.78,-.32]);for(const sx of [-1,1]){box(.13,1.16,.13,DEEP,[sx*.84,.58,-.3]);box(.13,.86,.13,DEEP,[sx*.84,.43,.3]);box(.1,.1,.7,WOOD,[sx*.84,.86,0])}
  pillow(0x9cb06a,[-.55,.75,-.14],[-.3,.35,.1]);pillow(0xf0cd96,[-.26,.72,-.16],[-.3,.1,-.1],.9);pillow(0x9cb06a,[.55,.75,-.14],[-.3,-.35,-.1]);seat(.6)
 }else if(id==='snack-fridge'){
  soft(.86,1.24,.7,0xf6d9c4,[0,.68,0],{});box(.78,.03,.02,0xc98f78,[0,.92,.355],{paint:undefined,ink:false});box(.06,.26,.07,GOLD,[-.31,.7,.38],{paint:undefined});box(.06,.14,.07,GOLD,[-.31,1.07,.38],{paint:undefined});for(const sx of [-1,1])for(const z of [-.24,.24])ball(.06,DEEP,[sx*.32,.05,z]);ball(.05,0xe2574c,[.18,1.08,.36],[1,1,.4],{ink:.01});ball(.045,0x8fbe58,[.06,.76,.36],[1,1,.4],{ink:.01})
 }else if(id==='music-player'){
  box(.8,.44,.68,WOOD,[0,.25,0]);box(.88,.08,.76,DEEP,[0,.05,0]);box(.44,.22,.03,tone(DEEP,-.25).getHex(),[-.1,.26,.345],{paint:'thatch'});ball(.035,GOLD,[.26,.26,.36]);put(new THREE.CylinderGeometry(.27,.27,.03,26),0x3a2a2e,[.03,.5,.05],{ink:.012});put(new THREE.CylinderGeometry(.09,.09,.036,18),RED,[.03,.502,.05],{ink:false})
  put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-.28,.48,-.22),new THREE.Vector3(-.3,.75,-.26),new THREE.Vector3(-.14,.92,-.2)]),14,.035,8),GOLD,[0,0,0]);const horn=new THREE.LatheGeometry(([[.04,0],[.07,.14],[.16,.3],[.34,.42],[.36,.43],[.15,.28]] as const).map(q=>new THREE.Vector2(...q)),22);put(horn,GOLD,[-.17,.9,-.2],{paint:'plaster'},[.95,0,-.35])
 }else if(id==='wall-clock'){
  put(new THREE.TorusGeometry(.4,.075,9,32),WOOD,[0,0,.07],{paint:'wood'});put(new THREE.CylinderGeometry(.39,.39,.05,30),0xfff4da,[0,0,.05],{ink:false},[Math.PI/2,0,0]);for(let i=0;i<4;i++){const a=i*Math.PI/2;box(.17,.17,.15,DEEP,[Math.cos(a)*.4,Math.sin(a)*.4,.08])}
  for(let i=0;i<12;i++)if(i%3){const a=i/12*Math.PI*2;ball(.016,DEEP,[Math.cos(a)*.29,Math.sin(a)*.29,.085],undefined,{ink:false})}box(.04,.26,.025,DEEP,[-.06,.08,.1],{paint:undefined,ink:false},[0,0,.7]);box(.035,.33,.025,DEEP,[.1,-.09,.11],{paint:undefined,ink:false},[0,0,.85]);ball(.035,GOLD,[0,0,.12]);put(new THREE.TorusGeometry(.07,.022,7,16),GOLD,[0,.5,.07])
 }else if(id==='picture-frame'){
  box(.72,.88,.05,0xfff1d4,[0,0,.03],{paint:undefined,ink:false});for(const sx of [-1,1])box(.12,.98,.1,WOOD,[sx*.36,0,.05]);for(const sy of [-1,1])box(.88,.12,.12,WOOD,[0,sy*.44,.05])
  // A little drawing of the island
  put(new THREE.CircleGeometry(.1,20),0xffd36a,[.14,.2,.065],{ink:false,shadow:false});put(new THREE.CircleGeometry(.26,24,0,Math.PI),0x9cc05c,[-.02,-.22,.066],{ink:false,shadow:false});put(new THREE.PlaneGeometry(.6,.17),0x7fb6d9,[0,-.3,.064],{ink:false,shadow:false});put(new THREE.CircleGeometry(.075,18),0xffe3bd,[-.05,.06,.07],{ink:false,shadow:false})
 }else if(id==='driftwood-table'||id==='pine-table'){
  put(new THREE.CylinderGeometry(.72,.7,.12,32),0xdba262,[0,.56,0],{paint:'wood'});for(let i=0;i<4;i++){const a=i/4*Math.PI*2+.78;put(new THREE.CylinderGeometry(.08,.11,.54,10),DEEP,[Math.cos(a)*.47,.26,Math.sin(a)*.47],{paint:'wood'},[Math.sin(a)*.14,0,-Math.cos(a)*-.14])}
  if(id==='pine-table')for(let i=0;i<3;i++)box(.5,.012,.03,DEEP,[0,.625,0],{paint:undefined,ink:false},[0,i*Math.PI/3,0]);else for(const a of [0,Math.PI/2])box(.8,.07,.08,WOOD,[0,.24,0],{},[0,a+.78,0])
 }else if(id==='hammock'){
  for(const sx of [-1,1]){rod(.06,1.08,WOOD,[sx*.915,.58,0],{},[0,0,-sx*.33]);ball(.075,DEEP,[sx*1.09,1.1,0]);box(.15,.1,.9,DEEP,[sx*.74,.06,0])}box(1.6,.1,.13,WOOD,[0,.08,0])
  const cloth=new THREE.CylinderGeometry(.74,.74,.7,22,1,true,-1.05,2.1),uv=cloth.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)*1.6,uv.getX(i)*.4);const stripes=patchwork([0xffe2b8,0xffb9a0,0xbfe0d0,0xfff2d6],4);const m=put(cloth,CREAM,[0,1.12,0],{map:stripes,ink:false},[Math.PI/2,0,0]);(m.material as THREE.Material).side=THREE.DoubleSide
  for(const sx of [-1,1])for(const z of [-.28,0,.28])rod(.01,.42,0xfff0d4,[sx*.86,.91,z*.55],{ink:false},[0,0,-sx*.95]);seat(.5)
 }else{
  // The mushroom stool
  for(let i=0;i<4;i++){const a=i/4*Math.PI*2+.78;put(new THREE.CylinderGeometry(.075,.11,.46,10),WOOD,[Math.cos(a)*.34,.22,Math.sin(a)*.34],{paint:'wood'},[-Math.sin(a)*.2,0,Math.cos(a)*.2])}put(new THREE.CylinderGeometry(.47,.45,.1,26),DEEP,[0,.44,0],{paint:'wood'});put(new THREE.SphereGeometry(.55,28,12,0,Math.PI*2,0,Math.PI*.58),0xe2513f,[0,.48,0],{paint:'plaster'},undefined,[1,.62,1])
  for(const [a,e,r] of [[0,.5,.13],[1.2,.75,.1],[2.3,.5,.14],[3.5,.7,.1],[4.4,.45,.13],[5.4,.8,.1]] as const)ball(r,0xfff1d8,[Math.cos(a)*Math.cos(e)*.53,.48+Math.sin(e)*.335,Math.sin(a)*Math.cos(e)*.53],[1,.35,1],{ink:false,shadow:false}).rotation.set(Math.sin(a)*(1.3-e),0,-Math.cos(a)*(1.3-e));ball(.05,0xfff1d8,[0,.825,0]);seat(.8)
 }
 return g
}
