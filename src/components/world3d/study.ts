import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {STUDY_STARS} from '../../store/islandLife'
import {batch,type Pooled} from './batch'
import type {Kit} from './friends'
import type {Spot} from './land'

/** The study tree, up on the terrace: it gets bigger with everything ever finished in the planner, and hangs out a
 * star for each thing finished today. A little desk and a pile of books stand in its shade. */
export const treeSize=(finished:number)=>finished<1?.62:finished<5?.7:finished<20?.8:finished<60?.9:finished<150?1:1.12
export class StudyTree{
 stars:THREE.Group[]=[]
 private gone:number[]=[]
 private shown=0
 top=1
 constructor(o:{scene:THREE.Scene;kit:Kit;pool:(m:THREE.Material)=>Pooled|null;at:Spot;y:number;finished:number;winter:boolean;leaf:number;dark:boolean}){
  const {kit}=o,g=new THREE.Group(),k=treeSize(o.finished),put=(geo:THREE.BufferGeometry,c:number,x:number,y:number,z:number,opt:Parameters<Kit['mesh']>[2]={},turn?:[number,number,number])=>{const m=kit.mesh(geo,c,{ink:.024,...opt});m.position.set(x,y,z);if(turn)m.rotation.set(...turn);g.add(m);return m}
  const bark=0x9a6b52,h=1.5*k;put(new THREE.CylinderGeometry(.1*k+.03,.2*k+.04,h,12),bark,0,h/2,0,{paint:'wood'});for(const s of [-1,1])put(new THREE.CylinderGeometry(.05*k,.09*k,.8*k,9),bark,s*.27*k,h*.95,0,{paint:'wood'},[0,0,-s*.8])
  // Round, cloudlike heads of leaves, bluer than any other tree here
  const leaf=o.winter?0xbfd3dc:o.leaf;for(const [x,y,z,r] of [[0,2.12,0,.62],[-.58,1.72,.05,.46],[.6,1.76,.02,.48],[-.18,1.62,.36,.36],[.24,1.6,.34,.38]] as const){put(new THREE.IcosahedronGeometry(r*k,3),leaf,x*k,y*k,z*k,{paint:'leaf',glow:o.dark?.18:0});if(o.winter){const c=put(new THREE.SphereGeometry(r*k*.98,16,8,0,Math.PI*2,0,Math.PI*.36),0xfbfcff,x*k,(y+.05)*k,z*k,{ink:.014});c.scale.y=1.02}}
  // The desk, an open book, and the ones already read
  put(new RoundedBoxGeometry(.86,.07,.46,2,.025),0xdba56c,-.98,.5,.42,{paint:'wood'});for(const x of [-.34,.34])for(const z of [-.15,.15])put(new THREE.CylinderGeometry(.03,.035,.48,7),0xb9814f,-.98+x,.24,.42+z,{ink:.014});for(const s of [-1,1])put(new RoundedBoxGeometry(.2,.025,.27,2,.01),0xfffaf0,-1.06+s*.1,.555,.44,{ink:.01},[0,0,s*.14]);put(new THREE.ConeGeometry(.09,.1,14,1,true),0xf2c14e,-.7,.78,.36,{glow:o.dark?.9:.15,ink:.012});put(new THREE.CylinderGeometry(.013,.013,.24,6),0x8a5638,-.7,.65,.36,{ink:false})
  for(const [i,c] of [0xe2675a,0x5b78b8,0xf2c14e,0x8fb551].entries())if(i<Math.round((k-.5)*7))put(new RoundedBoxGeometry(.36,.085,.26,2,.015),c,-.4,.045+i*.09,.72,{ink:.014},[0,i*.35-.4,0])
  batch(g,new Set(),o.pool);g.position.set(o.at.x,o.y,o.at.z);o.scene.add(g);this.top=o.y+2.7*k
  const shape=new THREE.Shape();for(let i=0;i<10;i++){const a=i/10*Math.PI*2+Math.PI/2,q=i%2?.085:.19;if(i)shape.lineTo(Math.cos(a)*q,Math.sin(a)*q);else shape.moveTo(Math.cos(a)*q,Math.sin(a)*q)}
  for(let i=0;i<STUDY_STARS;i++){const s=new THREE.Group(),m=kit.mesh(new THREE.ExtrudeGeometry(shape,{depth:.06,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:2}),0xffd94f,{glow:.8,ink:.018,shadow:false});m.position.y=-.2;s.add(m);const cord=kit.mesh(new THREE.CylinderGeometry(.009,.009,.2,5),0xfff4dc,{ink:false,shadow:false});cord.position.y=.02;s.add(cord);batch(s,new Set(),o.pool)
   const [x,y,z]=([[-.62,1.42,.5],[.56,1.44,.5],[0,1.3,.76],[-.3,2.02,.62],[.36,2.04,.6]] as const)[i];s.position.set(o.at.x+x*k,o.y+y*k+.1,o.at.z+z*k);s.visible=false;o.scene.add(s);this.stars.push(s);this.gone.push(0)}
 }
 /** Stars still to pick: those from `picked` up to `ready`. */
 sync(ready:number,picked:number,now:number){this.stars.forEach((s,i)=>{const on=i>=picked&&i<ready;if(s.visible&&!on&&!this.gone[i])this.gone[i]=now;else if(on){s.visible=true;this.gone[i]=0}});this.shown=Math.max(0,ready-picked)}
 get left(){return this.shown}
 frame(now:number,still:boolean){this.stars.forEach((s,i)=>{if(!s.visible)return;if(this.gone[i]){const e=(now-this.gone[i])/420;if(e>=1||still){s.visible=false;this.gone[i]=0;s.scale.setScalar(1);return}s.scale.setScalar(1+Math.sin(e*Math.PI)*.5-e*e);return}s.rotation.set(0,still?0:Math.sin(now/900+i)*.5,still?0:Math.sin(now/760+i*2)*.12)})}
}
