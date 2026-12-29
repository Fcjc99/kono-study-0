import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {FETCH,type Traveller,type TravellerId} from '../../store/islandLife'
import {batch,type Pooled} from './batch'
import type {Kit} from './friends'
import {CAMPS,type Spot} from './land'

/** Whoever's passing through today (store/islandLife › travellerFor), and the bits of theirs that blew away. */
type P=[number,number,number]
type Opts=Parameters<Kit['mesh']>[2]
export function travellerFigure(id:TravellerId,kit:Kit,dark:boolean){
 const g=new THREE.Group(),put=(geo:THREE.BufferGeometry,c:number,p:P,o:Opts={},r?:P,s?:P)=>{const m=kit.mesh(geo,c,{ink:.018,...o});m.position.set(...p);if(r)m.rotation.set(...r);if(s)m.scale.set(...s);g.add(m);return m},ball=(r:number,c:number,p:P,s?:P,o:Opts={})=>put(new THREE.SphereGeometry(r,20,14),c,p,o,undefined,s)
 let tall:number
 if(id==='fluffle'){
  for(const [x,y,z,r] of [[0,.62,-.08,.4],[-.32,.55,-.05,.28],[.32,.55,-.05,.28],[-.18,.84,-.1,.27],[.2,.86,-.12,.25],[0,.5,-.36,.3],[0,.4,.06,.28]] as const)ball(r,0xf7f5ff,[x,y,z],undefined,{ink:.022,glow:dark?.25:0})
  ball(.24,0xc9b8e6,[0,.68,.27],[1,1.02,.8]);kit.face(g,.7,.47,.095,.036);for(const s of [-1,1]){put(new THREE.TorusGeometry(.075,.03,8,16,4.4),0xf0c060,[s*.23,.86,.2],{ink:.012},[0,s*.9,s>0?.4:2.2]);ball(.08,0xc9b8e6,[s*.29,.68,.2],[1.5,.55,.6]);for(const z of [-.24,.1])ball(.075,0xc9b8e6,[s*.17,.12,z],[1,1.4,1])}
  for(let i=0;i<3;i++)ball(.045,0x8fc4e8,[-.2+i*.2,.07-(i%2)*.03,-.1],[.8,1.3,.8],{ink:.008,shadow:false});tall=1.15
 }else if(id==='pinch'){
  // A teapot to live in: spout, lid and handle, with a crab looking out of the front
  ball(.44,0x6fb0c8,[0,.52,-.12],[1.05,.9,1],{paint:'plaster',ink:.024});for(let i=0;i<5;i++)ball(.055,0xfffaf0,[Math.sin(i*1.26-2.5)*.44,.56,-.12+Math.cos(i*1.26-2.5)*.42],[1,1,.6],{ink:false})
  put(new THREE.CylinderGeometry(.2,.24,.07,20),0x5897b0,[0,.92,-.12]);ball(.07,0xf2c14e,[0,1,-.12]);put(new THREE.CylinderGeometry(.05,.1,.42,12),0x6fb0c8,[.52,.66,-.12],{},[0,0,-.85]);put(new THREE.TorusGeometry(.17,.04,8,20,4),0x6fb0c8,[-.5,.55,-.12],{},[0,0,1.15])
  ball(.25,0xef7a5c,[0,.27,.25],[1.15,.78,.85]);kit.face(g,.33,.46,.09,.036);for(const s of [-1,1]){ball(.12,0xef7a5c,[s*.4,.25,.4],[1,1.1,.75]);put(new THREE.ConeGeometry(.06,.15,9),0xef7a5c,[s*.45,.4,.4],{ink:.012},[0,0,-s*.25]);for(const z of [.05,.2])put(new THREE.CapsuleGeometry(.035,.2,3,8),0xd9623f,[s*.32,.1,z],{ink:.01},[0,0,s*.9])}
  put(new RoundedBoxGeometry(.3,.22,.12,2,.03),0xc98842,[.3,.42,.42],{paint:'wood',ink:.014},[0,.3,0]);put(new RoundedBoxGeometry(.16,.12,.02,2,.01),0xfffaf0,[.31,.56,.42],{ink:.008},[0,.3,.15]);tall=1.12
 }else if(id==='dawdle'){
  put(new THREE.CapsuleGeometry(.17,.85,6,16),0xe8c48a,[0,.16,.05],{},[Math.PI/2,0,0],[1.1,1,.8]);ball(.21,0xe8c48a,[0,.5,.55],[1,1.15,.95]);put(new THREE.CylinderGeometry(.13,.16,.34,14),0xe8c48a,[0,.32,.5],{ink:.014},[-.25,0,0]);kit.face(g,.52,.735,.085,.034);for(const s of [-1,1]){put(new THREE.CylinderGeometry(.02,.026,.26,7),0xe8c48a,[s*.1,.8,.55],{ink:.01},[0,0,-s*.25]);ball(.045,0xc98842,[s*.135,.94,.55],undefined,{ink:.01})}
  // The shop: a snail's house with a striped awning, a counter and a lamp
  put(new THREE.CylinderGeometry(.46,.46,.42,26),0xb9764a,[0,.62,-.18],{paint:'wood',ink:.024},[0,0,Math.PI/2]);for(const s of [-1,1])for(const [r,t] of [[.34,.045],[.19,.04]] as const)put(new THREE.TorusGeometry(r,t,8,24),0xe7bd88,[s*.22,.62,-.18],{ink:.01},[0,Math.PI/2,0])
  for(let i=0;i<6;i++)put(new RoundedBoxGeometry(.155,.05,.46,2,.015),i%2?0xfff6e4:0xe2675a,[-.39+i*.156,1.19,-.02],{ink:.012},[.35,0,0]);for(const s of [-1,1])put(new THREE.CylinderGeometry(.02,.02,.5,6),0x8a5638,[s*.42,.95,.12],{ink:false})
  put(new RoundedBoxGeometry(.8,.05,.2,2,.02),0xdba56c,[0,.86,.17],{paint:'wood',ink:.012});for(const [x,c] of [[-.26,0xe2574c],[-.08,0xf2c14e],[.1,0x8fb551]] as const)ball(.06,c,[x,.93,.18],undefined,{ink:.01});ball(.07,dark?0xffd98a:0xfff0c4,[.33,1.02,.22],undefined,{glow:dark?.9:.2,ink:.012});tall=1.35
 }else{
  put(new THREE.CapsuleGeometry(.2,.36,8,18),0x8fc062,[0,.5,0],{ink:.022},[.08,0,0]);ball(.25,0x9fd070,[0,.95,.05],[1.05,.95,.95],{ink:.022});kit.face(g,.97,.275,.1,.04)
  for(const s of [-1,1]){put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(s*.08,1.15,.05),new THREE.Vector3(s*.2,1.42,.05),new THREE.Vector3(s*.42,1.46,.12)]),14,.014,6),0x5f8a3c,[0,0,0],{ink:false});ball(.035,0xf2c14e,[s*.42,1.46,.12],undefined,{ink:.008});put(new THREE.CapsuleGeometry(.05,.36,4,10),0x7fae54,[s*.24,.32,-.14],{ink:.014},[.75,0,s*.12]);put(new THREE.CapsuleGeometry(.04,.3,4,10),0x7fae54,[s*.24,.13,-.05],{ink:.012},[-.9,0,0]);put(new THREE.ConeGeometry(.075,.13,4),0xe2574c,[s*.07,.72,.21],{ink:.01},[0,0,s*Math.PI/2])}
  // Fiddle under the chin, bow in the other hand
  for(const [x,y,r] of [[.24,.66,.12],[.36,.76,.09]] as const)put(new THREE.CylinderGeometry(r,r,.07,18),0xb9682f,[x,y,.22],{paint:'wood',ink:.014},[Math.PI/2-.2,0,0]);put(new THREE.CylinderGeometry(.018,.018,.3,6),0x6b4632,[.5,.88,.22],{ink:.008},[0,0,-.85]);const bow=put(new THREE.CylinderGeometry(.01,.01,.72,5),0xfff1da,[.24,.74,.32],{ink:.008},[0,0,.75]);bow.userData.bow=true;tall=1.6
 }
 g.userData.tall=tall;return g
}
export type Host={scene:THREE.Scene;kit:Kit;pool:(m:THREE.Material)=>Pooled|null;dark:boolean;still:boolean;open:(p:Spot,margin:number)=>boolean;heightAt:(p:Spot)=>number;today:string
 puff:(at:THREE.Vector3,color:number,x:number,z:number)=>void;tag:(name:string)=>THREE.Mesh;mark:()=>THREE.Mesh
 say:(who:string,line:string)=>void;/** One more brought back */got:(n:number)=>void;/** It's done: thank-yous and presents are up to the page */help:()=>void;dance:()=>void}
