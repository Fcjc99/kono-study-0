import * as THREE from 'three'
import type {Kit} from './friends'
import {afloat,BEACH,ISLET,islandR,R,type Spot} from './land'
import {bend} from './studio'

/** What's under the water round the island: a rubber ring to swim in, and shadows with bubbles coming up from them,
 * for KONO to dive after. */
export const DIVE_MS=1700
export function ringFigure(kit:Kit){const g=new THREE.Group();for(let i=0;i<8;i++){const m=kit.mesh(new THREE.TorusGeometry(.52,.155,12,8,Math.PI/4).rotateX(Math.PI/2),i%2?0xfff8ea:0xf0605a,{ink:.02});m.rotation.y=i*Math.PI/4;g.add(m)}return g}
export class Deep{
 spots:{o:THREE.Group;x:number;z:number;p:number;next:number}[]=[]
 private puff:(at:THREE.Vector3,color:number,x:number,z:number)=>void
 constructor(scene:THREE.Scene,night:boolean,puff:(at:THREE.Vector3,color:number,x:number,z:number)=>void){
  this.puff=puff;const dim=bend(new THREE.MeshBasicMaterial({color:night?0x0d1a40:0x1f5f92,transparent:true,opacity:.45,depthWrite:false})),glint=bend(new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.75,depthWrite:false}))
  for(let i=0;i<6;i++){const o=new THREE.Group(),m=new THREE.Mesh(new THREE.CircleGeometry(.62,26).rotateX(-Math.PI/2).scale(1.25,1,.8),dim);o.add(m);for(let k=0;k<3;k++){const b=new THREE.Mesh(new THREE.RingGeometry(.05,.075,14).rotateX(-Math.PI/2),glint);b.position.set(-.25+k*.25,.02,(k%2)*.2-.1);o.add(b)}scene.add(o);const s={o,x:0,z:0,p:i*1.9,next:0};this.move(s,i/6*Math.PI*2);this.spots.push(s)}
 }
 private move(s:{x:number;z:number},a:number,near?:Spot){for(let i=0;i<60;i++){const q=near?Math.atan2(near.z,near.x)+(Math.random()-.5)*.9:a+(Math.random()-.5)*.8,d=islandR(q,R+BEACH)+1.6+Math.random()*3.6,p={x:Math.cos(q)*d,z:Math.sin(q)*d};if(afloat(p)&&Math.hypot(p.x-ISLET.x,p.z-ISLET.z)>ISLET.r+2.4&&(!near||Math.hypot(p.x-near.x,p.z-near.z)>3)){s.x=p.x;s.z=p.z;return}}}
 nearest(k:Spot){let best=this.spots[0],d=Infinity;for(const s of this.spots){const q=Math.hypot(s.x-k.x,s.z-k.z);if(q<d){d=q;best=s}}return {s:best,d}}
 /** Met: that one's gone, and something else comes up a little way off. */
 met(s:Deep['spots'][number],k:Spot){this.move(s,0,k)}
 frame(now:number,still:boolean){const t=still?0:now/1000;for(const s of this.spots){s.o.position.set(s.x+Math.sin(t*.5+s.p)*.35,-.44,s.z+Math.cos(t*.4+s.p)*.3);s.o.children.forEach((c,i)=>{if(i)c.scale.setScalar(still?1:.6+((t*.7+i*.33+s.p)%1)*1.1)});if(!still&&now>s.next){s.next=now+900+Math.random()*900;this.puff(new THREE.Vector3(s.x,-.4,s.z),0xeaf7ff,(Math.random()-.5)*.3,(Math.random()-.5)*.3)}}}
}
