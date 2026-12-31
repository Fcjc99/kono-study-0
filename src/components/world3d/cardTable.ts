import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {Light} from '../../store/konoWorld'
import {ROBOTS,type RobotMood} from '../../store/cardRobots'
import {batch} from './batch'
import {artKey,nightKey,paintBack,paintCloth,paintFace,paintNight,type Art,type TableGame} from './cardFaces'
import {CURVE,N,shore} from './isleLand'
import {palmFigure} from './isleProps'
import {ground} from './paint'
import {scenery} from './scenery'
import {Scene3D,type Pin} from './scene3d'
import {bend,bendUniform,TOON} from './studio'

/** The table KONO Seven and KONO Last Card are played at: a round wooden table on a little island, four robots across
 * from you, and real cards that flip over, fly and land. The game says where every card is (`tell`); cards that weren't
 * there before come from the pile or from whoever played them, and the ones that are gone go to the used pile. */
export type Placed={id:number;art:Art;at:'stack'|'front'|'hand'|'mine'|'grid'|'held'|'pond'|'rack'|'meld'|'show';seat:number;i:number;n:number;/** Turned sideways: the repeat that ended it */twin?:boolean;/** Its other side is up: the night side, or its back */over?:boolean}
export type TableView={active:number;moods:RobotMood[];dir:1|-1;pile:number;cards:Placed[];/** Flip Side after dark */dark?:boolean}
type Move={o:THREE.Group;at:Placed['at'];p0:THREE.Vector3;q0:THREE.Quaternion;s0:number;p1:THREE.Vector3;q1:THREE.Quaternion;s1:number;born:number;ms:number;high:number;leaving:boolean;spin:number;over:boolean;/** Lying still */done?:boolean}
type Bot={o:THREE.Group;head:THREE.Group;eyes:Record<'open'|'happy'|'sad'|'asleep',THREE.Object3D>;bulb:THREE.MeshToonMaterial;hands:THREE.Object3D[];p:number;at:THREE.Vector3;since:number;mood:RobotMood}
/** A mahjong tile */
const TW=.27,TH=.36,TD=.19
const TOP=1.06,R=2.95,CW=.66,CH=.95,THICK=.022
const flat=(yaw=0,tilt=0)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2+tilt,0,yaw,'YXZ'))
const ease=(t:number)=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2