export class Visitor{
 at:Spot
 r=.62
 who:Traveller
 private h:Host
 private o:THREE.Group
 private tag:THREE.Mesh
 private mark:THREE.Mesh
 private bits:{o:THREE.Group;x:number;z:number;p:number}[]=[]
 private got=0
 private state:'new'|'busy'|'ready'|'done'
 private wish:string
 private glad=0
 constructor(h:Host,who:Traveller,camp:number,/** What it's after, in words */wish:string,done:boolean){
  this.h=h;this.who=who;this.at=CAMPS[camp];this.wish=wish;this.state=done?'done':'new'
  this.o=travellerFigure(who.id,h.kit,h.dark);const bow=this.o.children.filter(c=>c.userData.bow);batch(this.o,new Set(bow),h.pool);this.o.scale.setScalar(1.18);h.scene.add(this.o)
  this.tag=h.tag(who.name);this.mark=h.mark()
  if(who.does==='fetch'&&!done){let s=[...h.today].reduce((a,c)=>(a*31+c.charCodeAt(0))%2147483647,7);const roll=()=>(s=(s*16807)%2147483647)/2147483647
   for(let i=0;i<FETCH;i++){const o=new THREE.Group();if(who.id==='fluffle')for(const [x,y,z,r] of [[0,0,0,.17],[-.14,-.03,0,.12],[.15,-.02,.02,.13],[.03,.1,-.02,.12]] as const){const m=h.kit.mesh(new THREE.SphereGeometry(r,14,10),0xf7f5ff,{ink:.018,glow:.25});m.position.set(x,y,z);o.add(m)}
    else{const e=h.kit.mesh(new RoundedBoxGeometry(.44,.3,.04,2,.015),0xfffaf0,{ink:.018}),w=h.kit.mesh(new THREE.SphereGeometry(.05,12,8),0xe2574c,{ink:.01});w.scale.z=.5;w.position.z=.03;o.add(e,w);const f=h.kit.mesh(new THREE.ConeGeometry(.21,.13,3),0xf0e4cf,{ink:false});f.rotation.set(0,0,Math.PI);f.scale.z=.12;f.position.set(0,.075,.024);o.add(f);o.rotation.x=-.5}
    batch(o,new Set(),h.pool);let at={x:0,z:3};for(let k=0;k<120;k++){const a=roll()*Math.PI*2,d=3+roll()*9;at={x:Math.cos(a)*d,z:Math.sin(a)*d};if(h.open(at,.5)&&this.bits.every(b=>Math.hypot(b.x-at.x,b.z-at.z)>3.5)&&Math.hypot(at.x-this.at.x,at.z-this.at.z)>4)break}
    o.visible=false;h.scene.add(o);this.bits.push({o,...at,p:i*1.7})}}
 }
 get label(){return this.state==='ready'?'Give '+this.who.name+' the '+this.who.thing:this.state==='new'&&this.who.does==='dance'?'Dance for '+this.who.name:'Talk to '+this.who.name}
 /** Where the nearest thing still missing is, while KONO is looking */
 aim(k:Spot):Spot|null{if(this.state!=='busy')return this.state==='ready'?this.at:null;let best:Spot|null=null,d=Infinity;for(const b of this.bits){const q=Math.hypot(b.x-k.x,b.z-k.z);if(q<d){d=q;best=b}}return best}
 talk(now:number){
  const w=this.who,say=(l:string)=>this.h.say(w.name,l)
  if(this.state==='done')say(w.bye)
  else if(this.state==='ready'){this.state='done';this.glad=now;this.h.help()}
  else if(w.does==='fetch'){if(this.state==='new'){this.state='busy';for(const b of this.bits)b.o.visible=true;say(w.ask)}else say(this.bits.length+' to go. Follow the arrow, it has a nose for '+w.thing+'.')}
  else if(w.does==='trade'){if(this.state==='new'){this.state='busy';say(w.ask.replace('$',this.wish))}else this.h.help()}
  else{say(w.ask);this.state='busy';this.h.dance()}
 }
 /** What the page says came of it */
 finish(ok:boolean,now:number){if(ok){this.state='done';this.glad=now}else this.state='busy'}
 frame(now:number,k:Spot,busy:boolean){
  const {h}=this,t=h.still?0:now/1000,y=h.heightAt(this.at),near=Math.hypot(k.x-this.at.x,k.z-this.at.z)<4,cheer=(now-this.glad)/1000,up=h.still?0:this.glad&&cheer<1.2?Math.abs(Math.sin(cheer/1.2*Math.PI*3))*.3:this.who.id==='fluffle'?.12+Math.sin(t*1.5)*.06:Math.abs(Math.sin(t*1.6))*.02
  this.o.position.set(this.at.x,y+up,this.at.z);const want=near?Math.max(-.7,Math.min(.7,Math.atan2(k.x-this.at.x,k.z-this.at.z))):h.still?.2:Math.sin(t*.4)*.35;this.o.rotation.y+=(want-this.o.rotation.y)*(h.still?1:.08);this.o.rotation.z=this.who.id==='pip'&&!h.still?Math.sin(t*3.2)*.06:0
  for(const c of this.o.children)if(c.userData.bow&&!h.still)c.position.x=.24+Math.sin(t*6.4)*.09
  const tall=(this.o.userData.tall as number)*1.18;this.tag.position.set(this.at.x,y+up+tall+.3,this.at.z);this.mark.visible=this.state==='new'||this.state==='ready';this.mark.position.set(this.at.x,y+up+tall+.85+Math.sin(t*3)*.06,this.at.z)
  if(this.state!=='busy')return
  for(const b of [...this.bits]){
   const wool=this.who.id==='fluffle';b.o.position.set(b.x+(wool?Math.sin(t*.8+b.p)*.3:0),h.heightAt(b)+(wool?.85+Math.sin(t*1.7+b.p)*.12:.3+Math.sin(t*2+b.p)*.05),b.z);b.o.rotation.y=Math.sin(t+b.p)*.5
   if(!busy&&Math.hypot(b.x-k.x,b.z-k.z)<.85){this.bits=this.bits.filter(q=>q!==b);h.scene.remove(b.o);for(let i=0;i<6;i++)h.puff(b.o.position.clone(),0xfffaf0,Math.sin(i)*1.4,Math.cos(i)*1.4);this.got++;if(!this.bits.length)this.state='ready';h.got(this.got)}
  }
 }
}
