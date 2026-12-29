import * as THREE from 'three'
import type {Kit} from './friends'
import {bugFigure,fishFigure,tools} from './lifeFigures'

/** The animals KONO sketches on the Lantern Isles (store/lanternIsles › CRITTERS) and the three who keep the stalls,
 * as small round figures in brown ink. They all face the way you look at them from (+z). `userData.tall` is how high
 * they stand, for whatever floats over them; parts marked `wing` or `sway` move by themselves. */
type P=[number,number,number]
type T=ReturnType<typeof tools>
const DARK=0x3a2a2e,CREAM=0xfff4e2
const moving=(g:THREE.Group,at:P,key:'wing'|'sway',v:number,fill:(p:THREE.Group)=>void)=>{const p=new THREE.Group();p.position.set(...at);p.userData[key]=v;fill(p);g.add(p)}
const eyes=(t:T,y:number,z:number,x:number,r=.036)=>{for(const s of [-1,1]){t.ball(r,0x2a2030,[s*x,y,z],[.8,1.15,.7],{ink:false,shadow:false});t.ball(r*.38,0xffffff,[s*x+r*.3,y+r*.45,z+r*.5],undefined,{ink:false,shadow:false})}}

/** Something on four legs. */
function beast(t:T,kit:Kit,o:{coat:number;belly?:number;long?:number;high?:number;fat?:number;leg?:number;foot?:number;head?:number;up?:number;snout?:number;nose?:number;ears:'round'|'long'|'leaf';ear?:number;tail:'stub'|'bush'|'thin'|'puff'}){
 const {ball,rod,put,g}=t,{coat,belly=CREAM,long=1.35,high=.3,fat=.24,leg=.06,foot=coat,head=.2,up=.2,snout=.1,nose=DARK,ear=coat}=o,L=fat*long
 for(const x of [-1,1])for(const z of [-1,1]){rod(leg,high,coat,[x*fat*.55,high/2+.03,z*L*.6],{paint:undefined,ink:.014});ball(leg*1.25,foot,[x*fat*.55,.05,z*L*.6+.02],[1,.6,1.2],{ink:.012})}
 const y=high+fat*.75;ball(fat,coat,[0,y,0],[1,.95,long],{paint:'fur',ink:.02});ball(fat*.8,belly,[0,y-fat*.28,.02],[.92,.8,long*.98],{ink:false,shadow:false})
 const hy=y+up,hz=L*.95;if(up>.3)put(new THREE.CylinderGeometry(fat*.42,fat*.6,up,12),coat,[0,y+up*.45,L*.72],{paint:'fur',ink:.016},[.38,0,0])
 ball(head,coat,[0,hy,hz],[1,.95,1],{paint:'fur',ink:.02});ball(snout,belly,[0,hy-head*.28,hz+head*.78],[1.15,.85,1],{ink:.01});ball(snout*.36,nose,[0,hy-head*.12,hz+head*.78+snout*.85],[1.3,1,.8],{ink:false});eyes(t,hy+head*.18,hz+head*.84,head*.46,head*.17)
 for(const s of [-1,1]){if(o.ears==='long'){put(new THREE.CapsuleGeometry(head*.2,head*1.35,5,12),coat,[s*head*.45,hy+head*1.55,hz-.02],{paint:'fur',ink:.014},[-.12,0,-s*.14],[1,1,.6]);put(new THREE.CapsuleGeometry(head*.1,head*1.05,4,10),0xf3b0a8,[s*head*.45,hy+head*1.55,hz+head*.1],{ink:false,shadow:false},[-.12,0,-s*.14],[1,1,.5])}
  else if(o.ears==='leaf')put(new THREE.SphereGeometry(head*.36,12,9),ear,[s*head*1.05,hy+head*.5,hz-.04],{ink:.012},[0,s*.5,-s*.5],[1.35,.62,.42]);else{ball(head*.34,ear,[s*head*.68,hy+head*.78,hz-.03],[1,1,.55],{ink:.014});ball(head*.19,0xf3b0a8,[s*head*.68,hy+head*.78,hz+head*.12],[1,1,.4],{ink:false,shadow:false})}}
 moving(g,[0,y+fat*.15,-L*.95],'sway',1,p=>{const m=o.tail==='bush'?kit.mesh(new THREE.SphereGeometry(fat*.5,14,10),coat,{paint:'fur',ink:.016}):o.tail==='thin'?kit.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(.08,-.04,-.2),new THREE.Vector3(-.03,.06,-.36)]),12,.018,6),0xf3b0a8,{ink:.008}):kit.mesh(new THREE.SphereGeometry(fat*(o.tail==='puff'?.36:.24),12,9),o.tail==='puff'?0xffffff:coat,{ink:.014});if(o.tail==='bush'){m.scale.set(.8,1.7,.8);m.position.set(0,.2,-.08)}p.add(m)})
 return {hy,hz,y,L}
}
const antlers=(t:T,hy:number,hz:number,head:number,c:number,big:number)=>{for(const s of [-1,1]){const b=new THREE.Vector3(s*head*.35,hy+head*.8,hz-.03),bend_=(pts:P[],r:number)=>t.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([b,...pts.map(p=>b.clone().add(new THREE.Vector3(...p).multiplyScalar(big)))]),12,r,7),c,[0,0,0],{ink:.01});bend_([[s*.12,.16,-.04],[s*.2,.34,0],[s*.13,.5,.05]],.022);bend_([[s*.1,.12,.02],[s*.13,.2,.13]],.018);bend_([[s*.15,.24,0],[s*.32,.36,.04]],.017)}}
/** Something with feathers. */
function bird(t:T,kit:Kit,o:{coat:number;belly?:number;wing?:number;beak:number;long?:number;leg?:number;legs?:number;neck?:number;head?:number;size?:number;crest?:boolean;bill?:'cone'|'flat'|'hook'}){
 const {ball,put,rod,g}=t,{coat,belly=coat,wing=coat,beak,long=1.25,leg=.12,legs=0xe58a3a,neck=0,head=.15,size=.22,bill='cone'}=o,y=leg+size*.9
 for(const s of [-1,1]){rod(.016,leg+.05,legs,[s*size*.4,leg/2+.03,0],{paint:undefined,ink:.007});ball(.045,legs,[s*size*.4,.03,.03],[.9,.4,1.5],{ink:.008})}
 ball(size,coat,[0,y,0],[.95,.95,long],{ink:.02});ball(size*.82,belly,[0,y-size*.18,.05],[.95,.9,long*.95],{ink:false,shadow:false})
 let hy=y+size*.95,hz=size*long*.55
 if(neck){const top:P=[0,y+neck,size*long*.75],pts=[new THREE.Vector3(0,y+size*.2,size*long*.7),new THREE.Vector3(0,y+neck*.42,size*long*1.08),new THREE.Vector3(0,y+neck*.75,size*long*.62),new THREE.Vector3(...top)];put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),22,head*.5,10),coat,[0,0,0],{ink:.016});hy=y+neck;hz=size*long*.85}
 ball(head,coat,[0,hy,hz],undefined,{ink:.018});eyes(t,hy+head*.15,hz+head*.82,head*.48,head*.19)
 if(bill==='cone')put(new THREE.ConeGeometry(head*.3,head*.85,9),beak,[0,hy-head*.15,hz+head*1.3],{ink:.01},[Math.PI/2,0,0]);else if(bill==='flat')put(new THREE.SphereGeometry(head*.45,12,8),beak,[0,hy-head*.22,hz+head*1.15],{ink:.01},undefined,[1,.42,1.45]);else{put(new THREE.CapsuleGeometry(head*.2,head*.4,4,9),beak,[0,hy-head*.25,hz+head*1.05],{ink:.01},[1.9,0,0]);ball(head*.17,DARK,[0,hy-head*.5,hz+head*1.32],undefined,{ink:false})}
 if(o.crest)for(const k of [0,1,2])put(new THREE.ConeGeometry(.04,.17-k*.03,7),coat,[0,hy+head*1.05-k*.03,hz-.02-k*.055],{ink:.01},[-.35-k*.3,0,0])
 for(const s of [-1,1])moving(g,[s*size*.82,y+size*.25,-.02],'wing',s,p=>{const m=kit.mesh(new THREE.SphereGeometry(size*.78,14,9),wing,{ink:.014});m.scale.set(.28,.72,long*.9);m.position.set(s*.02,-size*.2,-size*.15);m.rotation.x=-.15;p.add(m)})
 put(new THREE.ConeGeometry(size*.42,size*1.05,9),wing,[0,y+size*.12,-size*long*1.12],{ink:.014},[-Math.PI/2-.18,0,0],[1,1,.4]);return {hy,hz}
}

