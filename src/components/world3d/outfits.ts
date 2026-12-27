import * as THREE from 'three'
import {blade,tone} from './paint'
import type {Kit} from './friends'

/** What KONO can wear (store/konoWardrobe), modelled after the pictures in public/garden/kono/outfits. Everything
 * is placed on KONO's body: its middle is at y .52, the top of its head about 1, and its face looks towards +z. */
export function outfitFigure(id:string,kit:Kit){
 const g=new THREE.Group()
 type P=[number,number,number]
 const put=(geo:THREE.BufferGeometry,c:number,p:P,o:Parameters<Kit['mesh']>[2]={},s?:P,r?:P)=>{const m=kit.mesh(geo,c,{ink:.018,...o});m.position.set(...p);if(s)m.scale.set(...s);if(r)m.rotation.set(...r);g.add(m);return m}
 const ball=(r:number,c:number,p:P,s?:P,o={})=>put(new THREE.SphereGeometry(r,18,12),c,p,o,s)
 const turned=(pts:[number,number][],c:number,o={})=>put(new THREE.LatheGeometry(pts.map(q=>new THREE.Vector2(...q)),30),c,[0,0,0],o)
 // A band over the head from ear to ear
 const band=(r:number,c:number,z=0)=>put(new THREE.TorusGeometry(.52,r,9,34,2.3),c,[0,.5,z],{},[1,1,1],[0,0,(Math.PI-2.3)/2])
 const bow=(c:number,p:P,k=1)=>{const b=new THREE.Group(),add=(geo:THREE.BufferGeometry,q:P,s:P,r:P=[0,0,0],col=c)=>{const m=kit.mesh(geo,col,{ink:.016});m.position.set(...q);m.scale.set(...s);m.rotation.set(...r);b.add(m)}
  for(const sx of [-1,1]){add(new THREE.SphereGeometry(.13,16,12),[sx*.15,.02,0],[1.15,.85,.55],[0,0,sx*.25]);add(new THREE.CapsuleGeometry(.045,.13,4,8),[sx*.08,-.14,0],[1,1,.5],[0,0,sx*.45],tone(c,-.12).getHex())}
  add(new THREE.SphereGeometry(.065,12,10),[0,.01,.05],[1,1.1,.8],[0,0,0],tone(c,.15).getHex());b.position.set(...p);b.scale.setScalar(k);g.add(b);return b}
 const star=(r:number,c:number,p:P,rot:P=[0,0,0])=>{const s=new THREE.Shape();for(let i=0;i<10;i++){const a=i/10*Math.PI*2+Math.PI/2,q=i%2?r*.48:r;if(i)s.lineTo(Math.cos(a)*q,Math.sin(a)*q);else s.moveTo(Math.cos(a)*q,Math.sin(a)*q)}return put(new THREE.ExtrudeGeometry(s,{depth:.02,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:2}),c,p,{ink:.012},undefined,rot)}

 if(id==='beanie'){
  turned([[.46,.8],[.45,.95],[.36,1.12],[.2,1.24],[0,1.28]],0xe07a45,{paint:'fur'})
  put(new THREE.TorusGeometry(.455,.075,10,32),0xfff0dc,[0,.82,0],{paint:'fur'},[1,1,.95],[Math.PI/2,0,0])
  for(let i=0;i<9;i++){const a=i/9*Math.PI*2;for(let k=0;k<4;k++){const b=k/4*Math.PI*2;put(new THREE.SphereGeometry(.026,7,6),0xfff0dc,[Math.cos(a)*.435+Math.cos(b)*.028*-Math.sin(a),1.0+Math.sin(b)*.028,Math.sin(a)*.435+Math.cos(b)*.028*Math.cos(a)],{ink:false,shadow:false})}}
  ball(.15,0xfff0dc,[0,1.36,0],undefined,{paint:'fur'})
 }else if(id==='bow')bow(0xd9385a,[.27,.98,.2],1.15).rotation.set(-.35,.2,-.35)
 else if(id==='sunhat'||id==='chef'){
  if(id==='chef'){turned([[.4,.86],[.41,1.05],[.4,1.06]],0xf4f1f6,{paint:'plaster'});for(let i=0;i<7;i++){const a=i/7*Math.PI*2;ball(.22,0xfffdfb,[Math.cos(a)*.27,1.2,Math.sin(a)*.27],[1,.9,1],{paint:'plaster'})}ball(.3,0xfffdfb,[0,1.3,0],[1.1,.65,1.1],{paint:'plaster'})}
  else{turned([[.36,.9],[.35,1.08],[.27,1.2],[0,1.25]],0xf0c088,{paint:'thatch'});turned([[.34,.93],[.5,.905],[.66,.86],[.67,.89],[.5,.94],[.34,.965]],0xf0c088,{paint:'thatch'});put(new THREE.TorusGeometry(.365,.045,8,32),0xd9385a,[0,.98,0],{ink:.014},[1,1,1.5],[Math.PI/2,0,0]);bow(0xd9385a,[.14,1,.38],.85)}
 }else if(id==='flowers'){
  put(new THREE.TorusGeometry(.43,.035,8,32),0x86a84a,[0,.88,0],{ink:.014},undefined,[Math.PI/2,0,0]);const colors=[0xf27aa4,0xfffaf5,0xf9b3c7]
  for(let i=0;i<11;i++){const a=i/11*Math.PI*2+.15,x=Math.cos(a)*.44,z=Math.sin(a)*.44;for(let k=0;k<5;k++){const b=k/5*Math.PI*2;put(new THREE.SphereGeometry(.042,9,7),colors[i%3],[x-Math.sin(a)*Math.cos(b)*.052,.9+Math.sin(b)*.052,z+Math.cos(a)*Math.cos(b)*.052],{ink:.01,shadow:false})}ball(.03,0xffd25e,[x*1.09,.9,z*1.09],undefined,{ink:false,shadow:false})}
 }else if(id==='gradcap'){
  turned([[.4,.86],[.4,1.03],[0,1.05]],0x4b3a6b);put(new THREE.BoxGeometry(.92,.05,.92),0x3b3550,[0,1.09,0],{ink:.022},undefined,[0,Math.PI/4,0]);ball(.04,0xf2a93a,[0,1.13,0])
  put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,1.13,0),new THREE.Vector3(.24,1.14,.2),new THREE.Vector3(.4,1.08,.36),new THREE.Vector3(.41,.9,.38)]),16,.016,6),0xf2a93a,[0,0,0],{ink:.01});put(new THREE.ConeGeometry(.06,.2,10),0xf2a93a,[.41,.8,.38],{ink:.014})
 }else if(id==='wizard'||id==='witch'){
  const witch=id==='witch',c=witch?0x6b4c45:0x8a63d2
  turned([[.4,.9],[.33,1.1],[.22,1.36],[.13,1.52],[.1,1.56]],c,{paint:'plaster'});put(new THREE.ConeGeometry(.115,.36,14),c,[.1,1.62,-.02],{paint:'plaster'},undefined,[0,0,-.95]);ball(.112,c,[.005,1.555,0],undefined,{paint:'plaster',ink:false})
  turned([[.38,.92],[.5,.9],[.63,.885],[.63,.92],[.5,.94],[.38,.965]],c,{paint:'plaster'});put(new THREE.TorusGeometry(.385,.045,8,32),witch?0xd9713f:0x5e3fa6,[0,.985,0],{ink:.014},[1,1,1.5],[Math.PI/2,0,0])
  if(witch){const l:THREE.BufferGeometry[]=[];for(let i=0;i<6;i++){const a=i/6*Math.PI*2;l.push(blade(new THREE.Vector3(.12,1.02,.4),new THREE.Vector3(Math.cos(a),Math.sin(a),.25),new THREE.Vector3(0,.3,1),.17,.05))}kit.clump(l,0xe0803a,.012,g);for(const [x,y] of [[.22,.98],[.27,1.04],[.2,1.06]] as const)ball(.035,0xf2b34f,[x,y,.4],undefined,{ink:.01})}
  else{star(.11,0xffd34f,[-.02,1.17,.3],[-.25,0,0]);star(.075,0xffd34f,[-.2,1.05,.34],[-.2,-.4,0]);star(.075,0xffd34f,[.17,1.06,.36],[-.2,.35,0])}
 }else if(id==='crown'){
  const gold=0xf2b63c;put(new THREE.CylinderGeometry(.35,.31,.2,30,1,true),gold,[0,.99,0],{},undefined);put(new THREE.CylinderGeometry(.32,.3,.14,30),tone(gold,-.2).getHex(),[0,.96,0],{ink:false})
  for(let i=0;i<7;i++){const a=i/7*Math.PI*2+Math.PI/2;put(new THREE.ConeGeometry(.115,.24,4),gold,[Math.cos(a)*.345,1.17,Math.sin(a)*.345],{},[1,1,.4],[0,Math.PI/2-a,0]);ball(.042,0xffd970,[Math.cos(a)*.35,1.31,Math.sin(a)*.35],undefined,{ink:.012});ball(.04,i%2?0x4f8fc0:0xe04a62,[Math.cos(a)*.34,.99,Math.sin(a)*.34],[1,1.2,1],{ink:.01})}
 }else if(id==='earmuffs'){band(.032,0x7fb6d9);for(const sx of [-1,1]){ball(.18,0xf2edf4,[sx*.55,.6,.02],[.7,1,1],{paint:'fur'});ball(.1,0xffffff,[sx*.655,.6,.02],[.5,1,1],{ink:false,paint:'fur'})}
 }else if(id==='heartband'){
  band(.035,0xe25a7c)
  for(const sx of [-1,1]){put(new THREE.CylinderGeometry(.016,.016,.2,6),0xe25a7c,[sx*.2,1.07,0],{ink:.01},undefined,[0,0,-sx*.25]);const h=new THREE.Shape();h.moveTo(0,-.12);h.bezierCurveTo(-.2,.02,-.12,.17,0,.08);h.bezierCurveTo(.12,.17,.2,.02,0,-.12);put(new THREE.ExtrudeGeometry(h,{depth:.05,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:3}),0xf0385e,[sx*.24,1.26,-.025],{},undefined,[0,0,-sx*.2])}
 }else if(id==='bunnyears'){
  band(.045,0xf3a0b0);for(const sx of [-1,1]){put(new THREE.CapsuleGeometry(.085,.3,6,14),0xfbf6f4,[sx*.2,1.2,0],{paint:'fur'},[1,1,.6],[0,0,-sx*.16]);put(new THREE.CapsuleGeometry(.045,.22,5,10),0xf5a9a8,[sx*.2,1.2,.045],{ink:false,shadow:false},[1,1,.4],[0,0,-sx*.16])}
 }else if(id==='partyhat'){
  const stripes=[0xe04a62,0xf7c948,0x4f8fc0];for(let i=0;i<7;i++){const y=.92+i*.095,r=.3*(1-i/7),r2=.3*(1-(i+1)/7);put(new THREE.CylinderGeometry(r2,r,.1,24),stripes[i%3],[0,y+.05,0],{},undefined,[.0,0,.1])}ball(.09,0xffd34f,[0,1.63,0],undefined,{paint:'fur'})
 }else if(id==='ghost'){
  // A sheet over everything down to the middle, scalloped at the hem; only the eyes look out
  put(new THREE.SphereGeometry(.538,36,20,0,Math.PI*2,0,Math.PI*.6),0xf6f7ff,[0,.525,0],{paint:'plaster'},[1.04,.925,1])
  for(let i=0;i<15;i++){const a=i/15*Math.PI*2+Math.PI/2;ball(.115,0xf6f7ff,[Math.cos(a)*.505,.375,Math.sin(a)*.49],[1,.95,.62],{paint:'plaster'}).rotation.y=Math.PI/2-a}
  for(const mx of [-1,1])put(new THREE.TorusGeometry(.036,.012,6,12,Math.PI),0x6f6796,[mx*.036,.505,.538],{ink:false,shadow:false},undefined,[0,0,Math.PI])
 }else if(id==='frankenstein'){
  put(new THREE.SphereGeometry(.555,30,12,0,Math.PI*2,0,.85),0x35513f,[0,.54,0],{paint:'fur'},[1.02,.95,1]);const f:THREE.BufferGeometry[]=[];for(let i=0;i<15;i++){const a=.25+i/14*(Math.PI-.5);f.push(blade(new THREE.Vector3(Math.cos(a)*.43,.88,Math.sin(a)*.41),new THREE.Vector3(Math.cos(a)*.35,-1,Math.sin(a)*.35),new THREE.Vector3(Math.cos(a),.4,Math.sin(a)),.2,.05))}kit.clump(f,0x35513f,.012,g)
  for(const sx of [-1,1]){put(new THREE.CylinderGeometry(.045,.045,.16,12),0xa9a3b5,[sx*.57,.62,0],{},undefined,[0,0,Math.PI/2]);put(new THREE.CylinderGeometry(.08,.08,.05,12),0xc9c4d2,[sx*.66,.62,0],{},undefined,[0,0,Math.PI/2])}
 }
 // Wide brims sit back on the head, so the eyes show from above
 if(/sunhat|wizard|witch/.test(id)){const tilt=-.24,y=.52;g.rotation.x=tilt;g.position.set(0,y-Math.cos(tilt)*y,-Math.sin(tilt)*y)}
 return g
}
