import {OAK} from './land'
import {oakSwing} from './places'
import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {BUILDS,bugsOut,CROPS,DIGS,FLOWERBED,GARDEN,plotAt,VEG,PLOTS,wildHere,type Bug,type BuildId,type Built,type CropId,type Wild} from '../../store/islandLife'
import {batch,type Pooled} from './batch'
import type {Kit} from './friends'
import {balloonFigure,bottleFigure,bugFigure,buildFigure,cropFigure,wildFigure} from './lifeFigures'
import {bend,type Vec} from './studio'

/** The part of the 3D island that changes with what you do (store/islandLife): the vegetable garden, patches to dig,
 * small creatures to catch, fish shadows by the jetty, and what's been built. The page keeps the rules and the
 * saving; this shows them and says what's in reach. */
export type PlotView={crop:CropId;grown:number;need:number;ready:boolean;thirsty:boolean}|null
export type LifeView={/** Stars on the study tree: grown today, and picked */study?:{ready:number;picked:number};/** Glimmers already found */glims?:readonly number[];plots:PlotView[];done:Set<string>;built:Built[];/** Something from the garden to give a friend */gift:string|null;/** Someone else's island: look, sit and say hello, but leave the garden be */guest?:boolean}
export type LifeThing={kind:'plot';i:number}|{kind:'gather';source:string;item:'wood'|'stone'}|{kind:'dig';i:number}|{kind:'bug';bug:Bug}|{kind:'letter'}|{kind:'cook'}|{kind:'bottle'}|{kind:'balloon'}|{kind:'wild';wild:Wild}|{kind:'use';id:string;item:BuildId}
type Host={
 scene:THREE.Scene;kit:Kit;pool:(m:THREE.Material)=>Pooled|null;night:boolean;dark:boolean;winter:boolean;still:boolean;today:string
 open:(p:Vec,margin?:number)=>boolean;heightAt:(p:Vec)=>number;/** Kept clear of anything built */noBuild:(p:Vec)=>boolean;rocks:{id:string;x:number;z:number;r:number}[];mailbox:Vec
 /** Kept clear of patches to dig and buildings: the doorstep, the picnic and the mailbox */
 quiet:Vec[]
 /** Where the bottle washes up, and whether there are extra bugs about today */
 beach:Vec;flutter:boolean
 sea:Vec;puff:(at:THREE.Vector3,x:number,z:number)=>void
}
type Critter={bug:Bug;o:THREE.Group;x:number;z:number;to:Vec;p:number;shy:number;gone:number}
type Friend={wild:Wild;o:THREE.Group;x:number;z:number;p:number;hop:number;at:number}
type Shown={id:string;item:string;o:THREE.Group;x:number;z:number;r:number}

export const inGarden=(x:number,z:number)=>[GARDEN,FLOWERBED].some(g=>Math.abs(x-g.x)<2&&Math.abs(z-g.z)<1.45)
/** Built things KONO can do something with, and what the button says. */
/** Somewhere to sit: how high, and how far below the rope it hangs from. */
export const SEATS:Partial<Record<string,{up:number;rope?:number}>>={bench:{up:.44},toadstool:{up:.52},swing:{up:.5,rope:1.42},hammock:{up:.56,rope:.5},gazebo:{up:.05}}
export const USES:Partial<Record<BuildId,string>>={bench:'Sit down',toadstool:'Sit down',swing:'Have a swing',hammock:'Lie back',chimes:'Play a tune',telescope:'Look through it',well:'Listen to the well',gazebo:'Sit in the shade'}