const shaped=(shape:'slim'|'round'|'crab'|'jelly',id:string,colors:[number,number,number],kit:Kit,night:boolean)=>fishFigure({id,name:'',where:'sea',cm:[1,1],shape,colors,says:''},kit,night)
export function critterFigure(id:string,kit:Kit,night:boolean):THREE.Group{
 const t=tools(kit),{g,ball,put,rod}=t;let tall=.8,size=1
 const wrap=(o:THREE.Group,k:number,h:number)=>{o.scale.setScalar(k);const w=new THREE.Group();w.add(o);w.userData.tall=h;return w}
 if(id==='crab')return wrap(shaped('crab','c',[0xe8623f,0xffd9c0,0xb9442c],kit,night),1.25,.8)
 if(id==='reef-fish')return wrap(shaped('slim','r',[0xffa938,0xffffff,0x3f7fd0],kit,night),1.35,.85)
 if(id==='puffer')return wrap(shaped('round','p',[0xf3cf6a,0xfffaf0,0xd08a3a],kit,night),1.4,.95)
 if(id==='jellyfish')return wrap(shaped('jelly','j',[0xd9a8f0,0xfff0fb,0xa86fd0],kit,night),1.5,1)
 if(id==='ladybug'||id==='beetle'){const b=bugFigure({id:id==='ladybug'?'polka':'b',name:'',kind:'beetle',when:'day',colors:id==='ladybug'?[0xe2432f,0x33262a]:[0x2f9f86,0x1f4f5a],says:''},kit);for(const s of [-1,1])for(const [r,c,z] of [[.027,0xffffff,.2],[.016,0x2a2030,.219]] as const){const e=kit.mesh(new THREE.SphereGeometry(r,12,9),c,{ink:false,shadow:false});e.position.set(s*(z>.21?.04:.042),.118,z);b.add(e)}return wrap(b,1.75,.6)}
 if(id==='winter-moth')return wrap(bugFigure({id:'m',name:'',kind:'flutter',when:'night',colors:[0xe9e0f4,0x8a7a9a],says:''},kit),1.8,.5)
 if(id==='lobster'){for(let i=0;i<5;i++)ball(.17-i*.018,0xd8452f,[0,.17-i*.008,-.05-i*.14],[1,.72,.75],{ink:.016});ball(.2,0xd8452f,[0,.2,.16],[1,.8,1.15],{ink:.018});for(const s of [-1,0,1])put(new THREE.SphereGeometry(.09,12,8),0xb9342a,[s*.12,.12,-.78],{ink:.012},[0,s*.5,0],[.8,.3,1.2])
  for(const s of [-1,1]){rod(.03,.24,0xb9342a,[s*.24,.18,.26],{paint:undefined,ink:.01},[0,0,s*1]);ball(.12,0xd8452f,[s*.38,.24,.42],[.75,.6,1.25],{ink:.016});put(new THREE.ConeGeometry(.05,.17,8),0xb9342a,[s*.33,.26,.6],{ink:.01},[Math.PI/2,0,0]);for(let i=0;i<3;i++)rod(.014,.2,0xb9342a,[s*.2,.09,.12-i*.12],{paint:undefined,ink:false},[0,0,s*.9]);put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(s*.06,.3,.34),new THREE.Vector3(s*.2,.5,.5),new THREE.Vector3(s*.42,.52,.34)]),12,.009,5),0xb9342a,[0,0,0],{ink:false})}eyes(t,.31,.36,.08,.03);tall=.8;size=1.15}
 else if(id==='octopus'){ball(.28,0xb05fc0,[0,.48,-.04],[1,1.12,1],{ink:.022});kit.face(g,.42,.235,.1,.045);for(let i=0;i<8;i++){const a=i/8*Math.PI*2+.2,c=Math.cos(a),s=Math.sin(a);put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(c*.14,.26,s*.14),new THREE.Vector3(c*.32,.1,s*.32),new THREE.Vector3(c*.46,.06,s*.46),new THREE.Vector3(c*.5,.16,s*.5)]),12,.05,8),0xb05fc0,[0,0,0],{ink:.014})}for(const [x,y] of [[-.14,.66],[.12,.7],[0,.77]] as const)ball(.03,0xd99be3,[x,y,.12],[1,1,.5],{ink:false});tall=.95}
 else if(id==='seal'){const c=0x9aa7b8;ball(.3,c,[0,.26,-.12],[1,.85,1.6],{paint:'fur',ink:.022});ball(.23,c,[0,.46,.3],undefined,{paint:'fur',ink:.02});ball(.11,0xe6ebf1,[0,.4,.49],[1.3,.85,.8],{ink:.01});ball(.035,DARK,[0,.45,.58],[1.3,1,.8],{ink:false});eyes(t,.52,.485,.1,.042);for(const s of [-1,1]){put(new THREE.SphereGeometry(.13,12,8),c,[s*.3,.12,.1],{ink:.014},[0,s*.5,-s*.35],[1.3,.3,.75]);put(new THREE.SphereGeometry(.12,12,8),c,[s*.1,.16,-.66],{ink:.014},[0,s*.35,0],[.7,.3,1.35])}tall=.9}
 else if(id==='flamingo'){bird(t,kit,{coat:0xf58ea4,wing:0xef6f8d,beak:0xfff0e0,leg:.62,legs:0xe8728c,neck:.62,head:.12,size:.24,long:1.3,bill:'hook'});tall=1.7}
 else if(id==='chipmunk'){const b=beast(t,kit,{coat:0xc98246,high:.1,fat:.17,long:1.4,head:.17,up:.17,snout:.08,ears:'round',tail:'bush'});for(const x of [-.07,0,.07])put(new THREE.CapsuleGeometry(.016,.26,3,6),x?0xfff0dc:0x5a3a2a,[x,b.y+.155,-.03],{ink:false,shadow:false},[Math.PI/2,0,0]);for(const s of [-1,1])ball(.075,CREAM,[s*.12,b.hy-.06,b.hz+.1],undefined,{ink:.01});tall=.75;size=1.15}
 else if(id==='mouse'){beast(t,kit,{coat:0xb9b0b8,high:.06,fat:.14,long:1.3,head:.14,up:.1,snout:.06,nose:0xf08a94,ears:'round',tail:'thin'});tall=.55;size=1.25}
 else if(id==='hare'){beast(t,kit,{coat:0xfdfcff,belly:0xffffff,high:.14,fat:.2,long:1.25,head:.17,up:.2,snout:.075,nose:0xf08a94,ears:'long',tail:'puff'});tall=1.15}
 else if(id==='badger'){const b=beast(t,kit,{coat:0x6e6a74,belly:0x3a363e,foot:0x2f2b33,high:.12,fat:.25,long:1.45,head:.2,up:.1,snout:.1,ears:'round',ear:0xf7f4f0,tail:'stub'});ball(.19,0xf7f4f0,[0,b.hy+.02,b.hz+.02],[.95,.95,1.02],{ink:false,shadow:false});for(const s of [-1,1])put(new THREE.CapsuleGeometry(.042,.2,4,9),0x2f2b33,[s*.095,b.hy+.045,b.hz+.135],{ink:false,shadow:false},[1,0,0]);eyes(t,b.hy+.045,b.hz+.2,.095,.028);tall=.8}
 else if(id==='deer'||id==='reindeer'){const r=id==='reindeer',b=beast(t,kit,{coat:r?0x9a7a66:0xc98a54,belly:r?0xf1e8df:CREAM,foot:0x4a3430,high:.5,fat:.25,long:1.35,leg:.05,head:.17,up:r?.42:.5,snout:.09,ears:'leaf',tail:'puff'});antlers(t,b.hy,b.hz,.17,r?0xd9c0a0:0xe8d0a8,r?1.25:.95);if(r)ball(.17,0xf1e8df,[0,b.y+.12,b.L*.92],[1,1.25,.7],{ink:.014});else for(const [x,z] of [[-.13,-.1],[.12,0],[-.05,.1],[.08,-.18],[-.1,-.24]] as const)ball(.028,0xfff4e2,[x,b.y+.215,z],[1,.4,1],{ink:false,shadow:false});tall=r?1.95:1.8}
 else if(id==='snail'){put(new THREE.CapsuleGeometry(.09,.5,6,14),0xe8cfa0,[0,.09,.02],{ink:.016},[Math.PI/2,0,0],[1.15,1,.75]);ball(.1,0xe8cfa0,[0,.2,.32],[1,1.15,1],{ink:.014});for(const s of [-1,1]){rod(.012,.15,0xe8cfa0,[s*.05,.34,.35],{paint:undefined,ink:.006},[.15,0,-s*.25]);ball(.028,0x2a2030,[s*.07,.42,.36],undefined,{ink:false})}put(new THREE.CylinderGeometry(.24,.24,.2,24),0xc9793f,[0,.33,-.08],{paint:'wood',ink:.018},[0,0,Math.PI/2]);for(const s of [-1,1])for(const [r,w] of [[.17,.026],[.09,.024]] as const)put(new THREE.TorusGeometry(r,w,7,20),0xf0c890,[s*.105,.33,-.08],{ink:.008},[0,Math.PI/2,0]);tall=.75;size=1.2}
 else if(id==='caterpillar'){for(let i=0;i<6;i++){ball(.13-i*.006,i%2?0xa9d050:0x86b83e,[0,.14+Math.sin(i*1.15)*.045,.3-i*.17],undefined,{ink:.014});for(const s of [-1,1])ball(.026,0xe58a3a,[s*.07,.03,.3-i*.17],undefined,{ink:false})}ball(.15,0xf2b33a,[0,.22,.42],undefined,{ink:.016});eyes(t,.25,.545,.06,.03);for(const s of [-1,1]){rod(.01,.13,DARK,[s*.06,.39,.42],{paint:undefined,ink:false},[0,0,-s*.35]);ball(.025,0xe2574c,[s*.085,.46,.42],undefined,{ink:.006})}tall=.6;size=1.25}
 else if(id==='bat'){ball(.19,0x6a5a78,[0,0,0],[1,1.1,.9],{paint:'fur',ink:.018});kit.face(g,.03,.165,.07,.034);for(const s of [-1,1]){put(new THREE.ConeGeometry(.075,.18,9),0x6a5a78,[s*.1,.2,0],{ink:.012},[0,0,-s*.25]);moving(g,[s*.14,.02,-.02],'wing',s,p=>{const sh=new THREE.Shape();sh.moveTo(0,.1);sh.quadraticCurveTo(s*.28,.26,s*.56,.08);sh.quadraticCurveTo(s*.45,.04,s*.42,-.1);sh.quadraticCurveTo(s*.3,-.02,s*.22,-.14);sh.quadraticCurveTo(s*.12,-.04,0,-.1);sh.closePath();p.add(kit.mesh(new THREE.ExtrudeGeometry(sh,{depth:.02,bevelEnabled:false}),0x8a7898,{ink:.014}))})}tall=.5;size=1.3}
 else if(id==='cardinal'){bird(t,kit,{coat:0xd93a34,belly:0xe8564a,wing:0xb52c2c,beak:0xf2a53a,leg:.08,size:.17,head:.14,crest:true});tall=.8;size=1.2}
 else if(id==='raven'){bird(t,kit,{coat:0x3d3f56,wing:0x2c2e42,beak:0x55576a,legs:0x44465a,leg:.12,size:.2,long:1.45,head:.15});tall=.85;size=1.2}
 else if(id==='goose'){bird(t,kit,{coat:0xf4efe6,wing:0xc9bfb0,beak:0xf2973a,leg:.14,size:.25,neck:.44,head:.125,bill:'flat'});tall=1.15}
 else if(id==='swan'){bird(t,kit,{coat:0xffffff,wing:0xf1f3fb,beak:0xf2973a,legs:0x4a4a55,leg:.06,size:.28,long:1.45,neck:.62,head:.12,bill:'flat'});tall=1.2}
 else ball(.2,0xd9c0a0,[0,.2,0])
 g.scale.setScalar(size);const w=new THREE.Group();w.add(g);w.userData.tall=tall*(size>1?size*.92:1);return w
}

