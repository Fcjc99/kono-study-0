import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {Light} from '../../store/konoWorld'
import {batch} from './batch'
import {friendFigure} from './friends'
import {Gait} from './gait'
import {CURVE,N,shore} from './isleLand'
import type {Spot} from './land'
import {blade,ground,type Season} from './paint'
import {scenery} from './scenery'
import {haloFigure,Scene3D} from './scene3d'
import {bend,bendUniform,TOON,type KonoFigure} from './studio'

/** Focus by the campfire: KONO on a log with a book, reading for as long as you work. The longer it goes on, the more
 * friends come and sit down too (`company`), and when the time is up everybody jumps for joy. */
export type Doing='ready'|'studying'|'done'
const FIRE:Spot={x:.15,z:1},LOG:Spot={x:-1.4,z:.25},SEATS=[{x:1.65,z:.2},{x:.72,z:-1.35},{x:2.15,z:-1.9},{x:-1.3,z:-1.75}] as const
type Guest={o:THREE.Group;home:Spot;from:Spot;came:number;here:boolean;p:number}
export class Campfire extends Scene3D{
 private kono:KonoFigure
 private gait=new Gait()
 private book=new THREE.Group()
 private flames:THREE.Object3D[]=[]
 private fire=new THREE.PointLight(0xff9a4a,8,15,1.25)
 private halo=haloFigure()
 private embers:THREE.InstancedMesh
 private flies:THREE.InstancedMesh
 private guests:Guest[]=[]
 private sway:THREE.Object3D[]=[]
 private doing:Doing='ready'
 private since=0
 private mould=new THREE.Object3D()
 private lift=0
 private aside=0
 /** Snow takes less light */
 private pale=false
 constructor(canvas:HTMLCanvasElement,light:Light,still:boolean,look:string|null,outfit:string|null,friends:string[],month:number){
  // A fire wants the dark: by day it's early evening here
  super(canvas,light==='night'||light==='dusk'?'night':'dusk',still);this.usual=70
  const s=this.scene,small=this.small,winter=month===11||month<2,season:Season=winter?'winter':month>=8&&month<=10?'autumn':month<5?'spring':'summer',leaf=season==='autumn'?0xe0a03f:season==='spring'?0x8fbf58:0x9cbf4f
  let v=77;const rnd=()=>{v=(v*16807)%2147483647;return v/2147483647}
  const land={c:{x:0,z:-2.5},r:Array.from({length:N},(_,i)=>{const a=i/N*Math.PI*2;return 9.6+.5*Math.sin(a*3+1)+.35*Math.sin(a*5)})},turf=season==='autumn'?[0xa3913f,0xc3ae55,0xe0cd78]:[0x6f9f50,0x94c062,0xbdd97c]
  const grass=bend(new THREE.MeshToonMaterial({map:ground(26,season,[[[-3.4,3.6],[-.6,2],[FIRE.x,FIRE.z]],[[3.2,-.4],[1.2,.5],[FIRE.x,FIRE.z]]],small),gradientMap:TOON})),make=scenery({kit:this.kit,scene:s,winter,small,rnd,turf,grass}),sand=this.soft(winter?0xefe9e4:0xf6dfae,{paint:'plaster'}),wall=this.soft(0xc79a74,{paint:'stone'})
  make.slab(shore(land,1.3),.6,-.42,sand,sand,.5,land.c,12,3);make.slab(shore(land,0),1.8,0,grass,wall,.5,land.c,10,1.7);make.spill(shore(land,0),land.c,.5,0,small?.24:.17)
  this.water=this.sea([{c:land.c,r:land.r.map(r=>r+1.8)}]).material as THREE.ShaderMaterial
  // Trees round the clearing, open in the middle for the sea and the sky
  for(const [x,z,k,kind] of [[-4.3,-2.6,1.15,0],[-5.9,-.6,1.3,1],[-3.1,-4.9,1,2],[4.5,-2.9,1.2,1],[6,-.5,1.25,0],[3.3,-5.3,1,2],[-6.6,-4.2,1.3,2],[6.8,-4.3,1.35,1],[-4.8,2.6,1.1,1],[5,2.7,1.05,0]] as const){const o=winter||kind===1?make.pine(k,null):make.roundTree(k*1.1,kind===2?0xb4cf62:leaf,'plain').o;batch(o,new Set(),this.pool);this.put(o,{x,z},0,rnd()*6);this.sway.push(o)}
  const tufts:THREE.BufferGeometry[]=[],petals:THREE.BufferGeometry[][]=[[],[]];for(let i=0;i<(small?70:120);i++){const a=rnd()*Math.PI*2,d=2.6+rnd()*6,x=Math.cos(a)*d,z=-1+Math.sin(a)*d*.8;if(winter)continue;if(i%5===0){for(let k=0;k<5;k++){const q=k/5*Math.PI*2;petals[i%2].push(new THREE.SphereGeometry(.06,8,6).scale(1,.55,1).translate(x+Math.cos(q)*.07,.22,z+Math.sin(q)*.07))}tufts.push(new THREE.CylinderGeometry(.02,.02,.2,5).translate(x,.1,z))}else for(const l of [-.5,-.1,.35])tufts.push(blade(new THREE.Vector3(x+l*.16,0,z),new THREE.Vector3(l,1,.1),new THREE.Vector3(l*.4,1,.5),.2+rnd()*.12,.03))}
  this.clump(tufts,turf[0],.01);petals.forEach((l,i)=>this.clump(l,i?0xb9a4e0:0xfffaf0,.018))
  // The fire: stones, wood, and three flames one inside the other
  const at=(o:THREE.Object3D,x:number,y:number,z:number)=>{o.position.set(FIRE.x+x,y,FIRE.z+z);s.add(o)}
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2,q=this.mesh(new THREE.IcosahedronGeometry(.17,1),0xb5a9ab,{paint:'plaster',ink:.022});q.scale.y=.75;at(q,Math.cos(a)*.62,.07,Math.sin(a)*.62)}
  for(const a of [.3,1.35,2.4]){const l=this.mesh(new THREE.CylinderGeometry(.075,.085,1,9),0x9a6540,{paint:'wood',ink:.02});l.rotation.order='ZXY';l.rotation.set(Math.PI/2-.35,0,a);at(l,0,.17,0)}
  // Drawn in flat colour, so the firelight doesn't wash it out
  const tongue=(r:number,h:number)=>new THREE.LatheGeometry(Array.from({length:13},(_,i)=>{const t=i/12;return new THREE.Vector2(Math.max(.001,r*Math.pow(Math.sin(Math.PI*Math.pow(1-t,1.7)),.8)+(t<.02?r*.35:0)),h*t)}),16)
  for(const [r,h,c,x,z] of [[.37,.98,0xf0561d,0,-.05],[.24,.62,0xf0561d,-.24,.04],[.23,.55,0xf0561d,.25,.06],[.26,.68,0xff9a2b,.02,.17],[.14,.4,0xffe07a,0,.32]] as const){const f=new THREE.Mesh(tongue(r,h),bend(new THREE.MeshBasicMaterial({color:c,toneMapped:false,fog:false})));at(f,x,.12,z);this.flames.push(f)}
  at(this.fire,0,1.15,.15);at(this.halo,0,.62,.1);(this.halo.material as THREE.MeshBasicMaterial).opacity=.2;this.pale=winter
  const log=(p:Spot,turn:number)=>{const g=new THREE.Group(),b=this.mesh(new THREE.CylinderGeometry(.24,.26,1.5,16),0xa9703f,{paint:'wood',ink:.026});b.rotation.z=Math.PI/2;b.position.y=.24;g.add(b);for(const e of [-1,1]){const c=this.mesh(new THREE.CylinderGeometry(.2,.2,.03,16),0xe7bd88,{ink:.014});c.rotation.z=Math.PI/2;c.position.set(e*.75,.24,0);g.add(c)}this.put(g,p,0,turn)};log(LOG,.35);log({x:SEATS[0].x,z:SEATS[0].z},-.4)
  // What KONO brought along: a pile of books and a lantern
  for(const [i,c] of [0xe2675a,0x5b78b8,0xf2c14e].entries()){const b=this.mesh(new RoundedBoxGeometry(.5,.12,.36,2,.02),c,{ink:.016});this.put(b,{x:LOG.x-1.05,z:LOG.z+.75},.07+i*.125,i*.4-.3)}
  // ── KONO, and the friends who may come
  const was=this.inkW;this.inkW=.024;const k=this.kono=this.buildKono(look,outfit,true);k.at={...LOG};k.yaw=.42
  this.inkW=.014;for(const e of [-1,1]){const c=this.mesh(new RoundedBoxGeometry(.27,.32,.035,2,.012),0x4f7d4a);c.position.set(e*.12,0,0);c.rotation.y=e*.4;const l=this.mesh(new THREE.BoxGeometry(.23,.28,.02),0xfff6e2,{ink:false,shadow:false});l.position.set(e*.115,0,-.022);l.rotation.y=e*.4;this.book.add(c,l)}
  this.book.position.set(0,.34,.66);this.book.rotation.x=.5;k.body.add(this.book)
  batch(k.body,new Set([...this.blinkers.flatMap(b=>b.eyes),...k.paws,...k.feet,k.cup,this.book]),this.pool);this.inkW=.024
  friends.slice(0,SEATS.length).forEach((id,i)=>{const o=new THREE.Group(),f=friendFigure(id,this.kit),seat=SEATS[i];o.add(f);f.scale.setScalar(1.08);batch(o,new Set(this.blinkers.flatMap(b=>b.eyes)),this.pool);o.visible=false;s.add(o);this.guests.push({o,home:{x:seat.x,z:seat.z},from:{x:seat.x>0?7.5:-7.5,z:-1.5-i*.6},came:0,here:false,p:i*1.7})});this.inkW=was
  const dot=(n:number,c:number,r:number)=>{const m=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(r,0),bend(new THREE.MeshBasicMaterial({color:c})),n);m.frustumCulled=false;s.add(m);return m};this.embers=dot(still?0:22,0xffb347,.035);this.flies=dot(still||winter?0:12,0xf4f59a,.045)
  batch(s,new Set<THREE.Object3D>([k.group,this.halo,this.embers,this.flies,...this.flames,...this.sway,...this.guests.map(g=>g.o)]),this.pool,12)
 }
 /** How it's going, and how many friends have come by now. `at once` places them without the walk. */
 tell(doing:Doing,company:number,atOnce=false){
  const now=performance.now();if(doing!==this.doing){if(doing==='ready'&&!atOnce)this.gait.wave(now);this.doing=doing;this.since=now}
  this.guests.forEach((g,i)=>{const on=i<company;if(on&&!g.here){g.here=true;g.came=atOnce||this.still?-1e9:now}else if(!on)g.here=false;g.o.visible=g.here})
 }
 /** The page covers the top of the picture with the time, and the bottom with buttons. */
 protected fit(a:number){this.camera.fov=a<.8?52:a<1.3?40:32;const low=this.h<560&&a>1.3;this.lift=low?-.04:a<.8?.015:-.03;this.aside=low?.21:0}
 protected move(now:number,dt:number){
  const still=this.still,t=now/1000,k=this.kono,slim=this.camera.aspect<.8;bendUniform.value.set(0,0,CURVE)
  this.focus.set(0,0,0);const drift=still?0:Math.sin(t*.09)*.35;this.camera.position.set(drift,slim?4.9:4.2,slim?11.2:10.4);this.camera.lookAt(0,slim?1.9:1.5,0);this.camera.setViewOffset(this.w,this.h,-Math.round(this.w*this.aside),-Math.round(this.h*this.lift),this.w,this.h);this.camera.updateMatrixWorld()
  const reading=this.doing==='studying',done=this.doing==='done',e=(now-this.since)/1000,glad=done&&e<4&&!still;this.book.visible=reading
  if(!still)this.book.rotation.z=Math.sin(t*.7)*.03
  this.gait.pose(k,{now,dt,still,ground:.4,jump:glad?Math.abs(Math.sin(e*7))*.45*Math.min(1,4-e):0,glad:done&&e<4,seated:!glad,holds:reading?'book':null,look:still?0:reading?Math.sin(t*.45)*.06:.0})
  for(const g of this.guests){if(!g.here)continue
   const q=Math.min(1,(now-g.came)/4200),u=1-(1-q)*(1-q),x=g.from.x+(g.home.x-g.from.x)*u,z=g.from.z+(g.home.z-g.from.z)*u,log=g.home===this.guests[0].home?.42:0,hop=still?0:q<1?Math.abs(Math.sin(q*22))*.28:glad?Math.abs(Math.sin(e*6.4+g.p))*.5:Math.max(0,Math.sin(t*.31+g.p)-.985)*9;g.o.position.set(x,(q>.9?log*Math.min(1,(q-.9)*10):0)+hop,z)
   const to=q<1?Math.atan2(g.home.x-g.from.x,g.home.z-g.from.z):Math.atan2(FIRE.x-g.home.x,FIRE.z+2.2-g.home.z);let r=to-g.o.rotation.y;r=Math.atan2(Math.sin(r),Math.cos(r));g.o.rotation.y+=still||q===0?r:r*Math.min(1,dt*5);const b=still?0:Math.sin(t*2+g.p)*.02;g.o.scale.set(1-b,1+b,1-b)
  }
  const flick=still?1:1+Math.sin(t*9.7)*.05+Math.sin(t*5.3)*.07+Math.sin(t*17)*.03;this.fire.intensity=(done?5.2:4)*(this.pale?.6:1)*flick;this.halo.quaternion.copy(this.camera.quaternion);this.halo.scale.setScalar(1.75*flick)
  if(!still)this.flames.forEach((f,i)=>f.scale.set(1+Math.sin(t*9+i)*.09,1+Math.sin(t*11+i*2)*.16+(glad?.35:0),1+Math.sin(t*8+i)*.06))
  const m=this.mould;for(let i=0;i<this.embers.count;i++){const q=(t*(.22+(i%5)*.03)+i*.618)%1;m.position.set(FIRE.x+Math.sin(i*2.4+t*1.3)*(.1+q*.45),.5+q*(glad?4.2:2.7),FIRE.z+Math.cos(i*3.1+t)*(.1+q*.3));m.scale.setScalar(Math.max(.01,(1-q)*(.7+(i%3)*.35)));m.rotation.set(0,0,0);m.updateMatrix();this.embers.setMatrixAt(i,m.matrix)}this.embers.instanceMatrix.needsUpdate=true
  for(let i=0;i<this.flies.count;i++){const a=i*2.4;m.position.set(Math.cos(a)*(2.8+i%4)+Math.sin(t*.4+i)*.6,.7+Math.sin(t*.7+i*2)*.4+(i%3)*.4,-2+Math.sin(a)*2.6+Math.cos(t*.35+i)*.5);m.scale.setScalar(.2+Math.max(0,Math.sin(t*1.7+i*1.9)));m.updateMatrix();this.flies.setMatrixAt(i,m.matrix)}this.flies.instanceMatrix.needsUpdate=true
  if(!still)this.sway.forEach((o,i)=>{o.rotation.z=Math.sin(t*.8+i*1.3)*.018})
 }
}
