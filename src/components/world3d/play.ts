import * as THREE from 'three'
import {batch,type Pooled} from './batch'
import type {Kit} from './friends'
import {bend} from './studio'
import {GLIMS,PADS,type Spot} from './land'

/** Things to do with nothing but KONO's own two feet: hopping, toadstools that bounce, glimmers to find, and the
 * sparkle run. Nothing here is stored; what's found goes back through `Host` (store/islandLife). */
export type Host={
 scene:THREE.Scene;kit:Kit;pool:(m:THREE.Material)=>Pooled|null;still:boolean;calm:boolean
 open:(p:Spot,margin:number)=>boolean;heightAt:(p:Spot)=>number
 puff:(at:THREE.Vector3,color:number,x:number,z:number)=>void
 /** A glimmer was found; a sparkle was caught (how many so far); the run ended with this many */
 found:(i:number)=>void;caught:(n:number)=>void;over:(n:number)=>void
 bounced:(inARow:number)=>void
 /** The color of a bush today; and seen, with this many chances left */
 leaf:number;seen:(by:number,left:number)=>void
}
export const RUN_MS=45000,SNEAK_MS=70000,LIVES=3
/** How far a seeker sees, how wide (to each side), and how long it has to look */
export const SIGHT=3.1,WIDE=.62,NOTICE=.38
const HOP=5.4,FLING=9.6,FALL=17