export class CardTable extends Scene3D{
 private bots:Bot[]=[]
 private angles:number[]
 private cloth:THREE.MeshToonMaterial
 private dusk=0
 private sunny=0
 private cards=new Map<number,Move>()
 private faces=new Map<string,THREE.Material>()
 private back:THREE.Material
 private edge:THREE.Material
 private body:THREE.BufferGeometry
 private face2:THREE.BufferGeometry
 private pile:THREE.Group[]=[]
 private spots=new THREE.Group()
 private ring:THREE.Mesh
 private ringAt=0
 private view:TableView={active:-1,moods:['idle','idle','idle','idle'],dir:1,pile:0,cards:[]}
 private lift=0
 private turned=0
 private first=true
 /** Mahjong: every tile's body and its ink line, each drawn in one go */
 private bodies:THREE.InstancedMesh[]=[]
 private stirred=true
 private sway:THREE.Object3D[]=[]
 private game:TableGame
 constructor(canvas:HTMLCanvasElement,game:TableGame,light:Light,still:boolean,who:number[]=[1,2,3,4]){
  // By lantern light at night, so the cards stay easy to read
  super(canvas,light==='night'?'dusk':light,still);this.game=game;this.angles=[0,...(game==='tiles'?[66,0,-66]:who.length===3?[-62,0,62]:[-66,-23,23,66]).map(a=>a*Math.PI/180)];this.usual=45
  const s=this.scene,small=this.small,turf=[0x6f9f50,0x94c062,0xbdd97c];let v=41;const rnd=()=>{v=(v*16807)%2147483647;return v/2147483647}
  const land={c:{x:0,z:-1.5},r:Array.from({length:N},(_,i)=>{const a=i/N*Math.PI*2;return 8+.45*Math.sin(a*3+2)+.3*Math.sin(a*5)})}
  const grass=bend(new THREE.MeshToonMaterial({map:ground(24,'summer',[],small),gradientMap:TOON})),make=scenery({kit:this.kit,scene:s,winter:false,small,rnd,turf,grass}),sand=this.soft(0xf4dcae,{paint:'plaster'}),wall=this.soft(0xd9a86c)
  make.slab(shore(land,1.5),.6,-.42,sand,sand,.5,land.c,12,3);make.slab(shore(land,0),1.8,0,grass,wall,.5,land.c,10,1.7)
  this.sea([{c:land.c,r:land.r.map(r=>r+2)}])
  for(const [x,z,k,lean] of [[-5.2,-3.6,1.45,-.7],[5.4,-3.9,1.5,.7],[-3.4,-6.6,1.2,-.4],[3.6,-7,1.25,.5]] as const){const o=palmFigure(this.kit,k,lean);o.position.set(x,0,z);o.rotation.y=rnd()*6;s.add(o);this.sway.push(o)}
  for(const [x,z,c] of [[-4.4,-1.2,0xf59aa8],[4.6,-1.4,0xffcb57],[-2.2,-5.4,0xffcb57],[2.3,-5.6,0xf59aa8],[0,-6.2,0xfff8ea]] as const){const g=new THREE.Group();for(let i=0;i<5;i++){const a=i*2.4,f=this.mesh(new THREE.IcosahedronGeometry(.13,1),i%2?0xfff8ea:c,{ink:.014});f.scale.y=.7;f.position.set(Math.cos(a)*.34*(i?1:0),.24+(i%3)*.08,Math.sin(a)*.3*(i?1:0));g.add(f)}const b=this.mesh(new THREE.IcosahedronGeometry(.34,2),0x7fb452,{paint:'leaf',ink:.02});b.scale.set(1.2,.6,1);b.position.y=.08;g.add(b);this.put(g,{x,z})}
  // ── The table: a turned leg, a thick round top with a soft rim, and a woven cloth
  const rim=new THREE.LatheGeometry([[0,-.2],[R-.1,-.2],[R+.02,-.15],[R+.06,-.06],[R+.02,.02],[R-.08,.05],[0,.05]].map(p=>new THREE.Vector2(...p as [number,number])),72),top=this.mesh(rim,0xc98a4e,{paint:'wood',ink:.035});top.position.y=TOP-.06;s.add(top)
  const leg=this.mesh(new THREE.LatheGeometry([[.95,0],[.9,.1],[.42,.22],[.34,.5],[.46,.7],[.4,.95]].map(p=>new THREE.Vector2(...p as [number,number])),28),0xa9703f,{paint:'wood',ink:.03});s.add(leg)
  this.cloth=bend(new THREE.MeshToonMaterial({map:paintCloth(game),gradientMap:TOON}));this.sunny=this.sun.intensity;const cloth=new THREE.Mesh(new THREE.CircleGeometry(R-.2,72).rotateX(-Math.PI/2),this.cloth);cloth.position.y=TOP;cloth.receiveShadow=true;s.add(cloth)
  // A gold ring round the cloth, brightest at whoever's turn it is
  this.ring=new THREE.Mesh(new THREE.RingGeometry(R-.21,R-.1,60,1,-.3,.6).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({color:0xffd75e})));this.ring.position.y=TOP+.012;s.add(this.ring)
  // Which way play goes: little arrows that drift round the middle
  if(game==='last'){for(let i=0;i<10;i++){const a=i/10*Math.PI*2,sh=new THREE.Shape();sh.moveTo(-.09,-.1);sh.lineTo(.1,0);sh.lineTo(-.09,.1);sh.lineTo(-.03,0);const m=new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({color:0xe9dcff,transparent:true,opacity:.75,side:THREE.DoubleSide})));m.position.set(Math.cos(a)*1.38,0,Math.sin(a)*1.38);m.rotation.y=-a-Math.PI/2;this.spots.add(m)}this.spots.position.y=TOP+.014;s.add(this.spots)}
  // ── Cards: a rounded sheet with some thickness, a painted face and back
  const w=CW/2,h=CH/2,q=.075,shape=new THREE.Shape();shape.moveTo(-w+q,-h);shape.lineTo(w-q,-h);shape.quadraticCurveTo(w,-h,w,-h+q);shape.lineTo(w,h-q);shape.quadraticCurveTo(w,h,w-q,h);shape.lineTo(-w+q,h);shape.quadraticCurveTo(-w,h,-w,h-q);shape.lineTo(-w,-h+q);shape.quadraticCurveTo(-w,-h,-w+q,-h)
  this.body=new THREE.ExtrudeGeometry(shape,{depth:THICK,bevelEnabled:false,curveSegments:6}).translate(0,0,-THICK/2)
  const f=this.face2=new THREE.ShapeGeometry(shape,6),uv=f.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/CW+.5,uv.getY(i)/CH+.5)
  if(game==='tiles'){
   // A tile: ivory in front, jade behind, the two colors baked into one shape
   const g=this.body=new RoundedBoxGeometry(TW,TH,TD,1,.028),p=g.attributes.position,ivory=new THREE.Color(0xfff6e2),jade=new THREE.Color(0x2f9a68),col=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){(p.getZ(i)<-TD*.12?jade:ivory).toArray(col,i*3)}g.setAttribute('color',new THREE.BufferAttribute(col,3))
   this.face2=new THREE.PlaneGeometry(TW*.86,TH*.88)
  }
  this.edge=game==='tiles'?bend(new THREE.MeshToonMaterial({color:0xffffff,vertexColors:true,gradientMap:TOON})):this.soft(0x6b4433);this.back=this.paperOf(paintBack(game))
  if(game==='tiles'){for(const m of [this.edge,this.inkFor(0x8a5a3a,.016)]){const all=new THREE.InstancedMesh(this.body,m,136);all.count=0;all.frustumCulled=false;all.castShadow=all.receiveShadow=!this.bodies.length;this.bodies.push(all);s.add(all)}}
  else for(let i=0;i<12;i++){const c=this.cardFigure(null);c.position.set(this.pileAt.x+Math.sin(i*7)*.012,TOP+.015+i*(THICK+.004),this.pileAt.z+Math.cos(i*5)*.012);c.quaternion.copy(flat(Math.sin(i*3)*.03)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI));s.add(c);this.pile.push(c)}
  // ── The robots
  who.forEach((id,k)=>this.bots.push(this.robot(id,k+1)))
  batch(s,new Set<THREE.Object3D>([...this.bots.map(b=>b.o),...this.pile,...this.sway,this.spots,this.ring,cloth,...this.bodies]),this.pool,12)
 }
 private get pileAt(){return this.game==='seven'?new THREE.Vector3(-.5,0,.12):new THREE.Vector3(-.56,0,.05)}
 private paperOf(map:THREE.Texture){return bend(new THREE.MeshToonMaterial({map,gradientMap:TOON,emissiveMap:map,emissive:0xffffff,emissiveIntensity:this.dark?.55:.14}))}
 private cardFigure(art:Art|null){
  if(this.game==='tiles')return this.tileFigure(art)
  const g=new THREE.Group(),b=new THREE.Mesh(this.body,this.edge);b.castShadow=true;g.add(b)
  if(art){const k=artKey(art);let m=this.faces.get(k);if(!m){m=this.paperOf(paintFace(art));this.faces.set(k,m)}const f=new THREE.Mesh(this.face2,m);f.position.z=THICK/2+.0015;f.receiveShadow=true;g.add(f)}
  let behind=this.back;if(art&&'card' in art&&art.night){const k=nightKey(art.night),m=this.faces.get(k)??this.paperOf(paintNight(art.night));this.faces.set(k,m);behind=m}
  const back=new THREE.Mesh(this.face2,behind);back.rotation.y=Math.PI;back.position.z=-THICK/2-.0015;back.receiveShadow=true;g.add(back)
  return g
 }
 private tileFigure(art:Art|null){
  const g=new THREE.Group()
  if(art){const k=artKey(art);let m=this.faces.get(k);if(!m){m=this.paperOf(paintFace(art));this.faces.set(k,m)}const f=new THREE.Mesh(this.face2,m);f.position.z=TD/2+.002;g.add(f)}
  return g
 }
 /** A robot on a stump: a head of its own shape with a screen for a face, a round body, and two hands on the table. */
 private spot(seat:number,r:number){const a=this.angles[seat];return new THREE.Vector3(Math.sin(a)*r,0,seat?-Math.cos(a)*r:r)}
 private robot(i:number,seat:number):Bot{
  const {body,dark}=ROBOTS[i-1],c=new THREE.Color(body).getHex(),d=new THREE.Color(dark).getHex(),o=new THREE.Group(),head=new THREE.Group(),was=this.inkW;this.inkW=.022
  const add=(m:THREE.Object3D,x:number,y:number,z:number,to:THREE.Object3D=o)=>{m.position.set(x,y,z);to.add(m);return m}
  add(this.mesh(new THREE.CylinderGeometry(.42,.48,.62,18),0xb98a5c,{paint:'wood'}),0,.31,0)
  const torso=this.mesh(new THREE.SphereGeometry(.46,26,18),c);torso.scale.set(1,.98,.86);add(torso,0,1.02,0);add(this.mesh(new THREE.TorusGeometry(.4,.045,8,26).rotateX(Math.PI/2),d,{ink:false}),0,1.06,0)
  const badge=this.mesh(new THREE.CylinderGeometry(.11,.11,.05,18).rotateX(Math.PI/2),0xffcb57,{ink:.012});add(badge,0,1.12,.38);add(this.mesh(new THREE.CylinderGeometry(.14,.17,.14,14),d),0,1.5,0)
  // Heads: a box, a bucket, a ball and a dome
  const skull=i===1?new RoundedBoxGeometry(1.02,.8,.8,5,.2):i===2?(()=>{const g=new RoundedBoxGeometry(1.04,.8,.8,5,.14),p=g.attributes.position;for(let k=0;k<p.count;k++){const t=1-(p.getY(k)+.4)/.8*.24;p.setX(k,p.getX(k)*t);p.setZ(k,p.getZ(k)*t)}g.computeVertexNormals();return g})():i===3?new THREE.SphereGeometry(.54,30,22):(()=>{const g=new THREE.CapsuleGeometry(.5,.34,8,28),p=g.attributes.position;for(let k=0;k<p.count;k++){p.setZ(k,p.getZ(k)*.84);if(p.getY(k)<-.38)p.setY(k,-.38)}g.computeVertexNormals();return g})()
  add(this.mesh(skull,c),0,0,0,head);const front=i===3?.5:i===2?.33:i===4?.34:.35
  const screen=this.mesh(new RoundedBoxGeometry(.76,.46,.16,5,.075),0x25344f,{ink:.014});add(screen,0,.02,front,head)
  const shine=this.mesh(new RoundedBoxGeometry(.7,.4,.02,3,.01),0x33496b,{ink:false,shadow:false});add(shine,0,.02,front+.076,head)
  for(const e of [-1,1]){add(this.mesh(new THREE.CylinderGeometry(.13,.13,.12,16).rotateZ(Math.PI/2),d),e*(i===3?.55:.55),0,0,head)}
  const smile=this.mesh(new THREE.TorusGeometry(.075,.016,6,14,Math.PI),0x4a2f27,{ink:false,shadow:false});smile.rotation.z=Math.PI;add(smile,0,-.27,i===3?.465:i===2?.415:.405,head)
  const bulb=bend(new THREE.MeshToonMaterial({color:0xffcb57,emissive:0xffb52e,emissiveIntensity:.15,gradientMap:TOON}));for(const x of i===3?[-.22,.22]:[0]){const rod=this.mesh(new THREE.CylinderGeometry(.022,.022,.26,8),0x5a4038,{ink:false});rod.rotation.z=-x*1.2;add(rod,x,.52,0,head);const b=new THREE.Mesh(new THREE.SphereGeometry(.085,16,12),bulb);b.castShadow=true;add(b,x*1.35,.68,0,head)}
  // Eyes for each mood, lit up on the screen
  const lit=(g:THREE.BufferGeometry,color=0xbff6ff)=>new THREE.Mesh(g,this.glow(color)),z=front+.092,pair=(make:(e:number)=>THREE.Object3D)=>{const g=new THREE.Group();for(const e of [-1,1]){const m=make(e);m.position.set(e*.16,.05,z);g.add(m)}head.add(g);return g}
  const eyes={open:pair(()=>{const m=lit(new THREE.SphereGeometry(.07,16,12));m.scale.set(1,1.2,.3);return m}),happy:pair(()=>lit(new THREE.TorusGeometry(.068,.02,8,14,Math.PI))),sad:pair(()=>{const g=new THREE.Group();for(const t of [-1,1]){const m=lit(new RoundedBoxGeometry(.16,.036,.02,2,.01),0xffb9a6);m.rotation.z=t*Math.PI/4;g.add(m)}return g}),asleep:pair(()=>lit(new RoundedBoxGeometry(.14,.034,.02,2,.01)))}
  const hands=[-1,1].map(e=>{const h=this.mesh(new THREE.SphereGeometry(.13,16,12),d);add(h,e*.42,TOP+.12,.62);return h})
  this.inkW=was;add(head,0,1.96,.02);const at=this.spot(seat,R+.55);o.position.copy(at);o.rotation.y=Math.atan2(-at.x*.75,-at.z+1.6);this.scene.add(o);o.traverse(m=>{if(m!==o)m.castShadow=(m as THREE.Mesh).isMesh?m.castShadow:false})
  return {o,head,eyes,bulb,hands,p:i*1.7,at,since:0,mood:'idle'}
 }
 private glow(color:number){const k='lit'+color;let m=this.mats.get(k);if(!m){m=bend(new THREE.MeshBasicMaterial({color,toneMapped:false}));this.mats.set(k,m)}return m}
 /** Where a card lies (or is held), which way it faces, and how big it is. */
 private place(c:Placed){const to=this.lay(c);if(c.over)to.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI));return to}
 private lay(c:Placed):{p:THREE.Vector3;q:THREE.Quaternion;s:number;high:number}{
  const lie=TOP+(this.game==='tiles'?TD/2:THICK)
  if(this.game==='tiles'){
   // The tile just let go is held up for everyone to see, then joins the others. All of them face you, so they can be read.
   if(c.at==='show')return {p:new THREE.Vector3(0,TOP+1.05,.35),q:flat(0,.95),s:3,high:.2}
   const cols=c.seat%2?4:7,col=c.i%cols,row=Math.floor(c.i/cols),step=TH+.035,wide=TW+.02
   if(c.at==='pond')return c.seat===0?{p:new THREE.Vector3((col-3)*wide,lie,.5+row*step),q:flat(),s:1,high:.5}:c.seat===2?{p:new THREE.Vector3((col-3)*wide,lie,-1.62+row*step),q:flat(),s:1,high:.5}:{p:new THREE.Vector3(c.seat===1?1.24+col*wide:-1.24-(3-col)*wide,lie,-.45+row*step),q:flat(),s:1,high:.5}
   if(c.seat===0)return {p:new THREE.Vector3((c.i-(c.n-1)/2)*wide*1.05,lie,2.28),q:flat(),s:1.05,high:.5}
   // A robot's own: its tiles standing with their backs to you, then what it has called, lying face up
   const a=this.angles[c.seat],f=c.i-(c.n-1)/2,slot=.205,m=this.spot(c.seat,c.seat===2?2.42:2.38),dir=new THREE.Vector3(Math.cos(a),0,Math.sin(a)),up=c.at==='rack',p=m.addScaledVector(dir,f*slot)
   return {p:p.setY(up?TOP+TH*.38:TOP+TD*.38),q:up?new THREE.Quaternion().setFromEuler(new THREE.Euler(-.08,Math.PI-a,0,'YXZ')):flat(c.seat===2?0:-a),s:.76,high:.4}
  }
  if(c.at==='held'){const m=c.seat?this.spot(c.seat,R*.5):new THREE.Vector3(0,0,1);return {p:m.setY(TOP+.75),q:flat(0,.75),s:c.seat?.8:1.1,high:.3}}
  if(c.at==='grid'){const col=c.i%3-1,row=Math.floor(c.i/3)-.5;if(!c.seat)return {p:new THREE.Vector3(col*.62,lie,1.62+row*.84),q:flat(),s:.86,high:.8};const m=this.spot(c.seat,R*.64);return {p:new THREE.Vector3(m.x+col*.36,lie,m.z-.02+row*.5),q:flat(),s:.5,high:.8}}
  if(c.at==='stack')return {p:new THREE.Vector3(.56+Math.sin(c.id*3.1)*.05,lie+c.i*(THICK+.004),.05+Math.cos(c.id*2.3)*.05),q:flat(((c.id*47)%30-15)*Math.PI/180),s:1.12,high:.95}
  if(c.at==='mine')return {p:new THREE.Vector3((c.id%5-2)*.3,.9,5.6),q:flat(0,.9),s:1,high:.8}
  if(c.at==='hand'){
   const o=this.bots[c.seat-1].o,f=c.i-(c.n-1)/2,g=Math.min(.16,.9/c.n),q=new THREE.Quaternion().setFromEuler(new THREE.Euler(.32,o.rotation.y+Math.PI,0,'YXZ')).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),f*Math.min(.17,.95/c.n)))
   const side=new THREE.Vector3(f*g,TOP+.34-Math.abs(f)*.018,.86+c.i*.012).applyAxisAngle(new THREE.Vector3(0,1,0),o.rotation.y);return {p:side.add(new THREE.Vector3(o.position.x,0,o.position.z)),q,s:.72,high:.5}
  }
  // In front of you: seven places in a row. In front of a robot: two short rows.
  if(c.seat===0){const gap=Math.min(.64,4.3/Math.max(6.5,c.n));return {p:new THREE.Vector3((c.i-(Math.min(7,Math.max(c.n,1))-1)/2)*gap,lie+c.i*.004,1.72),q:flat(c.twin?.5:0),s:.95,high:1.5}}
  const m=this.spot(c.seat,R*.62),col=c.i%4,row=Math.floor(c.i/4),many=Math.min(4,c.n)
  return {p:new THREE.Vector3(m.x+(col-(many-1)/2)*.37,lie+c.i*.005,m.z-.2+row*.47),q:flat(c.twin?.45:0),s:.72,high:1.1}
 }
 private used(){return this.game==='tiles'?new THREE.Vector3(0,TOP+.1,0):this.game==='seven'?new THREE.Vector3(.52,TOP+THICK,.12):new THREE.Vector3(.56,TOP,.05)}
 tell(view:TableView){
  const now=performance.now(),old=this.view;this.view=view
  view.moods.forEach((m,i)=>{const b=this.bots[i];if(b.mood!==m){b.mood=m;b.since=now}})
  const keep=new Set(view.cards.map(c=>c.id));let wait=0
  for(const c of view.cards){
   const to=this.place(c);let m=this.cards.get(c.id)
   if(m&&!m.leaving&&m.at===c.at&&m.over===!!c.over&&m.p1.distanceToSquared(to.p)<1e-4)continue
   const fresh=!m||m.leaving
   if(!m){const o=this.cardFigure(c.art);this.scene.add(o);const from=this.game==='tiles'?new THREE.Vector3(0,TOP+.3,-.1):new THREE.Vector3(this.pileAt.x,TOP+this.stackHeight(),this.pileAt.z);o.position.copy(from);o.quaternion.copy(flat()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI));m={o,at:c.at,p0:from,q0:o.quaternion.clone(),s0:1,p1:to.p,q1:to.q,s1:to.s,born:0,ms:0,high:0,leaving:false,spin:0,over:!!c.over};this.cards.set(c.id,m)}
   const turned=m.over!==!!c.over,moved=m.at!==c.at||fresh||turned;m.over=!!c.over;m.leaving=false;m.done=false;m.at=c.at;m.p0=m.o.position.clone();m.q0=m.o.quaternion.clone();m.s0=m.o.scale.x;m.p1=to.p;m.q1=to.q;m.s1=to.s
   // The first deal goes down at once; after that, cards take their time
   m.ms=this.still||this.first?1:moved?620:260;m.high=moved?to.high:0;m.born=now+(moved&&!this.first?wait:0);m.spin=c.at==='stack'&&this.game!=='tiles'&&moved&&!this.still?((c.id%2)*2-1)*Math.PI*2:0;if(moved)wait+=110;m.o.visible=true
  }
  for(const [id,m] of this.cards)if(!keep.has(id)&&!m.leaving){m.leaving=true;m.p0=m.o.position.clone();m.q0=m.o.quaternion.clone();m.s0=m.o.scale.x;m.p1=this.used();m.q1=flat((id%7-3)*.1);m.s1=1;m.ms=this.still?1:520;m.high=.5;m.born=now+(id%9)*28}
  if(old.dir!==view.dir)this.turned=now
  this.pile.forEach((c,i)=>{c.visible=i<Math.ceil(view.pile/9)});this.first=false
 }
 private stackHeight(){return .02+Math.ceil(this.view.pile/9)*(THICK+.004)}
 /** Where a robot's name goes on the picture: over its head. */
 label(i:number):Pin{const b=this.bots[i-1];return this.pin(b.at.x,2.98,b.at.z)}
 protected fit(a:number){this.camera.fov=a<.95?47:a<1.35?41:36;this.lift=a<.95?.02:.03}
 protected move(now:number,dt:number){
  const still=this.still,t=now/1000,cam=this.camera,slim=cam.aspect<1.35;bendUniform.value.set(0,0,CURVE);this.focus.set(0,0,0)
  const drift=still?0:Math.sin(t*.22)*.22;cam.position.set(drift,slim?6.5:6,slim?7.7:7.4);cam.lookAt(0,1.02,slim?-.55:-.62);cam.setViewOffset(this.w,this.h,0,-Math.round(this.h*this.lift),this.w,this.h);cam.updateMatrixWorld()
  const v=this.view
  // After dark in Flip Side: the sun goes down on the table
  this.dusk+=((v.dark?1:0)-this.dusk)*(still?1:Math.min(1,dt*3));this.sun.intensity=this.sunny*(1-.62*this.dusk);this.cloth.color.setRGB(1-.45*this.dusk,1-.55*this.dusk,1-.2*this.dusk)
  // The ring glides to whoever is up
  const goal=v.active<0?this.ringAt:v.active===0?Math.PI*1.5:Math.PI/2-this.angles[v.active];let d=goal-this.ringAt;d=Math.atan2(Math.sin(d),Math.cos(d));this.ringAt+=still?d:d*Math.min(1,dt*7);this.ring.rotation.y=this.ringAt;this.ring.visible=v.active>=0;const k=still?1:1+Math.sin(t*5)*.012;this.ring.scale.set(k,1,k)
  if(!still)this.spots.rotation.y-=dt*.22*v.dir*(now-this.turned<900?6:1);this.spots.scale.set(1,1,1);for(const m of this.spots.children)m.scale.x=v.dir
  for(const b of this.bots){
   const i=this.bots.indexOf(b)+1,on=v.active===i,mood=b.mood,e=(now-b.since)/1000,blink=!still&&(t+b.p)%4.3<.13
   b.eyes.open.visible=(mood==='idle'||mood==='think')&&!blink;b.eyes.happy.visible=mood==='happy';b.eyes.sad.visible=mood==='sad';b.eyes.asleep.visible=mood==='asleep'||blink&&(mood==='idle'||mood==='think')
   b.eyes.open.position.x=still?0:mood==='think'?Math.sin(t*2.6)*.045:Math.sin(t*.6+b.p)*.03
   b.bulb.emissiveIntensity=on?.9+(still?0:Math.sin(t*9)*.35):.15
   const hop=still?0:mood==='happy'?Math.abs(Math.sin(t*5.4+b.p))*.2:0,sag=mood==='sad'?Math.min(1,e*3):mood==='asleep'?.5:0
   b.o.position.y=hop;b.head.rotation.set(sag*.3+(still?0:Math.sin(t*1.3+b.p)*.02),still?0:on?Math.sin(t*1.8)*.1:0,still?0:mood==='think'?Math.sin(t*3)*.07:mood==='sad'?.1:Math.sin(t*.9+b.p)*.025);b.head.position.y=1.96-sag*.07+(still?0:Math.sin(t*1.6+b.p)*.014)
   b.hands.forEach((h,j)=>{h.position.y=TOP+.12+(still?0:mood==='happy'?Math.abs(Math.sin(t*7+j))*.5:on?Math.max(0,Math.sin(t*6+j*2.2))*.08:0)})
  }
  for(const [id,m] of this.cards){
   if(m.done&&!m.leaving)continue
   this.stirred=true;const u=Math.min(1,Math.max(0,(now-m.born)/m.ms)),q=ease(u);if(now<m.born&&m.ms>1)continue
   m.o.position.lerpVectors(m.p0,m.p1,q);m.o.position.y+=Math.sin(Math.PI*u)*m.high;m.o.quaternion.slerpQuaternions(m.q0,m.q1,ease(Math.min(1,Math.max(0,u*1.15-.05))));if(m.spin&&u<1)m.o.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),m.spin*(1-q)))
   m.o.scale.setScalar(m.s0+(m.s1-m.s0)*q)
   if(u<1)continue
   m.done=true
   if(m.leaving){this.scene.remove(m.o);this.cards.delete(id)}else if(m.at==='mine')m.o.visible=false
  }
  if(this.bodies.length&&this.stirred){let n=0;for(const m of this.cards.values()){if(!m.o.visible)continue;m.o.updateMatrix();for(const b of this.bodies)b.setMatrixAt(n,m.o.matrix);n++}for(const b of this.bodies){b.count=n;b.instanceMatrix.needsUpdate=true}this.stirred=false}
  if(!still)this.sway.forEach((o,i)=>{o.rotation.z=Math.sin(t*.8+i*1.7)*.02})
 }
 dispose(){for(const m of this.faces.values()){(m as THREE.MeshToonMaterial).map?.dispose();m.dispose()}for(const m of [this.back,this.edge]){(m as THREE.MeshToonMaterial).map?.dispose();m.dispose()}super.dispose()}
}