export class Living{
 private h:Host
 private view:LifeView={plots:[],done:new Set(),built:[],gift:null}
 private beds:{o:THREE.Group;key:string;drop:THREE.Mesh;at:Vec;grow:number}[]=[]
 private digs:{o:THREE.Group;at:Vec;y:number}[]=[]
 private critters:Critter[]=[]
 private friends:Friend[]=[]
 private bottle!:THREE.Group
 private balloon!:THREE.Group
 private popped=0
 private kono:Vec={x:0,z:0}
 private nextBug=0
 private built:Shown[]=[]
 private shadows:{o:THREE.Mesh;p:number}[]=[]
 private post:THREE.Mesh
 constructor(h:Host,note:THREE.Mesh){
  this.h=h;this.post=note;note.position.set(h.mailbox.x,2,h.mailbox.z)
  const {kit,scene,winter}=h,soil=winter?0x9a7f78:0x9a6b46
  this.flowerFrame(soil)
  // Six beds in a low wooden frame, with a scarecrow keeping an eye on them
  const frame=new THREE.Group(),bit=(w:number,d:number,x:number,z:number)=>{const m=kit.mesh(new RoundedBoxGeometry(w,.16,d,2,.04),0xc98842,{paint:'wood',ink:.022});m.position.set(x,.07,z);frame.add(m)}
  bit(3.5,.13,0,-1.08);bit(3.5,.13,0,1.08);bit(.13,2.2,-1.72,0);bit(.13,2.2,1.72,0)
  for(let i=0;i<VEG;i++){const p=plotAt(i),x=p.x-GARDEN.x,z=p.z-GARDEN.z,m=kit.mesh(new RoundedBoxGeometry(.98,.12,.94,2,.05),soil,{paint:'plaster',ink:.016});m.position.set(x,.05,z);frame.add(m)
   for(const s of [-.26,0,.26]){const f=kit.mesh(new THREE.CapsuleGeometry(.045,.66,3,7),soil,{ink:false,shadow:false});f.rotation.z=Math.PI/2;f.position.set(x,.105,z+s);frame.add(f)}}
  {const s=new THREE.Group(),put=(g:THREE.BufferGeometry,c:number,x:number,y:number,z:number,o={})=>{const m=kit.mesh(g,c,{ink:.018,...o});m.position.set(x,y,z);s.add(m);return m};put(new THREE.CylinderGeometry(.045,.055,1.3,8),0xa9682f,0,.65,0,{paint:'wood'});put(new THREE.CylinderGeometry(.035,.035,1.1,8),0xa9682f,0,.92,0,{paint:'wood'}).rotation.z=Math.PI/2;put(new THREE.CylinderGeometry(.2,.32,.5,12),0x7fa3d2,0,.86,0,{paint:'plaster'});put(new THREE.SphereGeometry(.22,16,12),0xf3dcae,0,1.3,0,{paint:'thatch'});put(new THREE.CylinderGeometry(.4,.42,.04,18),0xe0ae58,0,1.42,0,{paint:'thatch'});put(new THREE.ConeGeometry(.22,.28,14),0xe0ae58,0,1.56,0,{paint:'thatch'});put(new THREE.ConeGeometry(.035,.14,8),0xf08a4b,0,1.29,.25).rotation.x=Math.PI/2;for(const x of [-.08,.08])put(new THREE.SphereGeometry(.025,8,6),0x3a2a2e,x,1.34,.2,{ink:false});s.position.set(-1.95,0,-1.25);s.rotation.y=.35;frame.add(s)}
  batch(frame,new Set(),h.pool);frame.position.set(GARDEN.x,0,GARDEN.z);scene.add(frame)
  for(let i=0;i<PLOTS;i++){const o=new THREE.Group(),at=plotAt(i);o.position.set(at.x,.1,at.z);scene.add(o);this.beds.push({o,key:'',drop:this.dropMark(),at,grow:1})}
  // Three sparkling patches, in other places every day
  let seed=7;for(const c of h.today)seed=(seed*31+c.charCodeAt(0))%2147483647||7
  const roll=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
  for(let i=0;i<DIGS;i++){
   let at:Vec={x:0,z:0};for(let k=0;k<200;k++){const a=roll()*Math.PI*2,r=3+roll()*10;at={x:Math.cos(a)*r,z:Math.sin(a)*r};if(h.open(at,.45)&&!inGarden(at.x,at.z)&&h.quiet.every(q=>Math.hypot(q.x-at.x,q.z-at.z)>2)&&this.digs.every(d=>Math.hypot(d.at.x-at.x,d.at.z-at.z)>4))break}
   const o=new THREE.Group(),mound=kit.mesh(new THREE.SphereGeometry(.26,14,8,0,Math.PI*2,0,Math.PI/2),winter?0xd9e0f2:0xb98a5c,{paint:'plaster',ink:.016});mound.scale.y=.34;o.add(mound)
   for(const [x,z,k] of [[0,0,.16],[.2,.12,.09],[-.17,.14,.075]] as const){const s=kit.mesh(new THREE.OctahedronGeometry(k,0),0xffd95e,{glow:.8,ink:.012,shadow:false});s.scale.set(.55,1.3,.55);s.position.set(x,.3,z);s.userData.spark=x*9+1;o.add(s)}
   const y=h.heightAt(at);o.position.set(at.x,y,at.z);scene.add(o);this.digs.push({o,at,y})
  }
  // Fish shadows off the end of the jetty
  const dim=bend(new THREE.MeshBasicMaterial({color:h.night?0x0d1a40:0x1f5f92,transparent:true,opacity:.42,depthWrite:false}))
  this.gifts()
  {const o=new THREE.Group(),f=oakSwing(kit);batch(f.children[0],new Set(),h.pool);o.add(f);o.position.set(OAK.x+.7,0,OAK.z+2.1);scene.add(o);this.oak={id:'oak-swing',item:'swing',o,x:o.position.x,z:o.position.z,r:0}}
  for(let i=0;i<4;i++){const m=new THREE.Mesh(new THREE.CircleGeometry(.2+.05*(i%3),18).rotateX(-Math.PI/2).scale(.6,1,1.700),dim);m.position.set(h.sea.x,-.47,h.sea.z);scene.add(m);this.shadows.push({o:m,p:i*1.700})}
 }
 /** The flower bed: rounded soil in a ring of stones, with a little painted sign. */
 private flowerFrame(soil:number){
  const {kit,scene}=this.h,g=new THREE.Group()
  for(let i=VEG;i<PLOTS;i++){const p=plotAt(i),m=kit.mesh(new RoundedBoxGeometry(.98,.12,.94,2,.05),soil,{paint:'plaster',ink:.014});m.position.set(p.x-FLOWERBED.x,.05,p.z-FLOWERBED.z);g.add(m)}
  const n=30,w=1.78,d=1.16;for(let i=0;i<n;i++){const a=i/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a),q=Math.pow(Math.pow(Math.abs(c),4)+Math.pow(Math.abs(s),4),-.25),r=.13+.035*Math.sin(i*2.3),m=kit.mesh(new THREE.SphereGeometry(r,9,6),[0xe0d4c6,0xcfc0b2,0xe8dccb][i%3],{ink:.015});m.scale.y=.75;m.position.set(c*q*w,.06,s*q*d);g.add(m)}
  const post=kit.mesh(new THREE.CylinderGeometry(.03,.035,.55,8),0xa9682f,{ink:.012,paint:'wood'});post.position.set(1.62,.3,-1.28);g.add(post);const sign=kit.mesh(new RoundedBoxGeometry(.5,.32,.05,2,.03),0xfff1da,{ink:.016});sign.position.set(1.62,.62,-1.24);sign.rotation.z=-.06;g.add(sign)
  for(let i=0;i<5;i++){const a=i/5*Math.PI*2,m=kit.mesh(new THREE.SphereGeometry(.045,8,6),0xf9a3bd,{ink:false,shadow:false});m.scale.z=.4;m.position.set(1.62+Math.cos(a)*.055,.63+Math.sin(a)*.055,-1.205);g.add(m)}
  const c=kit.mesh(new THREE.SphereGeometry(.035,8,6),0xffd152,{ink:false,shadow:false});c.scale.z=.5;c.position.set(1.62,.63,-1.195);g.add(c)
  batch(g,new Set(),this.h.pool);g.position.set(FLOWERBED.x,0,FLOWERBED.z);scene.add(g)
 }
 private dropMark(){
  const s=new THREE.Shape();s.moveTo(0,.17);s.bezierCurveTo(.05,.08,.12,0,.12,-.06);s.bezierCurveTo(.12,-.16,-.12,-.16,-.12,-.06);s.bezierCurveTo(-.12,0,-.05,.08,0,.17)
  const m=this.h.kit.mesh(new THREE.ExtrudeGeometry(s,{depth:.03,bevelEnabled:true,bevelSize:.015,bevelThickness:.015,bevelSegments:2,curveSegments:8}),0x6fb8ea,{glow:.3,ink:.016,shadow:false});m.visible=false;this.h.scene.add(m);return m
 }
 /** What the sea and the sky bring, once a day each. */
 private gifts(){
  const {kit,scene,beach}=this.h;this.bottle=bottleFigure(kit);batch(this.bottle,new Set(),this.h.pool);this.bottle.scale.setScalar(1.25);this.bottle.position.set(beach.x,this.h.heightAt(beach),beach.z);scene.add(this.bottle)
  this.balloon=balloonFigure(kit,this.h.night?0xb9a4e0:0xf0605a);batch(this.balloon,new Set(),this.h.pool);this.balloon.visible=false;scene.add(this.balloon)
 }
 where(kind:'bottle'|'balloon'):Vec|null{const o=kind==='bottle'?this.bottle:this.balloon;return o.visible&&!(kind==='balloon'&&this.popped)?{x:o.position.x,z:o.position.z}:null}
 /** The string's let go: the present drops and the balloon's away. */
 catchBalloon(now:number){this.popped=now}
 private clear(o:THREE.Object3D){o.traverse(m=>(m as THREE.Mesh).geometry?.dispose());o.clear()}
 /** The garden, today's patches and what's built, as they stand now. */
 sync(v:LifeView){
  this.view=v
  v.plots.forEach((p,i)=>{const b=this.beds[i],step=p?Math.min(1,p.grown/p.need):0,key=p?p.crop+Math.round(step*20)+(p.ready?'!':''):'';if(b.key!==key){this.clear(b.o);if(p){const f=cropFigure(p.crop,p.ready?1:Math.min(.95,step),this.h.kit,this.h.dark);batch(f,new Set(),this.h.pool);f.scale.setScalar(1.28);b.o.add(f)}if(b.key||key)b.grow=0;b.key=key}})
  this.digs.forEach((d,i)=>{d.o.visible=!v.done.has('dig-'+i)});this.post.visible=!v.done.has('letter');this.bottle.visible=!v.done.has('bottle')
  const ids=new Set(v.built.map(b=>b.id));for(const b of this.built)if(!ids.has(b.id)){this.h.scene.remove(b.o);this.clear(b.o)}this.built=this.built.filter(b=>ids.has(b.id))
  for(const b of v.built){
   let q=this.built.find(x=>x.id===b.id)
   if(!q){const o=new THREE.Group(),f=buildFigure(b.item,this.h.kit,this.h.dark,this.h.winter),moving=new Set<THREE.Object3D>();f.traverse(c=>{if(c.userData.turns||c.userData.swings||c.userData.spins||c.userData.rides)moving.add(c)});batch(f,moving,this.h.pool);for(const m of moving)batch(m,new Set(),this.h.pool);o.add(f)
    if(this.h.dark&&f.userData.lamp&&this.built.filter(x=>x.o.userData.lit).length<3){const l=new THREE.PointLight(0xffd08a,1,4.500,1.800);l.position.y=f.userData.lamp as number;o.add(l);o.userData.lit=true}
    o.userData.born=performance.now();this.h.scene.add(o);q={id:b.id,item:b.item,o,x:b.x,z:b.z,r:BUILDS.find(k=>k.id===b.item)?.r??0};this.built.push(q)}
   this.place(q,b.x,b.z);q.o.rotation.y=b.turn
  }
  this.welcome(v.built)
 }
 /** Wild friends who like what's been built move in beside it; ones whose things have gone wander off. */
 private welcome(built:Built[]){
  const here=wildHere(built,this.h.night)
  this.friends=this.friends.filter(f=>{if(here.some(q=>q.wild===f.wild))return true;this.h.scene.remove(f.o);this.clear(f.o);return false})
  for(const q of here){
   if(this.friends.some(f=>f.wild===q.wild&&Math.hypot(f.x-q.x,f.z-q.z)<2.2&&this.h.open(f,.1)))continue
   const old=this.friends.find(f=>f.wild===q.wild);let at:Vec|null=null
   for(let i=0;i<90&&!at;i++){const a=i*2.4+1.2,r=.45+i*.02,p={x:q.x+Math.sin(a)*r,z:q.z+Math.cos(a)*r};if(this.h.open(p,.34)&&!inGarden(p.x,p.z)&&this.friends.every(f=>f.wild===q.wild||Math.hypot(f.x-p.x,f.z-p.z)>.8))at=p}
   if(!at)continue
   if(old){old.x=at.x;old.z=at.z;continue}
   const o=new THREE.Group(),f=wildFigure(q.wild.id,this.h.kit,this.h.dark);batch(f,new Set(),this.h.pool);o.add(f);this.h.scene.add(o);this.friends.push({wild:q.wild,o,x:at.x,z:at.z,p:Math.random()*9,hop:0,at:performance.now()})
  }
 }
 wilds(){return this.friends}
 /** It hops for joy. */
 greet(w:Wild,now:number){const f=this.friends.find(q=>q.wild===w);if(f)f.hop=now}
 /** How far a swing or hammock has swung; further with someone in it. */
 riders=new Set<string>()
 /** The swing on the great oak: always there, and nobody's to move */
 oak!:Shown
 thing(id:string){return id===this.oak.id?this.oak:this.built.find(b=>b.id===id)}
 swayOf(id:string,t:number){const b=this.thing(id);return this.h.still||!b?0:Math.sin(t*(this.riders.has(id)?1.9:1.3)+b.x)*(this.riders.has(id)?.34:.1)}
 /** Where someone sitting on this is right now, swinging with it. */
 seatAt(id:string,t:number){const b=this.thing(id),s=b&&SEATS[b.item];if(!b||!s)return null;const yaw=b.o.rotation.y,a=s.rope?this.swayOf(id,t):0,out=s.rope?-Math.sin(a)*s.rope:b.item==='bench'?.04:0;return {x:b.x+Math.sin(yaw)*out,z:b.z+Math.cos(yaw)*out,yaw,up:s.up+(s.rope?(1-Math.cos(a))*s.rope:0)}}
 private place(q:Shown,x:number,z:number){q.x=x;q.z=z;q.o.position.set(x,this.h.heightAt({x,z}),z)}
 /** Is something built in the way here? */
 blocked(p:Vec,margin:number,but?:string){return this.built.some(b=>b.r>0&&b.id!==but&&Math.hypot(p.x-b.x,p.z-b.z)<b.r+margin)}
 // Building: which piece is under the finger, and moving it
 pieces(){return this.built}
 move(id:string,x:number,z:number){const q=this.built.find(b=>b.id===id);if(q)this.place(q,x,z)}
 room(p:Vec,r:number,but?:string){return !inGarden(p.x,p.z)&&!this.h.noBuild(p)&&this.h.quiet.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>Math.max(.4,r)+.45)&&this.h.open(p,Math.max(.12,r*.7))&&!this.built.some(b=>b.id!==but&&Math.hypot(p.x-b.x,p.z-b.z)<Math.max(.35,(b.r+r)*.8))}
 /** The nearest thing here KONO could do something with, and what the button would say. */
 near(at:Vec):{t:LifeThing;d:number;label:string}|null{
  let best:{t:LifeThing;d:number;label:string}|null=null
  const offer=(d:number,t:LifeThing,label:string)=>{if(!best||d<best.d)best={t,d,label}},v=this.view
  if(!v.guest){const b=this.where('bottle'),f=this.where('balloon');if(b){const d=Math.hypot(b.x-at.x,b.z-at.z);if(d<1.15)offer(d*.5,{kind:'bottle'},'Open the bottle')}if(f&&!v.done.has('balloon')){const d=Math.hypot(f.x-at.x,f.z-at.z);if(d<1.35)offer(d*.4,{kind:'balloon'},'Catch the present')}}
  for(const c of this.critters){if(c.gone||v.guest)continue;const d=Math.hypot(c.x-at.x,c.z-at.z);if(d<1.250)offer(d*.5,{kind:'bug',bug:c.bug},'Catch the '+c.bug.name.toLowerCase())}
  v.plots.forEach((p,i)=>{const b=this.beds[i],d=Math.hypot(b.at.x-at.x,b.at.z-at.z);if(!v.guest&&d<1.02&&(!p||p.ready||p.thirsty))offer(d,{kind:'plot',i},!p?'Plant something':p.ready?'Pick the '+CROPS.find(c=>c.id===p.crop)!.many:'Water the '+CROPS.find(c=>c.id===p.crop)!.many)})
  this.digs.forEach((g,i)=>{const d=Math.hypot(g.at.x-at.x,g.at.z-at.z);if(d<.9&&!v.done.has('dig-'+i))offer(d,{kind:'dig',i},'Dig here')})
  for(const f of this.friends){const d=Math.hypot(f.x-at.x,f.z-at.z);if(d<1.15&&!v.done.has('wild-'+f.wild.id))offer(d*.6,{kind:'wild',wild:f.wild},'Say hello to '+f.wild.name)}
  for(const b of [this.oak,...this.built]){const say=USES[b.item as BuildId],d=Math.hypot(b.x-at.x,b.z-at.z);if(say&&d<b.r+(b.r?.75:.9))offer(d+.45,{kind:'use',id:b.id,item:b.item as BuildId},say)}
  for(const r of this.h.rocks){const d=Math.hypot(r.x-at.x,r.z-at.z)-r.r;if(d<.6&&!v.done.has(r.id))offer(d+.3,{kind:'gather',source:r.id,item:'stone'},'Chip off some stone')}
  {const d=Math.hypot(this.h.mailbox.x-at.x,this.h.mailbox.z-at.z);if(d<1.250&&!v.done.has('letter'))offer(d*.3,{kind:'letter'},'Read the letter')}
  return best
 }
 caught(bug:Bug,now:number){const c=this.critters.find(x=>x.bug===bug&&!x.gone);if(c)c.gone=now;this.nextBug=now+9000}
 /** Where the fish go: round about, or to the float while a line is in the sea. */
 frame(now:number,dt:number,kono:Vec,speed:number,float:{x:number;z:number;bite:boolean}|null){
  this.kono=kono
  const t=now/1000,still=this.h.still
  for(const b of this.beds){if(b.grow<1){b.grow=still?1:Math.min(1,b.grow+dt*2.200);const q=1-b.grow;b.o.scale.set(1-q*q*.6,1-Math.cos(b.grow*9)*q*q*.9,1-q*q*.6)}const p=this.view.plots[this.beds.indexOf(b)];b.drop.visible=!!p?.thirsty;if(b.drop.visible){b.drop.position.set(b.at.x,1.150+(still?0:Math.sin(t*2.500+b.at.x)*.05),b.at.z);b.drop.rotation.y=still?0:Math.sin(t*1.200)*.5}
   if(p?.ready&&!still)b.o.rotation.z=Math.sin(t*3+b.at.x)*.045;else b.o.rotation.z=0}
  if(!still)for(const d of this.digs)if(d.o.visible)for(const c of d.o.children)if(c.userData.spark){const q=c.userData.spark as number;c.position.y=.32+Math.sin(t*2.200+q)*.07;c.rotation.y=t*1.600+q;c.scale.setScalar(.75+Math.max(0,Math.sin(t*3+q))*.35);c.scale.y*=1.700}
  this.post.position.y=1.950+(still?0:Math.sin(t*2.400)*.07)
  for(const b of [this.oak,...this.built])for(const c of b.o.children[0]?.children??[]){if(still)break;if(c.userData.turns)c.rotation.z=-t*.8;if(c.userData.swings)c.rotation.x=this.swayOf(b.id,t);if(c.userData.spins)c.rotation.y=t*2.6;if(c.userData.rides)c.rotation.y=t*.55}
  if(!still)for(const b of this.built){const e=(now-(b.o.userData.born as number))/420;b.o.scale.setScalar(e<1?Math.max(.01,1+Math.sin(e*Math.PI*1.500)*(1-e)*.35-(1-e)*(1-e)):1)}
  // Wild friends breathe, hop now and then, and turn to look at KONO
  for(const f of this.friends){
   const born=Math.min(1,(now-f.at)/500),pop=still?1:born<1?1+Math.sin(born*Math.PI*1.5)*(1-born)*.4-(1-born)*(1-born):1,e=(now-f.hop)/900,near=Math.hypot(kono.x-f.x,kono.z-f.z)<3.2
   const idle=Math.max(0,Math.sin(t*.7+f.p)-.93)*4,up=still?0:e<1&&f.hop?Math.abs(Math.sin(e*Math.PI*2))*.32:idle*.3+(f.wild.id==='gustling'||f.wild.id==='dozebat'?.16+Math.sin(t*1.6+f.p)*.05:0)
   f.o.position.set(f.x,this.h.heightAt(f)+up,f.z);const breath=still?0:Math.sin(t*2.1+f.p)*.018;f.o.scale.set(Math.max(.01,pop)*1.12*(1+breath),Math.max(.01,pop)*1.12*(1-breath),Math.max(.01,pop)*1.12*(1+breath))
   // (never so far round that its face is out of sight)
   const want=near?Math.max(-1.05,Math.min(1.05,Math.atan2(kono.x-f.x,kono.z-f.z))):Math.sin(t*.25+f.p)*.5,turn=Math.atan2(Math.sin(want-f.o.rotation.y),Math.cos(want-f.o.rotation.y));f.o.rotation.y+=still?turn:turn*Math.min(1,dt*3)
  }
  // The balloon drifts over the island on the wind, low enough to reach, and round again
  {const o=this.balloon,e=t%80/80,gone=this.popped?(now-this.popped)/1000:0;o.visible=!this.view.guest&&(!this.view.done.has('balloon')||gone>0&&gone<3)&&(e>.04||gone>0)
   if(gone>0){o.position.y+=dt*2.6;o.rotation.z=Math.sin(t*7)*.12;if(gone>3)o.visible=false}
   else if(o.visible){const x=-17+e*34,z=1.6+Math.sin(e*Math.PI*3)*3.4;o.position.set(x,Math.max(0,this.h.heightAt({x,z}))+.35+(still?0:Math.sin(t*1.1)*.14),z);if(!still){o.rotation.z=Math.sin(t*.9)*.09;o.rotation.x=Math.sin(t*.7+1)*.07}}}
  // Creatures come and go, up to three about at once; a rushing KONO makes one hop away (once), a gentle one doesn't
  const most=this.h.flutter?8:3;if(this.critters.filter(c=>!c.gone).length<most&&now>this.nextBug){this.nextBug=now+(this.critters.length<most?0:6000);const pool=bugsOut(this.h.night,this.h.winter).filter(b=>!this.critters.some(c=>c.bug===b&&!c.gone)),bug=pool[Math.floor(Math.random()*pool.length)],at=bug&&this.spot(kono,3.500);if(bug&&at){const f=bugFigure(bug,this.h.kit),wings=new Set<THREE.Object3D>();f.traverse(c=>{if(c.userData.wing)wings.add(c)});batch(f,wings,this.h.pool);for(const w of wings)batch(w,new Set(),this.h.pool);const o=new THREE.Group();o.add(f);o.scale.setScalar(1.150);this.h.scene.add(o);this.critters.push({bug,o,x:at.x,z:at.z,to:at,p:Math.random()*9,shy:0,gone:0})}}
  for(const c of this.critters){
   if(c.gone){const q=(now-c.gone)/260;c.o.scale.setScalar(Math.max(.01,1.150*(1+q*.5-q*q*1.500)));if(q>1){this.h.scene.remove(c.o);this.clear(c.o)}continue}
   const d=Math.hypot(c.x-kono.x,c.z-kono.z),air=c.bug.kind!=='beetle'
   if(d<1.900&&speed>3.100&&!c.shy&&!still){c.shy=1;const a=Math.atan2(c.x-kono.x,c.z-kono.z);for(const q of [0,.7,-.7,1.400,-1.400]){const to={x:c.x+Math.sin(a+q)*2.200,z:c.z+Math.cos(a+q)*2.200};if(this.h.open(to,.2)){c.to=to;break}}}
   const dx=c.to.x-c.x,dz=c.to.z-c.z,g=Math.hypot(dx,dz);if(g<.12){if(Math.random()<dt*.35){const to=this.spot({x:99,z:99},0,c);if(to)c.to=to}}else if(!still){const v=Math.min(g,(c.shy===1&&d<3?3:air?.65:.32)*dt);c.x+=dx/g*v;c.z+=dz/g*v;c.o.rotation.y=Math.atan2(dx,dz)}
   if(c.shy===1&&d>2.600)c.shy=2
   c.o.position.set(c.x,this.h.heightAt(c)+(air?.85+(still?0:Math.sin(t*2+c.p)*.14):.01),c.z);if(!still)c.o.children[0].traverse(w=>{if(w.userData.wing)w.rotation.z=(w.userData.wing as number)*Math.sin(t*(c.bug.kind==='hum'?40:14)+c.p)*(c.bug.kind==='hum'?.35:.75)})
  }
  this.critters=this.critters.filter(c=>!c.gone||now-c.gone<300)
  this.shadows.forEach((s,i)=>{const a=t*(.28+i*.05)*(i%2?1:-1)+s.p,hunt=float&&i===0,x=hunt?float.x+Math.sin(t*1.800)*(float.bite?.05:.7):this.h.sea.x+Math.cos(a)*(1.300+i*.45),z=hunt?float.z+Math.cos(t*1.800)*(float.bite?.05:.7):this.h.sea.z+Math.sin(a)*(1+i*.35),px=s.o.position.x,pz=s.o.position.z,k=still?1:Math.min(1,dt*2.500);s.o.position.x+=(x-px)*k;s.o.position.z+=(z-pz)*k;if(Math.hypot(x-px,z-pz)>.01)s.o.rotation.y=Math.atan2(x-px,z-pz)})
 }
 private spot(away:Vec,far:number,near?:Vec){for(let i=0;i<30;i++){const a=Math.random()*Math.PI*2,r=near?.6+Math.random()*1.600:2+Math.random()*7.500,p={x:(near?.x??this.kono.x*.8)+Math.cos(a)*r,z:(near?.z??this.kono.z*.8)+Math.sin(a)*r};if(this.h.open(p,.2)&&Math.hypot(p.x-away.x,p.z-away.z)>far)return p}return null}
 bugs(){return this.critters.filter(c=>!c.gone)}
 bedAt(i:number){return this.beds[i].at}
 patches(){return this.digs.map((d,i)=>({...d.at,i})).filter(d=>!this.view.done.has('dig-'+d.i))}
}