/** Pip the otter, Bracken the beaver and Flurry the penguin, up on their hind legs behind their stalls. */
export function keeperFigure(id:string,kit:Kit):THREE.Group{
 const t=tools(kit),{g,ball,put}=t
 if(id==='penguin'){ball(.36,0x3f4a66,[0,.48,0],[1,1.25,.95],{ink:.024});ball(.3,0xffffff,[0,.42,.12],[.92,1.2,.8],{ink:false,shadow:false});ball(.29,0x3f4a66,[0,.98,0],undefined,{ink:.022});for(const s of [-1,1])ball(.14,0xffffff,[s*.085,.98,.18],[.9,1.05,.7],{ink:false,shadow:false});kit.face(g,1,.275,.1,.042);put(new THREE.ConeGeometry(.055,.15,9),0xf2a53a,[0,.92,.34],{ink:.01},[Math.PI/2,0,0]);for(const s of [-1,1]){ball(.12,0xf2a53a,[s*.15,.05,.1],[.95,.4,1.4],{ink:.014});moving(g,[s*.34,.7,0],'wing',s,p=>{const m=kit.mesh(new THREE.SphereGeometry(.18,12,8),0x3f4a66,{ink:.016});m.scale.set(.35,1.45,.75);m.position.y=-.2;p.add(m)})}put(new THREE.TorusGeometry(.25,.07,10,26),0xe2574c,[0,.76,.02],{ink:.016},[Math.PI/2,0,0]);put(new THREE.CapsuleGeometry(.06,.24,4,10),0xe2574c,[.16,.58,.3],{ink:.014},[.15,0,.15])}
 else{const otter=id==='otter',coat=otter?0x9a6b4c:0x8a5638,face=otter?0xe9cfae:0xd9a878
  ball(.34,coat,[0,.46,-.02],[1,1.28,.95],{paint:'fur',ink:.024});ball(.27,face,[0,.44,.12],[.92,1.2,.8],{ink:false,shadow:false});ball(.29,coat,[0,1.02,.02],[1.08,.95,1],{paint:'fur',ink:.022});ball(.15,face,[0,.94,.24],[1.35,.85,.75],{ink:.012});ball(.045,DARK,[0,1,.36],[1.4,1,.8],{ink:false});kit.face(g,1.07,.27,.12,.042)
  for(const s of [-1,1]){ball(.085,coat,[s*.25,1.22,-.02],[1,1,.6],{ink:.014});ball(.11,coat,[s*.15,.05,.12],[1,.5,1.45],{ink:.014});put(new THREE.CapsuleGeometry(.07,.22,5,11),coat,[s*.32,.6,.12],{paint:'fur',ink:.016},[-.6,0,s*.35])}
  if(otter){put(new THREE.CapsuleGeometry(.1,.45,5,12),coat,[0,.12,-.42],{paint:'fur',ink:.018},[1.35,0,0]);put(new THREE.CylinderGeometry(.3,.32,.05,22),0xf0d28a,[0,1.29,0],{paint:'thatch',ink:.016});put(new THREE.CylinderGeometry(.16,.19,.14,18),0xf0d28a,[0,1.36,0],{paint:'thatch',ink:.016});put(new THREE.TorusGeometry(.18,.025,8,22),0xe2574c,[0,1.33,0],{ink:false},[Math.PI/2,0,0])}
  else{put(new THREE.SphereGeometry(.24,16,10),0x5a3a2a,[0,.16,-.46],{paint:'wood',ink:.018},[-.5,0,0],[1,.25,1.5]);for(const s of [-1,1])put(new THREE.BoxGeometry(.05,.09,.025),0xffffff,[s*.028,.86,.345],{ink:.008});put(new THREE.CapsuleGeometry(.1,.3,4,12),0x6f9a58,[0,.6,.24],{ink:.012},undefined,[1.9,1,.5])}}
 g.scale.setScalar(1.12);const w=new THREE.Group();w.add(g);w.userData.tall=1.62;return w
}
