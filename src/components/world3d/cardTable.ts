import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {Light} from '../../store/konoWorld'
import {ROBOTS,type RobotMood} from '../../store/cardRobots'
import type {Pow} from '../../store/tableCues'
import {batch} from './batch'
import {artKey,LAMP_TINT,nightKey,paintBack,paintCloth,paintFace,paintNight,type Art,type TableGame} from './cardFaces'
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
export type TableView={active:number;moods:RobotMood[];dir:1|-1;pile:number;cards:Placed[];/** Flip Side after dark */dark?:boolean;/** What you can tap on the table now: it glows */invite?:'pile'|'stack'|'both';/** Closed surprise boxes in front of each robot, by seat */boxes?:number[];/** Lantern Grab: whose each lantern is (-1: nobody's) */lamps?:number[]}
type Move={o:THREE.Group;at:Placed['at'];p0:THREE.Vector3;q0:THREE.Quaternion;s0:number;p1:THREE.Vector3;q1:THREE.Quaternion;s1:number;born:number;ms:number;high:number;leaving:boolean;spin:number;over:boolean;/** Lying still */done?:boolean}
type Bot={o:THREE.Group;head:THREE.Group;eyes:Record<'open'|'happy'|'sad'|'asleep',THREE.Object3D>;bulb:THREE.MeshToonMaterial;hands:THREE.Object3D[];p:number;at:THREE.Vector3;since:number;mood:RobotMood;turn:number;act:{k:'throw'|'giggle'|'wave'|'twirl'|'shock';born:number}|null}
type Bit={p:THREE.Vector3;v:THREE.Vector3;life:number;fade:number;spin:number;size:number;fall:number}
/** What stands on the table in some modes */
export type Prop='cannon'|'bubbles'|'lanterns'
const BITS=90
/** A mahjong tile */
const TW=.27,TH=.36,TD=.19
const TOP=1.06,R=2.95,CW=.66,CH=.95,THICK=.022
/** How long each of a robot's little acts takes (ms) */
const ACT={throw:460,giggle:950,wave:1300,twirl:900,shock:780}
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
 // ── What happens on the table: effects waiting for their moment, flying bits, rings on the cloth, lightning, bubbles
 private waiting:(Pow&{born:number})[]=[]
 private bits:Bit[]=[]
 private bitMesh!:THREE.InstancedMesh
 private rings:{o:THREE.Mesh;life:number;size:number}[]=[]
 private bolt!:THREE.Mesh
 private boltLife=1
 private bubbles:{o:THREE.Mesh;life:number;p:number;x:number}[]=[]
 private halos:THREE.Mesh[]=[]
 private jolt=0
 private flash=0
 private prop:Prop|null
 private cannon:{o:THREE.Group;barrel:THREE.Object3D;kick:number;aim:number}|null=null
 private bowl:THREE.Object3D[]=[]
 private lamps:{o:THREE.Group;from:THREE.Vector3;to:THREE.Vector3;born:number;who:number}[]=[]
 private gifts:THREE.Group[][]=[]
 private popping:{o:THREE.Group;lid:THREE.Object3D;life:number}|null=null
 /** When the first deal was asked for, until the first picture starts it */
 private opening:number|null=null
 constructor(canvas:HTMLCanvasElement,game:TableGame,light:Light,still:boolean,who:number[]=[1,2,3,4],prop:Prop|null=null){
  // By lantern light at night, so the cards stay easy to read
  super(canvas,light==='night'?'dusk':light,still);this.game=game;this.prop=prop;this.angles=[0,...(game==='tiles'?[66,0,-66]:who.length===3?[-62,0,62]:[-66,-23,23,66]).map(a=>a*Math.PI/180)];this.usual=45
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
  this.effects();const moving=[...this.stand(),...(game==='last'?this.wrap():[])]
  batch(s,new Set<THREE.Object3D>([...moving,this.bitMesh,this.bolt,...this.rings.map(r=>r.o),...this.bubbles.map(b=>b.o),...this.halos,...this.bots.map(b=>b.o),...this.pile,...this.sway,this.spots,this.ring,cloth,...this.bodies]),this.pool,12)
 }
 /** Everything effects are drawn with, made once and hidden until it's needed. */
 private effects(){
  const s=this.scene,hide=<T extends THREE.Object3D>(o:T)=>{o.visible=false;s.add(o);return o}
  this.bitMesh=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.075,0).scale(1,1,.45),bend(new THREE.MeshBasicMaterial({color:0xffffff})),BITS);this.bitMesh.frustumCulled=false;this.bitMesh.count=0;this.bitMesh.setColorAt(0,new THREE.Color(0xffffff));s.add(this.bitMesh)
  for(let i=0;i<5;i++)this.rings.push({o:hide(new THREE.Mesh(new THREE.RingGeometry(.82,1,48).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({transparent:true,depthWrite:false})))),life:1,size:1})
  // A toy's lightning: a thick zigzag with a dark outline
  const zig=(w:number)=>{const q=[[-.05,1.5],[.5,1.5],[.2,.45],[.52,.45],[-.3,-1.3],[-.02,0],[-.38,0]],c=[.04,.2],sh=new THREE.Shape();q.forEach(([x,y],i)=>{const X=c[0]+(x-c[0])*w,Y=c[1]+(y-c[1])*(1+(w-1)*.45);if(i)sh.lineTo(X,Y);else sh.moveTo(X,Y)});return new THREE.ShapeGeometry(sh)}
  this.bolt=new THREE.Mesh(zig(1.28),new THREE.MeshBasicMaterial({color:0x4a2f27}));const inner=new THREE.Mesh(zig(1),new THREE.MeshBasicMaterial({color:0xffe14d,toneMapped:false}));inner.position.z=.02;this.bolt.add(inner);hide(this.bolt)
  for(let i=0;i<9;i++)this.bubbles.push({o:hide(new THREE.Mesh(new THREE.SphereGeometry(.16,18,12),this.glass(i))),life:1,p:i,x:0})
  // What you can tap glows
  if(this.game!=='tiles')for(const at of [this.pileAt,this.used()]){const o=new THREE.Mesh(new THREE.PlaneGeometry(CW*1.36,CH*1.28).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({color:0xffe07a,transparent:true,depthWrite:false})));o.position.set(at.x,TOP+.01,at.z);this.halos.push(hide(o))}
 }
 private glass(i:number){return bend(new THREE.MeshToonMaterial({color:[0xff9ec4,0x8fdcff,0xffe07a,0xb9a2ff][i%4],transparent:true,opacity:.62,emissive:0xffffff,emissiveIntensity:.18,gradientMap:TOON}))}
 /** Card Cannon's cannon, or Bubble Pop's bowl. Gives back what moves by itself. */
 private stand():THREE.Object3D[]{
  const s=this.scene,v=(l:number[][])=>l.map(p=>new THREE.Vector2(p[0],p[1]))
  if(this.prop==='cannon'){
   const o=new THREE.Group(),barrel=new THREE.Group(),gun=this.mesh(new THREE.LatheGeometry(v([[0,-.36],[.1,-.35],[.2,-.26],[.235,-.1],[.2,.1],[.185,.34],[.24,.37],[.25,.45],[.16,.46],[.14,.2]]),26).rotateX(Math.PI/2),0x8a62d0,{ink:.018})
   barrel.add(gun);for(const [z,w] of [[-.12,.235],[.18,.2]]){const b=this.mesh(new THREE.TorusGeometry(w,.03,8,24),0xffcb57,{ink:.01});b.position.z=z;barrel.add(b)}
   const star=this.mesh(new THREE.SphereGeometry(.075,12,9),0xff7d8c,{ink:.012});star.position.set(0,.02,-.42);barrel.add(star);barrel.position.y=.36;barrel.rotation.x=-.34;o.add(barrel)
   for(const e of [-1,1]){const w=this.mesh(new THREE.TorusGeometry(.17,.045,9,22).rotateY(Math.PI/2),0xc98a4e,{ink:.014});w.position.set(e*.26,.21,-.02);o.add(w);const hub=this.mesh(new THREE.CylinderGeometry(.06,.06,.09,12).rotateZ(Math.PI/2),0xffcb57,{ink:.01});hub.position.copy(w.position);o.add(hub);const spoke=this.mesh(new THREE.BoxGeometry(.04,.3,.04),0xa9703f,{ink:false});spoke.position.copy(w.position);o.add(spoke);const two=spoke.clone();two.rotation.x=Math.PI/2;o.add(two)}
   o.position.set(0,TOP,-1.02);o.rotation.y=.9;o.scale.setScalar(1.15);s.add(o);this.cannon={o,barrel,kick:0,aim:0};return [o]
  }
  if(this.prop==='bubbles'){
   const o=new THREE.Group(),bowl=this.mesh(new THREE.LatheGeometry(v([[0,0],[.24,0],[.26,.05],[.14,.09],[.36,.18],[.46,.36],[.42,.38],[.3,.2],[0,.14]]),30),0x7fc8ec,{ink:.018});o.add(bowl)
   for(let i=0;i<8;i++){const b=new THREE.Mesh(new THREE.SphereGeometry(.13-.02*(i%3),16,12),this.glass(i)),a=i*2.4;b.position.set(Math.cos(a)*.22*(i?1:0),.34+(i%3)*.1,Math.sin(a)*.22*(i?1:0));o.add(b);this.bowl.push(b)}
   o.position.set(0,TOP,-1.02);s.add(o);return [o]
  }
  if(this.prop==='lanterns'){
   LAMP_TINT.forEach((tint,i)=>{const o=new THREE.Group(),c=new THREE.Color(tint).getHex(),add=(g:THREE.BufferGeometry,color:number,y:number,ink:number|false=.012)=>{const m=this.mesh(g,color,{ink});m.position.y=y;o.add(m);return m}
    add(new THREE.CylinderGeometry(.17,.2,.07,8),0x8a5a34,.035);add(new THREE.CylinderGeometry(.19,.13,.07,8),0x8a5a34,.5);add(new THREE.TorusGeometry(.085,.02,8,18),0x8a5a34,.6)
    const glass=new THREE.Mesh(new THREE.LatheGeometry(v([[.12,0],[.2,.1],[.22,.2],[.18,.32],[.12,.38]]),8),bend(new THREE.MeshToonMaterial({color:c,emissive:c,emissiveIntensity:.32,gradientMap:TOON})));glass.position.y=.08;o.add(glass)
    for(let k=0;k<4;k++){const a=k/4*Math.PI*2+Math.PI/8,b=add(new THREE.CylinderGeometry(.014,.014,.4,6),0x8a5a34,.27,false);b.position.x=Math.cos(a)*.21;b.position.z=Math.sin(a)*.21}
    const at=this.lampAt(i,-1);o.position.copy(at);s.add(o);this.lamps.push({o,from:at,to:at,born:0,who:-1})})
   return this.lamps.map(l=>l.o)
  }
  return []
 }
 /** Where a lantern stands: in the middle until someone grabs it, and then beside them. */
 private lampAt(k:number,who:number){
  if(who<0)return new THREE.Vector3((k-1.5)*.5,TOP,-1.05)
  if(!who)return new THREE.Vector3(-1.75+k*.06+(k%2)*.34,TOP,1.1+(k>>1)*.42)
  const b=this.bots[who-1],p=new THREE.Vector3(.72+(k%2)*.36,TOP,.66+(k>>1)*.38).applyAxisAngle(new THREE.Vector3(0,1,0),b.turn);return new THREE.Vector3(b.at.x+p.x,TOP,b.at.z+p.z)
 }
 /** A surprise box with a ribbon; `lid` comes off. */
 private gift(){
  const o=new THREE.Group(),lid=new THREE.Group(),add=(to:THREE.Object3D,g:THREE.BufferGeometry,c:number,y:number,ink:number|false=.012)=>{const m=this.mesh(g,c,{ink});m.position.y=y;to.add(m);return m}
  add(o,new RoundedBoxGeometry(.32,.25,.32,3,.035),0x9a78e6,.125);add(o,new THREE.BoxGeometry(.085,.245,.33),0xffcb57,.125,false)
  add(lid,new RoundedBoxGeometry(.38,.1,.38,3,.03),0xb39af2,0);add(lid,new THREE.BoxGeometry(.09,.108,.386),0xffdc8c,0,false);for(const e of [-1,1]){const b=add(lid,new THREE.TorusGeometry(.065,.026,8,16),0xff8fa0,.1);b.position.x=e*.065;b.rotation.z=e*.5}
  lid.position.y=.285;o.add(lid);return {o,lid}
 }
 /** Surprise boxes stand beside each robot; one more is kept for opening. */
 private wrap():THREE.Object3D[]{
  const all:THREE.Object3D[]=[];for(const b of this.bots){const list:THREE.Group[]=[];for(let k=0;k<3;k++){const {o}=this.gift(),a=b.turn,x=.8+(k===2?.02:k*.05),p=new THREE.Vector3(-x,k===2?TOP+.33:TOP,.62+(k===1?.36:k===2?.16:0)).applyAxisAngle(new THREE.Vector3(0,1,0),a);o.position.set(b.at.x+p.x,p.y,b.at.z+p.z);o.rotation.y=a+k*.35-.2;o.scale.setScalar(.85);o.visible=false;this.scene.add(o);list.push(o);all.push(o)}this.gifts.push(list)}
  const {o,lid}=this.gift();o.visible=false;this.scene.add(o);this.popping={o,lid,life:1};all.push(o);return all
 }
 /** Something to see, now or in a moment. */
 pow(list:Pow[]){if(this.still)return;const now=performance.now();for(const p of list)this.waiting.push({...p,born:now+(p.at??0)})}
 /** A robot you tapped: it giggles, waves or twirls. */
 tickle(i:number){const b=this.bots[i-1];if(!this.still&&b)b.act={k:(['giggle','wave','twirl'] as const)[this.pokes++%3],born:performance.now()}}
 private pokes=0
 /** What's under a place on the picture. */
 hit(x:number,y:number):{robot:number}|{lamp:number}|'pile'|'stack'|null{
  const near=(at:THREE.Vector3,y0:number,wide:number,tall:number)=>{const p=this.pin(at.x,y0,at.z),q=this.pin(at.x+wide,y0,at.z),k=Math.abs(q.x-p.x);return Math.abs(x-p.x)<k&&Math.abs(y-p.y)<k*tall}
  for(let k=0;k<this.lamps.length;k++)if(near(this.lamps[k].o.position,TOP+.35,.3,1.3))return {lamp:k}
  for(let i=0;i<this.bots.length;i++)if(near(this.bots[i].at,1.75,.62,1.5))return {robot:i+1}
  if(this.game==='tiles')return null
  return near(this.pileAt,TOP+.1,.52,1.15)?'pile':near(this.used(),TOP+.1,.55,1.15)?'stack':null
 }
 /** Where something happens to someone: their place at the table (the middle for -1). */
 private around(seat:number,r=R*.62){return seat<0?new THREE.Vector3(this.used().x,TOP,this.used().z):seat===0?new THREE.Vector3(0,TOP,1.75):this.spot(seat,r).setY(TOP)}
 private burst(at:THREE.Vector3,colors:number[],n:number,{up=3.4,out=2.1,fall=7,fade=.9,size=1}={}){
  const c=new THREE.Color();for(let i=0;i<n;i++){const a=i*2.399,k=.45+((i*37)%56)/100,slot=this.bits.length<BITS?this.bits.length:this.bits.reduce((m,b,j,l)=>b.life>l[m].life?j:m,0);this.bits[slot]={p:at.clone(),v:new THREE.Vector3(Math.cos(a)*out*k,up*(.6+((i*53)%50)/100),Math.sin(a)*out*k),life:0,fade,spin:(i%7)-3,size:size*(.7+(i%4)*.18),fall};this.bitMesh.setColorAt(slot,c.set(colors[i%colors.length]))}
  if(this.bitMesh.instanceColor)this.bitMesh.instanceColor.needsUpdate=true
 }
 private ripple(at:THREE.Vector3,color:number,size:number){const r=this.rings.reduce((a,b)=>b.life>a.life?b:a);r.life=0;r.size=size;r.o.position.set(at.x,TOP+.02,at.z);(r.o.material as THREE.MeshBasicMaterial).color.set(color)}
 private act(seat:number,k:NonNullable<Bot['act']>['k'],now:number){const b=this.bots[seat-1];if(b)b.act={k,born:now}}
 private happen(p:Pow,now:number){
  const at=this.around(p.seat),color=p.color??0xffe07a
  if(p.k==='throw')this.act(p.seat,'throw',now)
  else if(p.k==='slap'){for(let i=0;i<7;i++){const a=i/7*Math.PI*2;this.puff(new THREE.Vector3(at.x+Math.cos(a)*.42,TOP+.1,at.z+Math.sin(a)*.5),0xfff3dc,Math.cos(a)*1.9,Math.sin(a)*1.9)}this.ripple(at,color,1.15+(p.big??0)*.5);this.jolt=Math.max(this.jolt,.018+(p.big??0)*.05)}
  else if(p.k==='bolt'){this.boltLife=0;this.bolt.position.set(at.x*(p.seat>0?1.45:1),p.seat>0?3.1:2.2,at.z*(p.seat>0?1.45:1)+(p.seat>0?.5:0));this.flash=1;this.jolt=Math.max(this.jolt,.16);this.burst(new THREE.Vector3(at.x,TOP+.3,at.z),[0xffe14d,0xfff6c9,0xff9f43],20);this.act(p.seat,'shock',now)}
  else if(p.k==='boom'){
   const c=this.cannon;if(c){const to=this.around(p.seat);c.aim=Math.atan2(to.x-c.o.position.x,to.z-c.o.position.z);c.o.rotation.y=c.aim;c.kick=p.big?1:.25
    if(p.big){const m=new THREE.Vector3(Math.sin(c.aim)*.62,TOP+.75,Math.cos(c.aim)*.62).add(new THREE.Vector3(c.o.position.x,0,c.o.position.z));for(let i=0;i<8;i++)this.puff(m.clone().add(new THREE.Vector3(Math.cos(i)*.14,Math.sin(i*2)*.12,Math.sin(i)*.14)),0xffffff,Math.sin(c.aim)*(1+i*.3)+Math.cos(i*2.4),Math.cos(c.aim)*(1+i*.3)+Math.sin(i*2.4));this.burst(m,[0xffcb57,0xff7d4d,0xfff3dc],26,{up:2.6,out:2.6});this.flash=.5;this.jolt=.2}}
   if(p.big)this.act(p.seat,'shock',now)
  }
  else if(p.k==='bubble'){let n=0;for(const b of this.bubbles)if(b.life>=1&&n<(p.big??2)){b.life=-n*.12;b.x=0;b.o.position.set((n-.5)*.24,TOP+.4,-1.02);n++}}
  else if(p.k==='burst'){for(const b of this.bubbles)b.life=Math.max(b.life,1);this.burst(new THREE.Vector3(0,TOP+1.3,-1),[0xff9ec4,0x8fdcff,0xffe07a,0xffffff],34,{up:2.8,out:3,fall:5});this.ripple(new THREE.Vector3(0,0,-1),0x8fdcff,1.5);this.act(p.seat,'shock',now);this.jolt=.1}
  else if(p.k==='ripple')this.ripple(at,color,p.big??1.3)
  else if(p.k==='splash'){this.burst(new THREE.Vector3(at.x,TOP+.1,at.z),[0x8fdcff,0xffffff,0x4ab8e8],p.big?34:20,{up:3.1,out:1.7});this.ripple(at,0xbdefff,1.4);this.act(p.seat,'shock',now);this.jolt=Math.max(this.jolt,.06)}
  else if(p.k==='stars'){const y=p.seat>0?2.4:TOP+.3,w=p.seat>0?this.bots[p.seat-1].at:at;this.burst(new THREE.Vector3(w.x,y,w.z),[0xffcb57,0xff8fa0,0x8fdcff,0xa6e07a,0xb9a2ff],p.big?70:22,p.big?{up:5,out:3.6,fall:5.5,fade:.5}:{up:3,out:1.8});this.ripple(at,0xffe07a,p.big?2.4:1.3);if(p.seat>0)this.act(p.seat,'twirl',now)}
  else if(p.k==='sleep'){const b=this.bots[p.seat-1],w=b?b.at:new THREE.Vector3(0,0,1.9);for(let i=0;i<3;i++)this.zed(w.x+.3+i*.12,(b?2.3:TOP+.5)+i*.22,w.z+.2)}
  else if(p.k==='open'){const g=this.popping,b=this.bots[p.seat-1];if(g&&b){g.life=0;const at=new THREE.Vector3(0,TOP,1.02).applyAxisAngle(new THREE.Vector3(0,1,0),b.turn);g.o.position.set(b.at.x+at.x,TOP,b.at.z+at.z);g.o.rotation.y=b.turn;this.act(p.seat,'giggle',now)}}
  else if(p.k==='snow'){const w=p.seat>0?this.bots[p.seat-1].at.clone().setY(2.3):new THREE.Vector3(0,TOP+.4,1.9);this.burst(w,[0xffffff,0xdff4ff,0xa9dcf8],38,{up:2.2,out:2.3,fall:4.5,fade:.65,size:1.2});for(let i=0;i<8;i++)this.puff(w.clone().add(new THREE.Vector3(Math.cos(i)*.3,0,Math.sin(i)*.2)),0xffffff,Math.cos(i*.8)*1.5,Math.sin(i*.8)*1.5);this.act(p.seat,'shock',now);this.jolt=Math.max(this.jolt,.08)}
  else if(p.k==='shock')this.act(p.seat,'shock',now)
 }
 private tickEffects(now:number,dt:number){
  if(this.waiting.length){const due=this.waiting.filter(p=>p.born<=now);if(due.length){this.waiting=this.waiting.filter(p=>p.born>now);for(const p of due)this.happen(p,now)}}
  this.jolt=Math.max(0,this.jolt-dt*(.12+this.jolt*3.4));this.flash=Math.max(0,this.flash-dt*3);this.renderer.toneMappingExposure=1+this.flash*.55
  const o=this.hold;let n=0
  for(const b of this.bits){if(b.life<1){b.life+=dt*b.fade;b.v.y-=b.fall*dt;b.p.addScaledVector(b.v,dt);if(b.p.y<TOP+.03&&Math.hypot(b.p.x,b.p.z)<R&&b.v.y<0){b.p.y=TOP+.03;b.v.y*=-.38;b.v.x*=.6;b.v.z*=.6}}o.position.copy(b.p);o.rotation.set(b.life*b.spin*3,b.life*b.spin*4,0);o.scale.setScalar(b.life<1?b.size*Math.min(1,(1-b.life)*3):.0001);o.updateMatrix();this.bitMesh.setMatrixAt(n++,o.matrix)}
  if(this.bits.length&&this.bits.every(b=>b.life>=1)){this.bits=[];n=0}
  this.bitMesh.count=n;if(n)this.bitMesh.instanceMatrix.needsUpdate=true
  for(const r of this.rings){r.life=Math.min(1,r.life+dt*1.9);r.o.visible=r.life<1;const k=.3+r.size*(1-(1-r.life)**3);r.o.scale.set(k,1,k);(r.o.material as THREE.MeshBasicMaterial).opacity=.8*(1-r.life)}
  this.boltLife=Math.min(1,this.boltLife+dt*2.1);this.bolt.visible=this.boltLife<1&&(this.boltLife<.3||this.boltLife>.38);if(this.bolt.visible){this.bolt.quaternion.copy(this.camera.quaternion);const k=this.boltLife<.12?.6+this.boltLife*4:1.08-this.boltLife*.25;this.bolt.scale.setScalar(k)}
  for(const b of this.bubbles){if(b.life>=1){b.o.visible=false;continue}const was=b.life;b.life=Math.min(1,b.life+dt*.62);b.o.visible=b.life>0;if(b.life<=0)continue;b.o.position.y=TOP+.45+b.life*1.75;b.o.position.x+=Math.sin(b.life*9+b.p)*dt*.5;const k=.7+b.life*.9;b.o.scale.set(k*(1+Math.sin(now/90+b.p)*.05),k*(1-Math.sin(now/90+b.p)*.05),k);if(was<1&&b.life>=1)this.burst(b.o.position,[0xffffff,0x8fdcff],5,{up:.9,out:.9,fall:3,size:.6})}
  this.bowl.forEach((b,i)=>{b.position.y=.34+(i%3)*.1+Math.sin(now/620+i*1.9)*.035})
  const g=this.popping;if(g){g.life=Math.min(1,g.life+dt*.72);g.o.visible=g.life<1;const u=g.life,open=Math.max(0,(u-.36)/.64),was=g.lid.position.y;g.o.scale.setScalar(u<.1?u*16:u>.85?1.6*(1-(u-.85)/.15)+.001:1.6);g.o.rotation.z=u<.36?Math.sin(u*120)*.12:0;g.lid.position.set(open*.7,.285+Math.sin(Math.min(1,open*1.4)*Math.PI)*1.1,0);g.lid.rotation.z=-open*4;if(was<=.2851&&open>0&&u<.5)this.burst(g.o.position.clone().setY(TOP+.5),[0xffcb57,0xff8fa0,0x8fdcff,0xa6e07a,0xffffff],26,{up:4,out:1.5})}
  const c=this.cannon;if(c){c.kick=Math.max(0,c.kick-dt*2.4);const k=Math.sin(Math.min(1,c.kick)*Math.PI*.5);c.barrel.position.z=-k*.2;c.barrel.scale.set(1+k*.14,1+k*.14,1-k*.12);c.barrel.rotation.x=-.34-k*.18}
 }
 private hold=new THREE.Object3D()
 private get pileAt(){return this.game==='seven'?new THREE.Vector3(-.5,0,.12):new THREE.Vector3(-.56,0,.05)}
 private paperOf(map:THREE.Texture){return bend(new THREE.MeshToonMaterial({map,gradientMap:TOON,emissiveMap:map,emissive:0xffffff,emissiveIntensity:this.dark?.55:.14}))}
 private cardFigure(art:Art|null){
  if(this.game==='tiles')return this.tileFigure(art)
  const g=new THREE.Group(),b=new THREE.Mesh(this.body,this.edge);b.castShadow=true;g.add(b)
  if(art){const k=artKey(art);let m=this.faces.get(k);if(!m){m=this.paperOf(paintFace(art));this.faces.set(k,m)}const f=new THREE.Mesh(this.face2,m);f.position.z=THICK/2+.003;f.receiveShadow=true;g.add(f)}
  let behind=this.back;if(art&&'card' in art&&art.night){const k=nightKey(art.night),m=this.faces.get(k)??this.paperOf(paintNight(art.night));this.faces.set(k,m);behind=m}
  const back=new THREE.Mesh(this.face2,behind);back.rotation.y=Math.PI;back.position.z=-THICK/2-.003;back.receiveShadow=true;g.add(back)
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
  return {o,head,eyes,bulb,hands,p:i*1.7,at,since:0,mood:'idle',turn:o.rotation.y,act:null}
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
  if(c.at==='mine')return {p:new THREE.Vector3((c.i-(c.n-1)/2)*Math.min(.5,3.4/Math.max(1,c.n)),.9,5.6),q:flat(0,.9),s:1,high:.8}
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
  const keep=new Set(view.cards.map(c=>c.id)),opening=this.first&&!this.still;let wait=0
  if(opening)this.opening=now
  // A whole new deal goes round the table quickly; a few cards go one by one
  const busy=opening?view.cards.length:view.cards.reduce((n,c)=>{const m=this.cards.get(c.id);return n+(!m||m.at!==c.at?1:0)},0),gap=busy>12?Math.min(110,1500/busy):110,seats=this.bots.length+1
  for(const c of view.cards){
   const to=this.place(c);let m=this.cards.get(c.id)
   if(m&&!m.leaving&&m.at===c.at&&m.over===!!c.over&&m.p1.distanceToSquared(to.p)<1e-4)continue
   const fresh=!m||m.leaving
   if(!m){const o=this.cardFigure(c.art);this.scene.add(o);const from=this.game==='tiles'?new THREE.Vector3(0,TOP+.3,-.1):this.cannon&&!this.first&&(c.at==='hand'||c.at==='mine')?new THREE.Vector3(0,TOP+.7,-.7):new THREE.Vector3(this.pileAt.x,TOP+this.stackHeight(),this.pileAt.z);o.position.copy(from);o.quaternion.copy(flat()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI));m={o,at:c.at,p0:from,q0:o.quaternion.clone(),s0:1,p1:to.p,q1:to.q,s1:to.s,born:0,ms:0,high:0,leaving:false,spin:0,over:!!c.over};this.cards.set(c.id,m)}
   const turned=m.over!==!!c.over,moved=m.at!==c.at||fresh||turned;m.over=!!c.over;m.leaving=false;m.done=false;m.at=c.at;m.p0=m.o.position.clone();m.q0=m.o.quaternion.clone();m.s0=m.o.scale.x;m.p1=to.p;m.q1=to.q;m.s1=to.s
    m.ms=this.still?1:moved?busy>12?460:620:260;m.high=moved?to.high:0;m.born=now+(!moved||this.still?0:busy>12?(c.at==='stack'?busy:Math.min(busy,c.i*seats+c.seat))*gap:wait);if(this.game==='tiles'&&busy>12)m.o.visible=false;else m.o.visible=true;m.spin=c.at==='stack'&&this.game!=='tiles'&&moved&&!this.still?((c.id%2)*2-1)*Math.PI*2:0;if(moved)wait=busy<=12&&c.at==='stack'&&this.game!=='tiles'?Math.max(wait+gap,430):wait+gap
  }
  for(const [id,m] of this.cards)if(!keep.has(id)&&!m.leaving){m.leaving=true;m.p0=m.o.position.clone();m.q0=m.o.quaternion.clone();m.s0=m.o.scale.x;m.p1=this.used();m.q1=flat((id%7-3)*.1);m.s1=1;m.ms=this.still?1:520;m.high=.5;m.born=now+(id%9)*28}
  this.lamps.forEach((l,k)=>{const who=view.lamps?.[k]??-1;if(who!==l.who){l.who=who;l.from=l.o.position.clone();l.to=this.lampAt(k,who);l.born=now+(this.still?-2000:500+k*90)}})
  if(old.dir!==view.dir)this.turned=now
  this.pile.forEach((c,i)=>{c.visible=i<Math.ceil(view.pile/9)});this.first=false
 }
 private stackHeight(){return .02+Math.ceil(this.view.pile/9)*(THICK+.004)}
 /** Where a robot's name goes on the picture: over its head. */
 label(i:number):Pin{const b=this.bots[i-1];return this.pin(b.at.x,2.98,b.at.z)}
 protected fit(a:number){this.camera.fov=a<.95?47:a<1.35?41:36;/* Nothing comes closer than this, and far-off cards keep their faces in front of their edges */this.camera.near=1.2;this.lift=a<.95?.02:.03}
 protected move(now:number,dt:number){
  const still=this.still,t=now/1000,cam=this.camera,slim=cam.aspect<1.35;bendUniform.value.set(0,0,CURVE);this.focus.set(0,0,0)
  const drift=still?0:Math.sin(t*.22)*.22;cam.position.set(drift,slim?6.5:6,slim?7.7:7.4);cam.lookAt(0,1.02,slim?-.55:-.62);cam.setViewOffset(this.w,this.h,0,-Math.round(this.h*this.lift),this.w,this.h);cam.updateMatrixWorld()
  if(this.opening!==null){const late=now-this.opening;this.opening=null;for(const m of this.cards.values())m.born+=late}
  if(!still&&this.jolt>.001){cam.position.x+=Math.sin(now*.071)*this.jolt;cam.position.y+=Math.sin(now*.093)*this.jolt;cam.updateMatrixWorld()}
  this.lamps.forEach((l,k)=>{const u=Math.min(1,Math.max(0,(now-l.born)/720)),q=ease(u);l.o.position.lerpVectors(l.from,l.to,q);l.o.position.y=TOP+Math.sin(Math.PI*u)*1.25;l.o.rotation.y=q*Math.PI*2;l.o.rotation.z=still?0:Math.sin(t*1.7+k*2)*.05;l.o.scale.setScalar(1.25+Math.sin(Math.PI*u)*.5)})
  const v=this.view
  this.gifts.forEach((l,i)=>l.forEach((o,k)=>{o.visible=k<(v.boxes?.[i+1]??0)}))
  this.halos.forEach((o,i)=>{o.visible=!!v.invite&&(v.invite==='both'||v.invite===(i?'stack':'pile'));if(o.visible){const k=still?1:1+Math.sin(t*4.4)*.035;o.scale.set(k,1,k);(o.material as THREE.MeshBasicMaterial).opacity=still?.8:.66+Math.sin(t*4.4)*.24}})
  // After dark in Flip Side: the sun goes down on the table
  this.dusk+=((v.dark?1:0)-this.dusk)*(still?1:Math.min(1,dt*3));this.sun.intensity=this.sunny*(1-.62*this.dusk);this.cloth.color.setRGB(1-.45*this.dusk,1-.55*this.dusk,1-.2*this.dusk)
  // The ring glides to whoever is up
  const goal=v.active<0?this.ringAt:v.active===0?Math.PI*1.5:Math.PI/2-this.angles[v.active];let d=goal-this.ringAt;d=Math.atan2(Math.sin(d),Math.cos(d));this.ringAt+=still?d:d*Math.min(1,dt*7);this.ring.rotation.y=this.ringAt;this.ring.visible=v.active>=0;const k=still?1:1+Math.sin(t*5)*.012;this.ring.scale.set(k,1,k)
  if(!still)this.spots.rotation.y-=dt*.22*v.dir*(now-this.turned<900?6:1);this.spots.scale.set(1,1,1);for(const m of this.spots.children)m.scale.x=v.dir
  for(const b of this.bots){
   if(b.act&&now-b.act.born>ACT[b.act.k])b.act=null
   const a=b.act,u=a?Math.max(0,(now-a.born)/ACT[a.k]):0,arc=a?Math.sin(Math.PI*u):0
   const i=this.bots.indexOf(b)+1,on=v.active===i,mood:RobotMood=a&&a.k!=='throw'?a.k==='shock'?'sad':'happy':b.mood,e=(now-b.since)/1000,blink=!still&&(t+b.p)%4.3<.13
   b.eyes.open.visible=(mood==='idle'||mood==='think')&&!blink;b.eyes.happy.visible=mood==='happy';b.eyes.sad.visible=mood==='sad';b.eyes.asleep.visible=mood==='asleep'||blink&&(mood==='idle'||mood==='think')
   b.eyes.open.position.x=still?0:mood==='think'?Math.sin(t*2.6)*.045:Math.sin(t*.6+b.p)*.03
   b.bulb.emissiveIntensity=on?.9+(still?0:Math.sin(t*9)*.35):.15
   const hop=still?0:a?.k==='shock'?arc*.34:mood==='happy'?Math.abs(Math.sin(t*5.4+b.p))*.2:0,sag=mood==='sad'?Math.min(1,e*3):mood==='asleep'?.5:0
   b.o.position.y=hop;b.head.rotation.set(sag*.3+(still?0:Math.sin(t*1.3+b.p)*.02),still?0:on?Math.sin(t*1.8)*.1:0,still?0:mood==='think'?Math.sin(t*3)*.07:mood==='sad'?.1:Math.sin(t*.9+b.p)*.025);b.head.position.y=1.96-sag*.07+(still?0:Math.sin(t*1.6+b.p)*.014)
   b.o.rotation.y=b.turn+(a?.k==='twirl'?ease(u)*Math.PI*2:0);if(a?.k==='giggle')b.head.rotation.z+=Math.sin(u*34)*.13*(1-u);else if(a?.k==='throw')b.head.rotation.x+=arc*.22
   b.hands.forEach((h,j)=>{const reach=a?.k==='throw'&&j?arc:0,hi=a?.k==='wave'&&j?Math.min(1,arc*2.4):0;h.position.z=.62+reach*.62;h.position.x=(j?.42:-.42)*(1-reach*.5)+hi*(.22+Math.sin(u*26)*.16);h.position.y=TOP+.12+reach*.3+hi*.95+(still||a&&a.k!=='shock'?0:mood==='happy'?Math.abs(Math.sin(t*7+j))*.5:on?Math.max(0,Math.sin(t*6+j*2.2))*.08:0)})
  }
  for(const [id,m] of this.cards){
   if(m.done&&!m.leaving)continue
   this.stirred=true;const u=Math.min(1,Math.max(0,(now-m.born)/m.ms)),q=ease(u);if(now<m.born&&m.ms>1)continue;if(!m.o.visible)m.o.visible=true
   m.o.position.lerpVectors(m.p0,m.p1,q);m.o.position.y+=Math.sin(Math.PI*u)*m.high;m.o.quaternion.slerpQuaternions(m.q0,m.q1,ease(Math.min(1,Math.max(0,u*1.15-.05))));if(m.spin&&u<1)m.o.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),m.spin*(1-q)))
   m.o.scale.setScalar(m.s0+(m.s1-m.s0)*q)
   if(u<1)continue
   m.done=true
   if(m.leaving){this.scene.remove(m.o);this.cards.delete(id)}else if(m.at==='mine')m.o.visible=false
  }
  if(this.bodies.length&&this.stirred){let n=0;for(const m of this.cards.values()){if(!m.o.visible)continue;m.o.updateMatrix();for(const b of this.bodies)b.setMatrixAt(n,m.o.matrix);n++}for(const b of this.bodies){b.count=n;b.instanceMatrix.needsUpdate=true}this.stirred=false}
  if(!still)this.tickEffects(now,dt)
  if(!still)this.sway.forEach((o,i)=>{o.rotation.z=Math.sin(t*.8+i*1.7)*.02})
 }
 dispose(){for(const m of this.faces.values()){(m as THREE.MeshToonMaterial).map?.dispose();m.dispose()}for(const m of [this.back,this.edge]){(m as THREE.MeshToonMaterial).map?.dispose();m.dispose()}super.dispose()}
}
