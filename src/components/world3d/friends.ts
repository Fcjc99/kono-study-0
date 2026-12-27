import * as THREE from 'three'
import {around,blade,tone,type Paint} from './paint'

/** KONO's eight friends as small 3D figures, each modelled after its own picture (public/garden/friends): the same
 * colours, markings and outline, a little rounder. They look towards +z. */
type Opts={glow?:number;map?:THREE.Texture;paint?:Paint;ink?:number|false;shadow?:boolean;behind?:number}
export type Kit={
 mesh:(geo:THREE.BufferGeometry,color:number,o?:Opts)=>THREE.Mesh
 clump:(list:THREE.BufferGeometry[],color:number,ink:number|false,into:THREE.Object3D)=>void
 /** Glossy eyes that blink: height, how far forward, half the gap, size, and rosy cheeks or not */
 face:(g:THREE.Object3D,y:number,z:number,gap:number,r:number,cheeks?:boolean)=>void
}
type P=[number,number,number]
const SIDES=[-1,1] as const,DARK=0x4a2f38

export function friendFigure(id:string,kit:Kit){
 const g=new THREE.Group(),put=(m:THREE.Mesh,p:P,s?:P,r?:P)=>{m.position.set(...p);if(s)m.scale.set(...s);if(r)m.rotation.set(...r);g.add(m);return m}
 // The pole of the ball faces forward, so the painted fur combs back from the nose
 const ball=(r:number,c:number,p:P,s:P=[1,1,1],o:Opts={})=>put(kit.mesh(new THREE.SphereGeometry(r,22,16).rotateX(Math.PI/2),c,{paint:'fur',ink:.02,...o}),p,s)
 const patch=(r:number,c:number,p:P,s:P)=>ball(r,c,p,s,{ink:false,shadow:false})
 const cone=(r:number,h:number,c:number,p:P,rot:P,s:P=[1,1,1],o:Opts={})=>put(kit.mesh(new THREE.ConeGeometry(r,h,14),c,{ink:.02,...o}),p,s,rot)
 const tube=(pts:P[],r:number,c:number,o:Opts={})=>put(kit.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))),18,r,9),c,{ink:.02,...o}),[0,0,0])
 const legs=(c:number,x:number,z:number,h:number,r:number,foot=c)=>{for(const sx of SIDES)for(const sz of SIDES){put(kit.mesh(new THREE.CylinderGeometry(r,r*.92,h,10),c,{ink:.018}),[sx*x,h/2+.03,sz*z]);ball(r*1.2,foot,[sx*x,.055,sz*z+.03],[1,.6,1.2],{ink:.018})}}
 const smile=(y:number,z:number,c=DARK)=>{for(const sx of SIDES)put(kit.mesh(new THREE.TorusGeometry(.03,.009,5,10,Math.PI),c,{ink:false,shadow:false}),[sx*.03,y,z],undefined,[0,0,Math.PI])}
 const nose=(c:number,p:P,r=.035)=>put(kit.mesh(new THREE.SphereGeometry(r,10,8),c,{ink:false,shadow:false}),p,[1.35,.9,.8])
 let tall:number

 if(id==='cat'||id==='fox'){
  const fox=id==='fox',coat=fox?0xef8534:0xf3b26a,cream=fox?0xfff0dc:0xffe2bd,stripe=0xb97a4a
  legs(fox?0xb95a2a:coat,.15,.2,.26,.07,fox?0x5a3436:cream)
  ball(.27,coat,[0,.42,-.02],[.98,.92,1.4]);patch(.17,cream,[0,.38,.27],[1,1.1,.75])
  ball(.31,coat,[0,.76,.3],[1.08,.92,.95])
  if(fox)for(const sx of SIDES)patch(.16,cream,[sx*.17,.68,.46],[.95,.72,.75])
  patch(.115,cream,[0,.685,.555],[1.3,.8,.7]);nose(fox?DARK:0x9c4f45,[0,.735,.635]);smile(.685,.63)
  for(const sx of SIDES){const w=fox?.13:.125,h=fox?.32:.25,y=fox?1.09:1.06
   cone(w,h,coat,[sx*.19,y,.25],[0,0,-sx*.28],[1,1,.6],{paint:'fur'});cone(w*.6,h*.62,0xf3a59a,[sx*.188,y-.035,.302],[0,0,-sx*.28],[1,1,.4],{ink:false,shadow:false})
   if(fox)cone(w*.5,h*.42,DARK,[sx*.225,y+.105,.25],[0,0,-sx*.28],[1.05,1,.72],{ink:.014})}
  if(fox){tube([[0,.48,-.36],[0,.56,-.58],[0,.78,-.7]],.075,coat,{paint:'fur'});ball(.155,coat,[0,.82,-.7],[.95,1.5,.95]);ball(.105,0xfffaf0,[0,1.02,-.68],[1,1.3,1],{ink:.018})}
  else{
   for(const [z,r] of [[-.24,.265],[-.09,.275],[.06,.272]] as const)put(kit.mesh(new THREE.TorusGeometry(r,.024,6,18,1.5),stripe,{ink:false,shadow:false}),[0,.42,z],[.99,.93,1.5],[0,0,Math.PI/2-.75])
   for(const [x,l] of [[-.09,.09],[0,.14],[.09,.09]] as const)put(kit.mesh(new THREE.CapsuleGeometry(.018,l,3,6),stripe,{ink:false,shadow:false}),[x,1.02,.4],undefined,[-1.15,0,0])
   tube([[0,.5,-.36],[0,.62,-.56],[0,.92,-.6],[.05,1.12,-.5],[.14,1.08,-.38]],.05,coat);ball(.056,stripe,[.145,1.07,-.37],[1,1,1],{ink:.018})
  }
  kit.face(g,.785,.555,.155,.05);tall=1.3
 }else if(id==='duck'){
  for(const sx of SIDES)ball(.085,0xf2a93a,[sx*.13,.045,.1],[1,.42,1.5],{ink:.018})
  ball(.33,0xf1ecf2,[0,.34,-.06],[.95,.82,1.35]);ball(.26,0x7d4b42,[0,.35,.2],[1.06,.98,.95])
  for(const sx of SIDES)ball(.2,0xd3cadb,[sx*.27,.38,-.12],[.42,.72,1.45])
  cone(.12,.3,0xf1ecf2,[0,.54,-.5],[-2.15+Math.PI,0,0],[1,1,.6],{paint:'fur'})
  put(kit.mesh(new THREE.CylinderGeometry(.13,.17,.24,14),0x5d9a48,{ink:.02}),[0,.66,.24]);put(kit.mesh(new THREE.TorusGeometry(.155,.035,8,20),0xfffaf0,{ink:.014}),[0,.575,.235],undefined,[Math.PI/2,0,0])
  ball(.235,0x5d9a48,[0,.88,.27],[1,.96,1.02])
  ball(.12,0xf7c948,[0,.83,.53],[1,.42,1.3],{ink:.018,paint:undefined});ball(.09,0xeeb03a,[0,.795,.5],[1,.34,1.25],{ink:.014,paint:undefined})
  kit.face(g,.92,.465,.115,.042);tall=1.22
 }else if(id==='frog'){
  const green=0x54cf94
  for(const sx of SIDES){ball(.15,green,[sx*.33,.13,-.02],[.8,.85,1.3]);ball(.08,0x8fe0b0,[sx*.24,.05,.33],[1.1,.5,1.25],{ink:.018})}
  ball(.42,green,[0,.4,0],[1,.86,.9]);patch(.37,0xf0c673,[0,.315,.085],[.98,.72,.88])
  for(const sx of SIDES){ball(.165,green,[sx*.2,.78,.1]);patch(.13,0xffdf4d,[sx*.205,.8,.18],[1,1,.75]);nose(0x2f6a55,[sx*.045,.6,.375],.014)}
  put(kit.mesh(new THREE.TorusGeometry(.17,.011,6,22,2),DARK,{ink:false,shadow:false}),[0,.655,.352],[1,.75,1],[-.12,0,Math.PI+.57])
  kit.face(g,.805,.255,.205,.07,false);for(const sx of SIDES)patch(.055,0xff9fa0,[sx*.255,.545,.315],[1.2,.6,.35]);tall=1.2
 }else if(id==='bunny'){
  const coat=0xe6dee8,pink=0xe88f9c
  for(const sx of SIDES){ball(.13,coat,[sx*.2,.13,-.1],[.75,.9,1.3]);ball(.075,0xfffaf6,[sx*.19,.05,.14],[1,.6,1.6],{ink:.018});ball(.065,0xfffaf6,[sx*.1,.27,.28],[.9,1.25,.9],{ink:.018})}
  ball(.29,coat,[0,.34,-.02],[.98,1.02,1.08]);patch(.19,0xfffaf6,[0,.33,.17],[1,1.1,.7]);ball(.12,0xfffdfa,[0,.33,-.35])
  ball(.28,coat,[0,.78,.12],[1.06,.94,1]);patch(.1,0xfffdfa,[0,.7,.35],[1.35,.78,.7]);nose(pink,[0,.74,.425],.03);smile(.695,.415)
  for(const sx of SIDES){put(kit.mesh(new THREE.CapsuleGeometry(.082,.34,6,14),coat,{paint:'fur',ink:.02}),[sx*.13,1.2,-.02],[1,1,.62],[-.3,0,-sx*.2]);put(kit.mesh(new THREE.CapsuleGeometry(.045,.26,5,10),pink,{ink:false,shadow:false}),[sx*.131,1.2,.03],[1,1,.45],[-.3,0,-sx*.2])}
  kit.face(g,.8,.36,.14,.05);tall=1.6
 }else if(id==='hedgehog'){
  const skin=0xf3c49a,spine=0x95604f
  for(const sx of SIDES)for(const z of [-.16,.2])ball(.075,skin,[sx*.17,.055,z],[1,.65,1.25],{ink:.018})
  ball(.3,skin,[0,.3,.06],[1,.85,1.2]);ball(.36,spine,[0,.4,-.1],[1.02,.95,1.05])
  const dark:THREE.BufferGeometry[]=[],light:THREE.BufferGeometry[]=[],mid=new THREE.Vector3(0,.4,-.1)
  around(170).forEach((d,i)=>{if(d.y<-.45||d.z>.62)return;(i%3?dark:light).push(blade(mid.clone().add(new THREE.Vector3(d.x*.35,d.y*.33,d.z*.36)),d.clone().add(new THREE.Vector3(0,.1,-.55)),d,.2,.034,.9))})
  kit.clump(dark,spine,.013,g);kit.clump(light,tone(spine,.3).getHex(),.013,g)
  cone(.135,.26,skin,[0,.33,.5],[Math.PI/2,0,0],[1.1,1,.95],{paint:'fur'});nose(DARK,[0,.335,.635],.045)
  for(const sx of SIDES){ball(.085,skin,[sx*.21,.55,.26],[1,1,.55],{ink:.018});patch(.05,0xe59a86,[sx*.212,.55,.3],[1,1,.5])}
  kit.face(g,.455,.462,.115,.045);tall=1.05
 }else if(id==='turtle'){
  const skin=0xb9dc82,shell=0x3f9a8c,line=0x9be08a
  for(const sx of SIDES)for(const z of [-.24,.22])ball(.12,skin,[sx*.26,.09,z],[1,.85,1.15])
  ball(.36,skin,[0,.21,0],[1.02,.4,1.12]);cone(.05,.16,skin,[0,.2,-.46],[-1.75,0,0],[1,1,1],{paint:'fur'})
  put(kit.mesh(new THREE.SphereGeometry(.4,26,14,0,Math.PI*2,0,Math.PI/2),shell,{paint:'plaster',ink:.024}),[0,.24,-.02],[1,.95,1.1])
  put(kit.mesh(new THREE.TorusGeometry(.4,.045,8,30),line,{ink:.018}),[0,.25,-.02],[1,1.1,1],[Math.PI/2,0,0])
  // Plates: a ring near the top, with seams running down from it
  put(kit.mesh(new THREE.TorusGeometry(.215,.014,6,24),line,{ink:false,shadow:false}),[0,.565,-.02],[1,1.1,1],[Math.PI/2,0,0])
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2+.52,on=(e:number):P=>[Math.cos(a)*Math.cos(e)*.405,.24+Math.sin(e)*.385,-.02+Math.sin(a)*Math.cos(e)*.445];tube([on(.12),on(.55),on(1)],.013,line,{ink:false,shadow:false})}
  ball(.2,skin,[0,.42,.52],[1.05,.98,1]);smile(.375,.72);kit.face(g,.45,.695,.1,.043);tall=1.1
 }else{
  // The owl
  const coat=0x8a6650,deep=0x6d4a42
  for(const sx of SIDES)ball(.085,0xf0a58a,[sx*.12,.045,.12],[1.1,.5,1.4],{ink:.018})
  ball(.34,coat,[0,.44,0],[1,1.18,.92]);patch(.27,0xffd9b4,[0,.36,.125],[.98,1.1,.78])
  const speck:THREE.BufferGeometry[]=[];for(const [x,y] of [[-.09,.42],[.09,.42],[0,.33],[-.1,.25],[.1,.25]] as const)speck.push(blade(new THREE.Vector3(x,y,.325-Math.abs(y-.38)*.16-Math.abs(x)*.12),new THREE.Vector3(0,-1,.05),new THREE.Vector3(0,.2,1),.07,.022));kit.clump(speck,0xe0a47e,false,g)
  for(const sx of SIDES){ball(.2,deep,[sx*.32,.45,-.02],[.42,1.35,.85]);cone(.1,.22,deep,[sx*.23,1.02,.03],[0,0,-sx*.62],[1,1,.7],{paint:'fur'})}
  ball(.3,coat,[0,.82,.03],[1.12,.78,.92])
  for(const sx of SIDES){ball(.155,deep,[sx*.145,.83,.215],[1,1,.6],{ink:.014});patch(.125,0xffe04a,[sx*.145,.83,.255],[1,1,.6])}
  cone(.055,.13,0xf0936f,[0,.755,.36],[2.5,0,0],[1,1,.8],{ink:.014});kit.face(g,.83,.315,.145,.062,false);tall=1.2
 }
 g.userData.tall=tall
 return g
}