export class Play{
 private h:Host
 private glims:{o:THREE.Group;i:number;seen:number}[]=[]
 private tail:THREE.Group[]=[]
 private trail:{x:number;y:number;z:number}[]=[]
 private spark:THREE.Group
 private bun:THREE.Group
 private bush:THREE.Group
 private cones:THREE.Mesh[]=[]
 private alarm=0
 private safe=0
 private lives=LIVES
 mode:'run'|'sneak'='run'
 /** Pretending to be a bush */
 hidden=false
 private run:{until:number;n:number;at:Spot;up:number;last:number}|null=null
 private vy=0
 moving=false
 private row=0
 private pressed:number[]=PADS.map(()=>-1e9)
 /** How far off the ground KONO is */
 up=0
 caps:THREE.Object3D[]=[]
 constructor(h:Host,/** On a visit there's nothing to find: those are for whoever lives here */visiting:boolean){
  this.h=h
  if(!visiting)for(const [i,g] of GLIMS.entries()){const o=this.glimmer(i);o.position.set(g.x,h.heightAt(g)+this.high(i),g.z);o.visible=false;h.scene.add(o);this.glims.push({o,i,seen:0})}
  for(let i=0;i<3;i++){const o=this.glimmer(i*4+1);o.scale.setScalar(.62);o.visible=false;h.scene.add(o);this.tail.push(o)}
  this.spark=new THREE.Group();const star=h.kit.mesh(new THREE.OctahedronGeometry(.3,0),0xffd94f,{glow:.9,ink:.026,shadow:false});star.scale.set(.75,1.25,.75);this.spark.add(star)
  for(let i=0;i<4;i++){const m=h.kit.mesh(new THREE.OctahedronGeometry(.09,0),0xfff3b8,{glow:.9,ink:.01,shadow:false});m.position.set(Math.cos(i*Math.PI/2)*.42,.1*(i%2),Math.sin(i*Math.PI/2)*.42);this.spark.add(m)}
  batch(this.spark,new Set(),h.pool)
  // For sneaking: buns to take, a bush to be (its eyes give it away), and what a seeker can see
  this.bun=new THREE.Group();{const b=h.kit.mesh(new THREE.SphereGeometry(.3,18,12),0xe9b46a,{ink:.024});b.scale.y=.72;this.bun.add(b);const top=h.kit.mesh(new THREE.SphereGeometry(.23,16,8,0,Math.PI*2,0,Math.PI/2),0xfffaf0,{ink:.014,shadow:false});top.scale.y=.5;top.position.y=.13;this.bun.add(top);const c=h.kit.mesh(new THREE.SphereGeometry(.07,10,8),0xe2574c,{ink:.012,shadow:false});c.position.y=.27;this.bun.add(c)}
  batch(this.bun,new Set(),h.pool);this.bun.visible=false;h.scene.add(this.bun)
  this.bush=new THREE.Group();for(const [x,y,z,r] of [[0,.42,0,.52],[.42,.32,.08,.38],[-.42,.3,.1,.36],[.12,.72,-.06,.36]] as const){const m=h.kit.mesh(new THREE.IcosahedronGeometry(r,3),h.leaf,{paint:'leaf',ink:.026});m.position.set(x,y,z);this.bush.add(m)}
  h.kit.face(this.bush,.46,.53,.13,.055);batch(this.bush,new Set(),h.pool);this.bush.visible=false;h.scene.add(this.bush)
  for(let i=0;i<2;i++){const geo=new THREE.CircleGeometry(SIGHT,20,Math.PI/2-WIDE,WIDE*2).rotateX(-Math.PI/2).rotateY(Math.PI),c=new THREE.Mesh(geo,bend(new THREE.MeshBasicMaterial({color:0xffc21a,transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide})));c.visible=false;c.renderOrder=1;h.scene.add(c);this.cones.push(c)}
  // A soft column of light over it, seen from across the lawn
  {const geo=new THREE.CylinderGeometry(.3,.2,3.4,16,1,true).translate(0,1.7,0),y=geo.attributes.position,fade=new Float32Array(y.count*4).fill(1);for(let i=0;i<y.count;i++)fade[i*4+3]=y.getY(i)>1?0:1;geo.setAttribute('color',new THREE.BufferAttribute(fade,4));this.spark.add(new THREE.Mesh(geo,bend(new THREE.MeshBasicMaterial({color:0xffe680,vertexColors:true,transparent:true,opacity:.55,depthWrite:false,side:THREE.DoubleSide}))))}
  this.spark.visible=false;h.scene.add(this.spark)
 }
 /** A small round light with a sleepy face, a curl on top and two leaf ears. */
 private glimmer(i:number){
  const {kit}=this.h,g=new THREE.Group(),c=[0xffe27a,0xffc3d4,0xbfe8c4,0xbcd8ff,0xe0c8ff][i%5]
  g.add(kit.mesh(new THREE.SphereGeometry(.2,18,14),c,{glow:.75,ink:.016,shadow:false}))
  for(const s of [-1,1]){const e=kit.mesh(new THREE.SphereGeometry(.024,8,6),0x4a2f38,{ink:false,shadow:false});e.position.set(s*.065,.02,.185);g.add(e);const b=kit.mesh(new THREE.SphereGeometry(.028,8,6),0xff9fb4,{ink:false,shadow:false});b.scale.set(1.2,.7,.4);b.position.set(s*.11,-.035,.17);g.add(b);const w=kit.mesh(new THREE.SphereGeometry(.1,12,8),0xfffaf0,{glow:.5,ink:.01,shadow:false});w.scale.set(1.35,.5,.3);w.position.set(s*.23,.09,-.03);w.rotation.z=s*.55;g.add(w)}
  const curl=kit.mesh(new THREE.TorusGeometry(.05,.016,6,14,4.6),0x8fb551,{ink:.008,shadow:false});curl.position.set(.02,.24,0);g.add(curl)
  batch(g,new Set(),this.h.pool);return g
 }
 get running(){return !!this.run}
 /** What the arrow should point at during a run */
 get aim():Spot|null{return this.run?.at??null}
 get left(){return this.run?.until??0}
 /** What's been found stays found, and every five that are come along with KONO. */
 sync(found:readonly number[]){
  this.glims=this.glims.filter(g=>{if(!found.includes(g.i))return true;this.h.scene.remove(g.o);return false})
  this.tail.forEach((o,i)=>{o.visible=found.length>=(i+1)*5})
 }
 hop(){if(this.h.still||this.up>0)return false;this.vy=HOP;this.up=.001;this.row=0;return true}
 get sneaking(){return !!this.run&&this.mode==='sneak'}
 disguise(){if(this.sneaking)this.hidden=!this.hidden}
 begin(now:number,at:Spot,mode:'run'|'sneak'='run'){this.stop();this.mode=mode;this.lives=LIVES;this.alarm=0;this.safe=now+2500;this.run={until:now+(mode==='run'?RUN_MS:SNEAK_MS),n:0,at,up:0,last:now};this.next(at)}
 stop(){this.run=null;this.hidden=false;this.spark.visible=this.bun.visible=this.bush.visible=false;for(const c of this.cones)c.visible=false}
 /** Who's looking, and whether they can see KONO: in front, close enough, and not just a bush minding its own business. */
 watch(now:number,dt:number,k:Spot,speed:number,seekers:{x:number;z:number;yaw:number}[]){
  if(!this.sneaking)return
  let by=-1;const bushy=this.hidden&&speed<.25;this.cones.forEach((c,i)=>{const s=seekers[i];c.visible=!!s;if(!s)return;c.position.set(s.x,this.h.heightAt(s)+.05,s.z);c.rotation.y=s.yaw
   const dx=k.x-s.x,dz=k.z-s.z,d=Math.hypot(dx,dz),off=Math.abs(Math.atan2(Math.sin(Math.atan2(dx,dz)-s.yaw),Math.cos(Math.atan2(dx,dz)-s.yaw)));const sees=!bushy&&now>this.safe&&d<SIGHT&&off<WIDE;if(sees)by=i;(c.material as THREE.MeshBasicMaterial).color.setHex(sees?0xff5a3a:0xffc21a)})
  this.alarm=by<0?Math.max(0,this.alarm-dt):this.alarm+dt;if(this.alarm<NOTICE)return
  this.alarm=0;this.safe=now+3200;this.lives--;this.h.seen(by,this.lives);if(this.lives<=0){const n=this.run!.n;this.stop();this.h.over(n)}
 }
 private next(from:Spot){
  const r=this.run!
  // A few steps away, somewhere KONO can get to; every fifth one hangs a hop high
  for(let i=0;i<200;i++){const a=Math.random()*Math.PI*2,d=3.6+Math.random()*3.4,p={x:from.x+Math.cos(a)*d,z:from.z+Math.sin(a)*d},mid={x:(p.x+from.x)/2,z:(p.z+from.z)/2}
   if(!this.h.open(p,.45)||Math.abs(this.h.heightAt(p)-this.h.heightAt(from))>.6||i<120&&!this.h.open(mid,.2))continue
   r.at=p;r.up=this.mode==='sneak'?.4:!this.h.still&&r.n%5===4?1.45:.55;break}
  this.spark.visible=this.mode==='run';this.bun.visible=this.mode==='sneak'
 }
 /** One moment of it all. `ground` is where KONO's feet would be. */
 frame(now:number,dt:number,k:{x:number;z:number;yaw:number},ground:number,busy:boolean){
  const {still,h}=this,t=now/1000,middle=ground+this.up+.55
  // Up, over, and down again; a toadstool underfoot sends it straight back up
  if(this.up>0||this.vy>0){this.vy-=FALL*dt;this.up=Math.max(0,this.up+this.vy*dt);if(this.up===0){const pad=still||busy?-1:this.padAt(k);if(pad>=0)this.fling(pad,k,now);else{this.vy=0;this.row=0;this.ring(k,ground)}}}
  else if(!still&&!busy){const pad=this.padAt(k);if(pad>=0)this.fling(pad,k,now)}
  this.caps.forEach((c,i)=>{const e=(now-this.pressed[i])/1000,q=e<1.1?Math.exp(-e*4)*Math.cos(e*22):0;c.scale.set(1+q*.22,1-q*.42,1+q*.22)})
  for(const g of [...this.glims]){
   const s=GLIMS[g.i],far=Math.hypot(k.x-s.x,k.z-s.z),near=far<7?1:0;g.seen+=(near-g.seen)*(still?1:Math.min(1,dt*3));g.o.visible=g.seen>.03;if(!g.o.visible)continue
   g.o.position.y=h.heightAt(s)+this.high(g.i)+(still?0:Math.sin(t*1.8+g.i)*.08);g.o.scale.setScalar(g.seen*(still?1:1+Math.sin(t*3+g.i)*.05));g.o.rotation.y=still?0:Math.sin(t*.8+g.i)*.5
   if(!busy&&far<.85&&Math.abs(middle-(h.heightAt(s)+this.high(g.i)))<.8){this.glims=this.glims.filter(q=>q!==g);h.scene.remove(g.o);this.burst(g.o.position,0xffe27a);h.found(g.i)}
  }
  // The ones that came along bob behind, in KONO's footsteps
  if(this.tail[0].visible){const last=this.trail[0];if(!last||Math.hypot(last.x-k.x,last.z-k.z)>.12){this.trail.unshift({x:k.x,y:ground+this.up,z:k.z});this.trail.length=Math.min(40,this.trail.length)}
   this.tail.forEach((o,i)=>{const p=this.trail[Math.min(this.trail.length-1,6+i*5)],a=still?i*2.1:t*.6+i*2.1,q=still?1:Math.min(1,dt*5),to=[p.x+Math.cos(a)*.75,p.y+1.05+i*.16+(still?0:Math.sin(t*2+i*2)*.1),p.z+Math.sin(a)*.5];o.position.x+=(to[0]-o.position.x)*q;o.position.y+=(to[1]-o.position.y)*q;o.position.z+=(to[2]-o.position.z)*q})}
  const r=this.run;this.bush.visible=this.hidden;if(this.hidden)this.bush.position.set(k.x,ground+(still?0:Math.abs(Math.sin(t*9))*.05*(this.moving?1:0)),k.z)
  if(!r)return
  if(now>r.until){const n=r.n;this.stop();h.over(n);return}
  const y=h.heightAt(r.at)+r.up,pop=Math.min(1,(now-r.last)/260);this.spark.position.set(r.at.x,y+(still?0:Math.sin(t*4)*.07),r.at.z);this.spark.rotation.y=still?0:t*2.4;this.spark.scale.setScalar((still?1:pop*(2-pop))*1.45);this.bun.position.copy(this.spark.position);this.bun.scale.copy(this.spark.scale).multiplyScalar(.7)
  if(Math.hypot(k.x-r.at.x,k.z-r.at.z)<.85&&(r.up<1||middle>y-.45)&&!this.hidden){r.n++;r.last=now;this.burst(this.spark.position,0xffd94f);const from=r.at;h.caught(r.n);this.next(from)}
 }
 /** How high a glimmer hangs: no higher than KONO can get with the motion it has */
 private high(i:number){return this.h.still?Math.min(.6,GLIMS[i].up):this.h.calm?Math.min(1.5,GLIMS[i].up):GLIMS[i].up}
 private get still(){return this.h.still}
 private padAt(k:Spot){return PADS.findIndex(p=>Math.hypot(p.x-k.x,p.z-k.z)<.62)}
 private fling(i:number,k:Spot,now:number){this.vy=this.h.calm?HOP:FLING;this.up=.001;this.row++;this.pressed[i]=now;this.ring(k,this.h.heightAt(k)+.4);this.h.bounced(this.row)}
 private ring(k:Spot,y:number){for(let i=0;i<7;i++){const a=i/7*Math.PI*2;this.h.puff(new THREE.Vector3(k.x+Math.sin(a)*.4,y+.07,k.z+Math.cos(a)*.4),0xfff4dc,Math.sin(a)*1.5,Math.cos(a)*1.5)}}
 private burst(at:THREE.Vector3,color:number){for(let i=0;i<9;i++){const a=i/9*Math.PI*2;this.h.puff(at.clone().setY(at.y+(i%3-1)*.14),color,Math.sin(a)*1.9,Math.cos(a)*1.9)}}
}
