import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {Light} from '../../store/konoWorld'
import {CARD_ART} from '../../store/cardArt'
import {ROBOTS,type RobotMood} from '../../store/cardRobots'
import type {Pow} from '../../store/tableCues'
import {batch} from './batch'
import {TableMagic,type Style} from './tableMagic'
import {readThrow,slamming} from '../throwLook'
import {lookOf,paintTable,paintTileBack,type LookId} from '../mahjongLook'
import {artKey,LAMP_TINT,paintSticker,nightKey,paintBack,paintCloth,paintFace,paintNight,type Art,type TableGame} from './cardFaces'
import {CURVE,N,shore} from './isleLand'
import {palmFigure} from './isleProps'
import {ground} from './paint'
import {scenery} from './scenery'
import {Scene3D,type Pin} from './scene3d'
import {bend,bendUniform,TOON,type KonoFigure} from './studio'
import {Gait} from './gait'
import {konoNow} from '../../store/konoNow'

/** The table KONO Seven and KONO Last Card are played at: a round wooden table on a little island, four robots across
 * from you, and real cards that flip over, fly and land. The game says where every card is (`tell`); cards that weren't
 * there before come from the pile or from whoever played them, and the ones that are gone go to the used pile. */
export type Placed={id:number;art:Art;at:'stack'|'front'|'hand'|'mine'|'grid'|'held'|'pond'|'rack'|'meld'|'show';seat:number;i:number;n:number;/** Turned sideways: the repeat that ended it */twin?:boolean;/** Its other side is up: the night side, or its back */over?:boolean;/** It leaps at you before it comes down: 1 for a special card, 2 for the one that wins. A new number makes it leap again */leap?:number;/** Leaping as one of two: to the left or the right */side?:number}
export type TableView={active:number;moods:RobotMood[];dir:1|-1;pile:number;cards:Placed[];/** Flip Side after dark */dark?:boolean;/** What you can tap on the table now: it glows */invite?:'pile'|'stack'|'both';/** Closed surprise boxes in front of each robot, by seat */boxes?:number[];/** Lantern Grab: whose each lantern is (-1: nobody's) */lamps?:number[];/** The color in play, which the arrows round the pile take on */tint?:number;/** Nothing fits: an arrow bounces over the pile */must?:boolean;/** Mahjong: the tile just let go, and the console's names and points, by seat */fresh?:number;/** Mahjong: the kind of tile you're holding up; the others like it on the table glow */match?:number;/** Mahjong: which table (mahjongLook.ts) */look?:LookId;console?:{names:string[];points:number[]}}
type Move={o:THREE.Group;at:Placed['at'];p0:THREE.Vector3;q0:THREE.Quaternion;s0:number;p1:THREE.Vector3;q1:THREE.Quaternion;s1:number;born:number;ms:number;high:number;leaving:boolean;spin:number;over:boolean;leap:number;side:number;seat:number;/** Lying still */done?:boolean;/** Just taken from the wall: light comes with it */lit?:boolean;/** Jumping, as one was slammed down beside it: since when, and how high */hop?:{at:number;up:number}}
type Bot={o:THREE.Group;head:THREE.Group;eyes:Record<'open'|'happy'|'sad'|'asleep',THREE.Object3D>;mouths:Record<'smile'|'grin'|'frown'|'snooze',THREE.Object3D>;hands:THREE.Object3D[];p:number;at:THREE.Vector3;since:number;mood:RobotMood;turn:number;look:number;/** How far the head is tipped back */up?:number;act:{k:'throw'|'giggle'|'wave'|'twirl'|'shock';born:number}|null}
type Bit={p:THREE.Vector3;v:THREE.Vector3;life:number;fade:number;spin:number;size:number;fall:number}
/** What stands on the table in some modes */
export type Prop='cannon'|'bubbles'|'lanterns'|'golf'
/** How big mahjong's discards are, and what stands along the edges; and half the console's width */
const POND=1.55,EDGE=1.08,CONSOLE=1.02
const WHITE=new THREE.Color(0xffffff)
const BITS=130
/** How each friend throws: Bea petals, Rusty flames, Dot bubbles and Moss leaves */
const FRIENDS:Style[]=['petals','flame','bubbles','leaves']
/** A mahjong tile */
const TW=.27,TH=.36,TD=.19
const TOP=1.06,R=2.95,/** The table: a big round one you sit close to, so its sides run off a narrow screen. Its far edge is R away */BIG=4.35,CZ=BIG-2.95,CW=.66,CH=.95,THICK=.022
/** How long each of a robot's little acts takes (ms) */
const ACT={throw:460,giggle:950,wave:1300,twirl:900,shock:780}
/** How long the shuffle before the first deal takes (ms) */
const RIFFLE=1150
const flat=(yaw=0,tilt=0)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2+tilt,0,yaw,'YXZ'))
const ease=(t:number)=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2
/** The light a thrown tile trails: dots blue, bamboo green, characters red, winds and dragons gold. */
const suitLight=(c:Placed)=>'tile' in c.art?[0x59b8ff,0x6fe37a,0xff6a5c,0xffd23d][Math.min(3,Math.floor(c.art.tile/9))]:'card' in c.art&&c.art.card.hue?{coral:0xff7d78,sun:0xffcb3d,leaf:0x7ccf5a,wave:0x55b4f0}[c.art.card.hue]:0xffe7b0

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
 /** Where on the whole picture the table itself goes: the picture is the whole screen, the table this part of it */
 private box={x:0,y:0,w:1,h:1}
 private arrow!:THREE.Group
 /** The table top */
 private round=new THREE.Group()
 private swirl:THREE.MeshBasicMaterial[]=[]
 private stamps:{o:THREE.Mesh;life:number;ms:number;seat:number;spin:boolean;hit:boolean}[]=[]
 private stickers=new Map<string,THREE.MeshBasicMaterial>()
 private wheel!:{o:THREE.Group;petals:THREE.MeshBasicMaterial[];life:number;to:number}
 private rays!:THREE.Mesh
 /** The light on whoever's playing */
 private beam!:THREE.Mesh
 private raysOn=0
 private pull=0
 private riffle=0
 private trail=0
 constructor(canvas:HTMLCanvasElement,game:TableGame,light:Light,still:boolean,who:number[]=[1,2,3,4],prop:Prop|null=null){
  // By lantern light at night, so the cards stay easy to read
  super(canvas,light==='night'?'dusk':light,still);this.game=game;this.who=who;this.prop=prop;this.angles=[0,...(game==='tiles'?[90,0,-90]:who.length===3?[-38,0,38]:[-39.5,-15,15,39.5]).map(a=>a*Math.PI/180)];this.usual=45;this.most=1.3e6;this.steps=[1.75,1.5,1.3,1.15];this.renderer.shadowMap.autoUpdate=false
  const s=this.scene,small=this.small,turf=[0x6f9f50,0x94c062,0xbdd97c];let v=41;const rnd=()=>{v=(v*16807)%2147483647;return v/2147483647}
  const land={c:{x:0,z:-.7},r:Array.from({length:N},(_,i)=>{const a=i/N*Math.PI*2;return 8.9+.45*Math.sin(a*3+2)+.3*Math.sin(a*5)})}
  const grass=bend(new THREE.MeshToonMaterial({map:ground(24,'summer',[],small),gradientMap:TOON})),make=scenery({kit:this.kit,scene:s,winter:false,small,rnd,turf,grass}),sand=this.soft(0xf4dcae,{paint:'plaster'}),wall=this.soft(0xd9a86c)
  this.lawn=grass
  make.slab(shore(land,1.5),.6,-.42,sand,sand,.5,land.c,12,3);make.slab(shore(land,0),1.8,0,grass,wall,.5,land.c,10,1.7)
  this.sea([{c:land.c,r:land.r.map(r=>r+2)}])
  for(const [x,z,k,lean] of [[-5.2,-3.6,1.45,-.7],[5.4,-3.9,1.5,.7],[-3.4,-6.6,1.2,-.4],[3.6,-7,1.25,.5]] as const){const o=palmFigure(this.kit,k,lean);o.position.set(x,0,z);o.rotation.y=rnd()*6;s.add(o);this.sway.push(o)}
  for(const [x,z,c] of [[-4.4,-1.2,0xf59aa8],[4.6,-1.4,0xffcb57],[-2.2,-5.4,0xffcb57],[2.3,-5.6,0xf59aa8],[0,-6.2,0xfff8ea]] as const){const g=new THREE.Group();for(let i=0;i<5;i++){const a=i*2.4,f=this.mesh(new THREE.IcosahedronGeometry(.13,1),i%2?0xfff8ea:c,{ink:.014});f.scale.y=.7;f.position.set(Math.cos(a)*.34*(i?1:0),.24+(i%3)*.08,Math.sin(a)*.3*(i?1:0));g.add(f)}const b=this.mesh(new THREE.IcosahedronGeometry(.34,2),0x7fb452,{paint:'leaf',ink:.02});b.scale.set(1.2,.6,1);b.position.y=.08;g.add(b);this.put(g,{x,z})}
  if(game==='tiles')this.square()
  // ── The table: a turned leg, a thick round top with a soft rim, and a woven cloth
  const rim=new THREE.LatheGeometry([[0,-.2],[BIG-.1,-.2],[BIG+.02,-.15],[BIG+.06,-.06],[BIG+.02,.02],[BIG-.08,.05],[0,.05]].map(p=>new THREE.Vector2(...p as [number,number])),112),top=this.mesh(rim,0xc98a4e,{paint:'wood',ink:.035});top.position.y=TOP-.06;this.round.add(top);this.round.position.z=CZ;if(game!=='tiles')s.add(this.round)
  const leg=this.mesh(new THREE.LatheGeometry([[.95,0],[.9,.1],[.42,.22],[.34,.5],[.46,.7],[.4,.95]].map(p=>new THREE.Vector2(...p as [number,number])),28),0xa9703f,{paint:'wood',ink:.03});leg.position.z=CZ;if(game!=='tiles')s.add(leg)
  this.cloth=bend(new THREE.MeshToonMaterial({map:paintCloth(game),gradientMap:TOON}));this.sunny=this.sun.intensity;const cloth=new THREE.Mesh(new THREE.CircleGeometry(BIG-.2,96).rotateX(-Math.PI/2),this.cloth);cloth.position.y=TOP;cloth.receiveShadow=true;this.round.add(cloth)
  // A gold ring round the cloth, brightest at whoever's turn it is
  this.ring=new THREE.Mesh(new THREE.RingGeometry(BIG-.21,BIG-.1,60,1,-.2,.4).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({color:0xffd75e})));this.ring.position.y=TOP+.012;this.round.add(this.ring)
  // Which way play goes: little arrows that drift round the middle
  if(game==='last'&&prop!=='golf'){
   // Two sweeping arrows, thin at the tail and broad at the head, each with a pale edge
   const sweep=(grow:number)=>{const sh=new THREE.Shape(),r=1.22,n=26,span=2.25,at=(a:number,q:number)=>[Math.cos(a)*q,Math.sin(a)*q] as [number,number],w=(k:number)=>.012+.075*k+grow
    for(let i=0;i<=n;i++){const a=i/n*span,[x,y]=at(a,r+w(i/n));if(i)sh.lineTo(x,y);else sh.moveTo(x,y)}
    sh.lineTo(...at(span-.02,r+.2+grow*1.6));sh.lineTo(...at(span+.3+grow,r));sh.lineTo(...at(span-.02,r-.2-grow*1.6));for(let i=n;i>=0;i--)sh.lineTo(...at(i/n*span,r-w(i/n)));return new THREE.ShapeGeometry(sh).rotateX(-Math.PI/2)}
   for(const [grow,y] of [[.03,0],[0,.004]]){const g=sweep(grow),m=bend(new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,transparent:!y,opacity:y?1:.85}));this.swirl.push(m);for(const turn of [0,Math.PI]){const o=new THREE.Mesh(g,m);o.rotation.y=turn;o.position.y=y;this.spots.add(o)}}
   this.spots.position.copy(this.used()).setY(TOP+.014);s.add(this.spots)}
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
  if(game==='tiles'){for(const m of [this.edge,this.inkFor(0x8a5a3a,.016)]){const all=new THREE.InstancedMesh(this.body,m,144);all.count=0;all.frustumCulled=false;all.receiveShadow=!this.bodies.length;this.bodies.push(all);s.add(all)}
   // Their shadows come from a third, unseen: one that's drawn and casts shadows too is a frame late whenever shadows are
   const dark=new THREE.InstancedMesh(this.body,new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}),144);dark.instanceMatrix=this.bodies[0].instanceMatrix;dark.count=0;dark.frustumCulled=false;dark.castShadow=true;this.bodies.push(dark);s.add(dark)
   // What's drawn on their backs
   const art=new THREE.InstancedMesh(new THREE.PlaneGeometry(TW*.9,TH*.92).rotateY(Math.PI).translate(0,0,-TD/2-.003),bend(new THREE.MeshToonMaterial({color:0xffffff,gradientMap:TOON})),144);art.instanceMatrix=dark.instanceMatrix;art.count=0;art.frustumCulled=false;art.visible=false;this.bodies.push(art);s.add(art)}
  else for(let i=0;i<12;i++){const c=this.cardFigure(null);c.position.set(this.pileAt.x+Math.sin(i*7)*.012,TOP+.015+i*(THICK+.004),this.pileAt.z+Math.cos(i*5)*.012);c.quaternion.copy(flat(Math.sin(i*3)*.03)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI));s.add(c);this.pile.push(c)}
  // ── The robots
  // Each friend is joined into a few pieces: what moves by itself stays apart
  who.forEach((id,k)=>{const b=this.robot(id,k+1);if(game==='tiles')this.sit(b,k+1);const faces=[...Object.values(b.eyes),...Object.values(b.mouths)];for(const g of Object.values(b.eyes))batch(g,new Set(),this.pool);batch(b.head,new Set(faces),this.pool);batch(b.o,new Set<THREE.Object3D>([b.head,...b.hands]),this.pool);this.bots.push(b)})
  if(game!=='tiles'&&!this.still){this.magic=new TableMagic(s,TOP,TOON,{round:BIG-.2,z:CZ,air:game==='seven'});this.magic.dress('tide')}
  this.effects();const moving=[...this.stand(),...(game==='last'?this.wrap():[])]
  batch(s,new Set<THREE.Object3D>([...moving,this.bitMesh,this.bolt,...this.rings.map(r=>r.o),...this.bubbles.map(b=>b.o),...this.halos,this.arrow,this.wheel.o,this.rays,this.beam,...this.stamps.map(x=>x.o),...this.bots.map(b=>b.o),...this.pile,...this.sway,this.spots,this.round,...this.bodies,...this.cloths,...this.koi.map(k=>k.o),...this.magic?.parts??[]]),this.pool,12)
 }
 /** Mahjong's table: square, with a wooden rim, and a console in the middle that says whose turn it is. */
 private square(){
  const s=this.scene,deep=9.4,rim=this.mesh(new RoundedBoxGeometry(7.5,.34,deep,5,.16),0xb9783f,{paint:'wood',ink:.03});rim.position.set(0,TOP-.16,1);s.add(rim)
  const felt=new THREE.Mesh(new THREE.PlaneGeometry(6.98,deep-.5).rotateX(-Math.PI/2),this.soft(0x2c8a62));felt.position.set(0,TOP+.012,1);felt.receiveShadow=true;s.add(felt);this.cloths.push(felt)
  const line=new THREE.Mesh(new THREE.RingGeometry(2.78*Math.SQRT2,2.83*Math.SQRT2,4,1,Math.PI/4).rotateX(-Math.PI/2),this.soft(0x49a87c));line.position.y=TOP+.0145;line.receiveShadow=true;s.add(line);this.cloths.push(line)
  if(!this.still)this.magic=new TableMagic(s,TOP,TOON,{air:true})
  for(const [x,z] of [[-3,-3],[3,-3],[-3,5],[3,5]]){const leg=this.mesh(new THREE.CylinderGeometry(.22,.18,.95,14),0xa9703f,{paint:'wood'});leg.position.set(x,.46,z);s.add(leg)}
  const box=this.mesh(new RoundedBoxGeometry(CONSOLE*2,.16,CONSOLE*2,4,.06),0x2b2447,{ink:.022});box.position.y=TOP+.06;s.add(box)
  const c=document.createElement('canvas');c.width=c.height=512;const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8
  const face=new THREE.Mesh(new THREE.PlaneGeometry(CONSOLE*1.93,CONSOLE*1.93).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({map})));face.position.y=TOP+.145;s.add(face);this.dial={c,map,face,was:''}
  // A ring of light round the tile just let go
  this.grounds()
  const halo=new THREE.Mesh(new THREE.PlaneGeometry(TW*POND*1.42,TH*POND*1.32).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({color:0xffe14d})));halo.visible=false;halo.position.y=TOP+.022;s.add(halo);this.fresh=halo
  for(let i=0;i<4;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(TW*1.5,TH*1.38).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({color:0x6fd6ff})));m.visible=false;s.add(m);this.alike.push(m)}
 }
 private lawn:THREE.MeshToonMaterial|null=null
 private turf:THREE.Texture|null=null
 private around3=new Map<LookId,THREE.Group>()
 private koi:{o:THREE.Group;tail:THREE.Mesh;p:number}[]=[]
 /** Each of mahjong's tables stands somewhere of its own: under cherry trees, on a beach, in a honey garden, or out at
  * night among glowing mushrooms. Made when it's first picked. */
 private setting(id:LookId){
  this.lawn?.color.set(({garden:0xffffff,sakura:0xffe3ec,tide:0xf8e4b6,honey:0xfff0a8,night:0x6f7fd0})[id])
  if(this.lawn){this.turf??=this.lawn.map;this.lawn.map=id==='tide'?null:this.turf;this.lawn.needsUpdate=true}
  for(const [k,g] of this.around3)g.visible=k===id
  if(id==='garden'||this.around3.has(id))return
  const o=new THREE.Group(),put=(g:THREE.BufferGeometry,c:number,x:number,y:number,z:number,ink=.02,sx=1,sy=sx,sz=sx,turn=0)=>{const m=this.mesh(g,c,ink?{ink}:{});m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.y=turn;o.add(m);return m},puff=new THREE.IcosahedronGeometry(.62,2),ball=new THREE.SphereGeometry(.3,16,12)
  if(id==='sakura'){
   for(const [x,z,k] of [[-5.7,-2.1,1.15],[5.9,-1.9,1.25],[6.1,2.1,1],[-5.9,5,1]] as const){put(new THREE.CylinderGeometry(.16,.26,1.7,10),0x8a5a44,x,.85,z,.025);for(let i=0;i<9;i++){const a=i*2.4,r=i?.45+.1*i:0;put(puff,[0xffb7d2,0xffd3e3,0xff9dc0][i%3],x+Math.cos(a)*r*k,2+(i%3)*.28,z+Math.sin(a)*r*k,.03,k*(.95-.03*i),k*.75,k*(.95-.03*i))}}
   for(let i=0;i<46;i++){const a=i*2.399,r=4.4+((i*37)%30)/10;put(new THREE.CircleGeometry(.09,7).rotateX(-Math.PI/2),i%2?0xffb7d2:0xffe3ee,Math.cos(a)*r,.05,Math.sin(a)*r*.9,0,1,1,.6,a)}
  }else if(id==='tide'){
   // Sand, raked in rings
   for(let r=5.2;r<8.6;r+=.55)put(new THREE.RingGeometry(r,r+.1,64).rotateX(-Math.PI/2),0xe9cf98,0,.027,-.6,0)
   const star=new THREE.Shape();for(let i=0;i<10;i++){const a=i/10*Math.PI*2,r=i%2?.17:.42;star[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}star.closePath();const fish=new THREE.ExtrudeGeometry(star,{depth:.05,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:3}).rotateX(-Math.PI/2)
   for(const [x,z,c,k] of [[-5,-1.9,0xff8a6a,1],[5.2,1.5,0xffb35c,.8],[-4.9,4.6,0xff9dc0,.75],[5.1,-2.3,0xff8a6a,.7]] as const)put(fish,c,x,.08,z,.02,k,k,k,x)
   for(const [x,z] of [[-5.5,-.9],[5.7,-.9],[-5.3,.9],[5.6,3],[4.9,5]] as const){put(ball,0xfff0dd,x,.1,z,.018,.9,.5,1.05,z);for(let i=-2;i<3;i++)put(new THREE.CapsuleGeometry(.035,.42,3,6).rotateX(Math.PI/2),0xf3b79a,x+i*.085,.215-Math.abs(i)*.02,z,0,1,1,1,i*.2)}
   put(new THREE.CylinderGeometry(.05,.05,2.2,8),0xf6efe0,6.5,1.1,1,.014);for(let i=0;i<8;i++){const w=new THREE.ConeGeometry(1.75,.55,4,1,true,i/8*Math.PI*2,Math.PI/4);put(w,i%2?0xfffaf0:0xff7d78,6.5,2.2,1,0)}
   for(const [x,z,r] of [[-5.9,-2.7,.5],[5.5,-3,.42]] as const){put(new THREE.SphereGeometry(r,20,14),0xfff6ea,x,r*.9,z,.03);for(const a of [0,2.1,4.2])put(new THREE.SphereGeometry(r*1.01,14,10,a,1,.1,2.9),[0xff7d78,0x55b4f0,0xffcb3d][Math.round(a/2.1)],x,r*.9,z,0)}
  }else if(id==='honey'){
   for(const [x,z] of [[-5.7,-1.9],[5.8,-2]] as const){for(let i=0;i<5;i++)put(new THREE.TorusGeometry([.55,.7,.72,.6,.36][i],.19,10,24).rotateX(Math.PI/2),i%2?0xf0ae35:0xffc95a,x,.3+i*.29,z,.022);put(new THREE.SphereGeometry(.16,10,8),0x5a3418,x,.52,z+.86,0,1,1,.4)}
   for(let i=0;i<15;i++){const a=i*2.399,r=5+((i*29)%19)/10,x=Math.cos(a)*r,z=Math.sin(a)*r*.86;if(Math.abs(x)<4.2&&z>-5)continue;put(new THREE.CylinderGeometry(.04,.05,.7,6),0x4f9a45,x,.35,z,0);for(let k=0;k<9;k++){const b=k/9*Math.PI*2;put(ball,0xffc933,x+Math.cos(b)*.25,.74,z+Math.sin(b)*.25,0,.42,.16,.42)}put(ball,0x8a5230,x,.77,z,.012,.62,.28,.62)}
  }else{
   const lit=new THREE.MeshBasicMaterial({color:0xbfe9ff});for(let i=0;i<13;i++){const a=i*2.399+.5,r=4.9+((i*31)%21)/10,x=Math.cos(a)*r,z=Math.sin(a)*r*.86,k=.6+((i*17)%7)/9;if(Math.abs(x)<4.1&&z>-4.6)continue;put(new THREE.CylinderGeometry(.1,.14,.5,10),0xe9e4ff,x,.25*k,z,.014,k);put(new THREE.SphereGeometry(.36,18,10,0,Math.PI*2,0,Math.PI/2),[0x7ad7ff,0xb39dff,0xff9be0][i%3],x,.46*k,z,.024,k);for(let d=0;d<4;d++){const m=new THREE.Mesh(new THREE.SphereGeometry(.055,8,6),lit),b=d*1.7;m.position.set(x+Math.cos(b)*.2*k,(.46+.27)*k,z+Math.sin(b)*.2*k);m.scale.setScalar(k);o.add(m)}}
   const glow=new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;void main(){gl_FragColor=vec4(.55,.8,1.,pow(max(0.,1.-length(u)),1.6)*.5);}'});for(let i=0;i<13;i++){const a=i*2.399+.5,r=4.9+((i*31)%21)/10,x=Math.cos(a)*r,z=Math.sin(a)*r*.86;if(Math.abs(x)<4.1&&z>-4.6)continue;const m=new THREE.Mesh(new THREE.PlaneGeometry(2.6,2.6).rotateX(-Math.PI/2),glow);m.position.set(x,.07,z);o.add(m)}
  }
  batch(o,new Set(),this.pool);this.scene.add(o);this.around3.set(id,o)
 }
 /** What's round mahjong's table, seen from above: a cushion for everyone, a pond with fish, lanterns, and a path. */
 private grounds(){
  const s=this.scene,put=(g:THREE.BufferGeometry,c:number,x:number,y:number,z:number,o:{ink?:number;paint?:'wood'|'plaster'}={},sx=1,sy=1,sz=1)=>{const m=this.mesh(g,c,o);m.position.set(x,y,z);m.scale.set(sx,sy,sz);s.add(m);return m}
  // The pond
  const edge=(r:number,n=40)=>{const sh=new THREE.Shape();for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,q=r*(1+.1*Math.sin(a*2+.6)+.05*Math.sin(a*3)),x=Math.cos(a)*q*.82,y=Math.sin(a)*q*1.25;if(i)sh.lineTo(x,y);else sh.moveTo(x,y)}return new THREE.ShapeGeometry(sh,2).rotateX(-Math.PI/2)},px=-6.1,pz=2.5
  put(edge(1.62),0xe8d7b0,px,.03,pz);put(edge(1.44),0x3f9fc0,px,.04,pz);put(edge(1.2),0x5bbcd6,px+.05,.045,pz-.05);for(let i=0;i<13;i++){const a=i/13*Math.PI*2+.2,q=1.58*(1+.1*Math.sin(a*2+.6)+.05*Math.sin(a*3));put(new THREE.IcosahedronGeometry(.2+(i%3)*.05,1),[0xb9b3ab,0xcfc8bd,0xa39d97][i%3],px+Math.cos(a)*q*.82,.07,pz-Math.sin(a)*q*1.25,{ink:.018},1.2,.6,1)}
  for(const [x,z,r,a] of [[-.5,-.9,.3,.4],[.45,.8,.36,2],[.1,1.25,.22,4]] as const){const l=put(new THREE.CircleGeometry(r,22,.3,5.7).rotateX(-Math.PI/2),0x63b35c,px+x,.075,pz+z);l.rotation.y=a}for(const [x,z] of [[-.5,-.9],[.12,1.25]] as const)for(let i=0;i<6;i++){const a=i/6*Math.PI*2;put(new THREE.SphereGeometry(.085,10,8),i%2?0xffd0e2:0xff9dc4,px+x+Math.cos(a)*.08,.13,pz+z+Math.sin(a)*.08,{},1,.8,1)}
  for(let i=0;i<3;i++){const o=new THREE.Group(),c=[0xff8a4d,0xfff6ea,0xffc23d][i],b=this.mesh(new THREE.SphereGeometry(.14,14,10),c);b.scale.set(.8,.4,1.9);o.add(b);const d=this.mesh(new THREE.SphereGeometry(.09,10,8),[0xfff6ea,0xff6a4d,0xff7a3d][i]);d.position.set(.02,.035,.04);d.scale.set(.9,.4,1.1);o.add(d);const tail=this.mesh(new THREE.ConeGeometry(.11,.26,6).rotateX(Math.PI/2),c);tail.position.z=-.32;tail.scale.y=.25;o.add(tail);s.add(o);this.koi.push({o,tail,p:i*2.1})}
  // Lanterns on posts, and stepping stones
  const shine=new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 u;void main(){gl_FragColor=vec4(1.,.9,.6,pow(max(0.,1.-length(u)),1.5)*${this.dark?'.75':'.4'});}`})
  for(const [x,z] of [[-4.5,-3.9],[4.5,-3.9],[4.9,3.2]] as const){put(new THREE.CylinderGeometry(.06,.08,1.1,10),0x7a4a2c,x,.55,z,{ink:.018});put(new THREE.SphereGeometry(.34,18,14),0xffe6a0,x,1.3,z,{ink:.025},1,1.12,1);for(const y of [1.02,1.6])put(new THREE.CylinderGeometry(.13,.15,.09,14),0xc9413d,x,y,z,{ink:.014});const g=new THREE.Mesh(new THREE.PlaneGeometry(4,4).rotateX(-Math.PI/2),shine);g.position.set(x,.06,z);s.add(g)}
  for(let i=0;i<6;i++)put(new THREE.CylinderGeometry(.42,.46,.1,9),i%2?0xd9d2c5:0xc8c0b2,5.3+Math.sin(i*1.3)*.35,.05,4.4-i*.15-i*.72,{ink:.02},1+(i%3)*.12,1,.8)
 }
 private dial:{c:HTMLCanvasElement;map:THREE.CanvasTexture;face:THREE.Mesh;was:string}|null=null
 private fresh:THREE.Mesh|null=null
 private cloths:THREE.Mesh[]=[]
 /** Mahjong's special effects */
 private magic:TableMagic|null=null
 /** How you throw, and whose card is in the air */
 private style:Style=readThrow()
 private thrower=-1
 private who:number[]
 private look:LookId='garden'
 /** Lays another cloth, and turns every tile's back to match. */
 private dress(id:LookId){
  if(id===this.look||!this.cloths.length)return
  this.look=id;this.magic?.dress(id);this.setting(id);const l=lookOf(id),[felt,line]=this.cloths,art=this.bodies[3],old=[felt.material,line.material,art.material] as THREE.MeshToonMaterial[]
  const sheet=(w:number,h:number,paint:(g:CanvasRenderingContext2D)=>void)=>{const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d')!);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return bend(new THREE.MeshToonMaterial({map:t,gradientMap:TOON}))}
  felt.material=sheet(1024,1305,g=>paintTable(g,id,1024,1305));line.material=this.soft(new THREE.Color(l.line).getHex());art.material=sheet(96,132,g=>paintTileBack(g,id,96,132));art.visible=id!=='garden'
  for(const m of old)if(m.map){m.map.dispose();m.dispose()}
  const p=this.body.attributes.position,c=this.body.attributes.color,back=new THREE.Color(l.back);for(let i=0;i<p.count;i++)if(p.getZ(i)<-TD*.12)c.setXYZ(i,back.r,back.g,back.b);c.needsUpdate=true
 }
 private alike:THREE.Mesh[]=[]
 /** The console: a side for everyone with their name and points, lit for whoever is up, and how many tiles are left. */
 private paintDial(){
  const d=this.dial,v=this.view,k=v.console;if(!d||!k)return
  const key=v.active+'|'+v.pile+'|'+k.points.join();if(key===d.was)return;d.was=key
  const g=d.c.getContext('2d')!,font=(n:number)=>'900 '+n+'px ui-rounded,"SF Pro Rounded",Nunito,system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.fillStyle='#2b2447';g.fillRect(0,0,512,512)
  for(let i=0;i<4;i++){const on=v.active===i;g.save();g.translate(256,256);g.rotate(-i*Math.PI/2)
   g.beginPath();g.moveTo(-236,246);g.lineTo(236,246);g.lineTo(132,142);g.lineTo(-132,142);g.closePath();g.fillStyle=on?'#ffcb3d':'#453a6b';g.fill();if(on){g.lineWidth=9;g.strokeStyle='#fff6c9';g.stroke()}
   g.fillStyle=on?'#3a1f2e':'#efe6ff';g.font=font(i?44:46);g.fillText(k.names[i],-44-(k.points[i]>99?8:0),197);g.font=font(44);g.fillText(String(k.points[i]),82,197);g.restore()}
  g.beginPath();g.arc(256,256,88,0,7);g.fillStyle='#1a1430';g.fill();g.fillStyle='#8df0c0';g.font=font(92);g.fillText(String(v.pile),256,246);g.font=font(28);g.fillStyle='#cfc4f2';g.fillText('tiles left',256,306);d.map.needsUpdate=true
 }
 /** At mahjong's table they sit close to their side of it, looking up at you. */
 private sit(b:Bot,seat:number){const p=this.spot(seat,4.25);b.at.set(p.x,0,p.z+(seat===2?0:-.35));b.o.position.copy(b.at);b.turn=Math.atan2(-p.x,-p.z);b.o.rotation.y=b.turn;b.up=-.5}
 /** Everything effects are drawn with, made once and hidden until it's needed. */
 private effects(){
  const s=this.scene,hide=<T extends THREE.Object3D>(o:T)=>{o.visible=false;s.add(o);return o}
  this.bitMesh=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.075,0).scale(1,1,.45),bend(new THREE.MeshBasicMaterial({color:0xffffff})),BITS);this.bitMesh.frustumCulled=false;this.bitMesh.count=0;this.bitMesh.setColorAt(0,new THREE.Color(0xffffff));s.add(this.bitMesh)
  for(let i=0;i<5;i++)this.rings.push({o:hide(new THREE.Mesh(new THREE.RingGeometry(.82,1,48).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({transparent:true,depthWrite:false})))),life:1,size:1})
  // A toy's lightning: a thick zigzag with a dark outline
  const zig=(w:number)=>{const q=[[-.05,1.5],[.5,1.5],[.2,.45],[.52,.45],[-.3,-1.3],[-.02,0],[-.38,0]],c=[.04,.2],sh=new THREE.Shape();q.forEach(([x,y],i)=>{const X=c[0]+(x-c[0])*w,Y=c[1]+(y-c[1])*(1+(w-1)*.45);if(i)sh.lineTo(X,Y);else sh.moveTo(X,Y)});return new THREE.ShapeGeometry(sh)}
  this.bolt=new THREE.Mesh(zig(1.28),new THREE.MeshBasicMaterial({color:0x4a2f27}));const inner=new THREE.Mesh(zig(1),new THREE.MeshBasicMaterial({color:0xffe14d,toneMapped:false}));inner.position.z=.02;this.bolt.add(inner);hide(this.bolt)
  for(let i=0;i<9;i++)this.bubbles.push({o:hide(new THREE.Mesh(new THREE.SphereGeometry(.16,18,12),this.glass(i))),life:1,p:i,x:0})
  // A bright arrow that bounces over the pile when picking up is all there's left to do
  this.arrow=new THREE.Group();const cone=this.mesh(new THREE.ConeGeometry(.2,.28,4).rotateX(Math.PI).rotateY(Math.PI/4),0xffcb3d,{ink:.02,glow:.4}),stem=this.mesh(new RoundedBoxGeometry(.15,.28,.15,2,.02),0xffcb3d,{ink:.02,glow:.4});stem.position.y=.26;this.arrow.add(cone,stem);this.arrow.scale.setScalar(1.25);hide(this.arrow)
  // Four petals that open over the pile when a Rainbow is played, and turn to the color that was chosen
  const wheel=new THREE.Group(),petals:THREE.MeshBasicMaterial[]=[],petal=new THREE.Shape();petal.moveTo(.1,.1);petal.bezierCurveTo(.02,.62,.3,.92,.62,.74);petal.quadraticCurveTo(.74,.74,.74,.62);petal.bezierCurveTo(.92,.3,.62,.02,.1,.1)
  for(let i=0;i<4;i++){const m=new THREE.MeshBasicMaterial({color:0xffffff}),back=new THREE.Mesh(new THREE.ExtrudeGeometry(petal,{depth:.05,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:2}),new THREE.MeshBasicMaterial({color:0x4a2f27})),face=new THREE.Mesh(new THREE.ShapeGeometry(petal,10),m),g=new THREE.Group();back.position.z=-.12;face.position.z=.04;g.add(back,face);g.rotation.z=i*Math.PI/2;petals.push(m);wheel.add(g)}
  const heart=new THREE.Mesh(new THREE.PlaneGeometry(.62,.62),new THREE.MeshBasicMaterial({map:paintSticker(CARD_ART.classicFace),transparent:true}));heart.position.z=.12;wheel.add(heart);this.wheel={o:hide(wheel),petals,life:1,to:0}
  for(let i=0;i<4;i++)this.stamps.push({o:hide(new THREE.Mesh(new THREE.PlaneGeometry(1.25,1.25),new THREE.MeshBasicMaterial({transparent:true}))),life:1,ms:1,seat:-1,spin:false,hit:false});for(const x of this.stamps)x.o.renderOrder=8
  // Light streaming out from behind the winning card
  const ray=new THREE.Shape();for(let i=0;i<11;i++){const a=i/11*Math.PI*2+(i%3)*.12,w=.035+(i%4)*.02,r=3.4+(i%3)*1.1;ray.moveTo(0,0);ray.lineTo(Math.cos(a-w)*r,Math.sin(a-w)*r);ray.lineTo(Math.cos(a+w)*r,Math.sin(a+w)*r);ray.lineTo(0,0)}
  this.rays=hide(new THREE.Mesh(new THREE.ShapeGeometry(ray),new THREE.MeshBasicMaterial({color:0xffe9a0,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide})))
  const fade=document.createElement('canvas');fade.width=2;fade.height=64;{const g=fade.getContext('2d')!,l=g.createLinearGradient(0,0,0,64);l.addColorStop(0,'#000');l.addColorStop(.45,'#777');l.addColorStop(1,'#fff');g.fillStyle=l;g.fillRect(0,0,2,64)}
  this.beam=hide(new THREE.Mesh(new THREE.CylinderGeometry(.42,1.05,4.4,30,1,true),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(fade),color:0xfff0a8,transparent:true,opacity:.34,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending})))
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
   o.position.set(1.72,TOP,.05);o.rotation.y=-.9;o.scale.setScalar(1.15);s.add(o);this.cannon={o,barrel,kick:0,aim:0};return [o]
  }
  if(this.prop==='bubbles'){
   const o=new THREE.Group(),bowl=this.mesh(new THREE.LatheGeometry(v([[0,0],[.24,0],[.26,.05],[.14,.09],[.36,.18],[.46,.36],[.42,.38],[.3,.2],[0,.14]]),30),0x7fc8ec,{ink:.018});o.add(bowl)
   for(let i=0;i<8;i++){const b=new THREE.Mesh(new THREE.SphereGeometry(.13-.02*(i%3),16,12),this.glass(i)),a=i*2.4;b.position.set(Math.cos(a)*.22*(i?1:0),.34+(i%3)*.1,Math.sin(a)*.22*(i?1:0));o.add(b);this.bowl.push(b)}
   o.position.set(1.72,TOP,.05);s.add(o);return [o]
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
  if(who<0)return new THREE.Vector3(1.55+(k%2)*.48,TOP,-.1+(k>>1)*.5)
  if(!who)return new THREE.Vector3(-2.2+(k%2)*.48+(k>>1)*.1,TOP,1.55+(k>>1)*.5)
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
  const all:THREE.Object3D[]=[];for(const b of this.bots){const list:THREE.Group[]=[];for(let k=0;k<3;k++){const {o}=this.gift(),a=b.turn,x=.8+(k===2?.02:k*.05),p=new THREE.Vector3(-x,k===2?TOP+.33:TOP,.62+(k===1?.36:k===2?.16:0)).applyAxisAngle(new THREE.Vector3(0,1,0),a);o.position.set(b.at.x+p.x,p.y,b.at.z+p.z);o.rotation.y=a+k*.35-.2;o.scale.setScalar(.85);batch(o,new Set(),this.pool);o.visible=false;this.scene.add(o);list.push(o);all.push(o)}this.gifts.push(list)}
  const {o,lid}=this.gift();o.visible=false;this.scene.add(o);this.popping={o,lid,life:1};all.push(o);return all
 }
 /** Something to see, now or in a moment. */
 pow(list:Pow[]){if(this.still)return;const now=performance.now();for(const p of list)this.waiting.push({...p,born:now+(p.at??0)})}
 /** A robot you tapped: it giggles, waves or twirls. */
 tickle(i:number){const b=this.bots[i-1];if(!this.still&&b)b.act={k:(['giggle','wave','twirl'] as const)[this.pokes++%3],born:performance.now()}}
 private pokes=0
 /** What's under a place on the picture. */
 hit(x:number,y:number):{robot:number}|{lamp:number}|'pile'|'stack'|null{
  x+=this.box.x;y+=this.box.y
  const near=(at:THREE.Vector3,y0:number,wide:number,tall:number)=>{const p=this.pin(at.x,y0,at.z),q=this.pin(at.x+wide,y0,at.z),k=Math.abs(q.x-p.x);return Math.abs(x-p.x)<k&&Math.abs(y-p.y)<k*tall}
  for(let k=0;k<this.lamps.length;k++)if(near(this.lamps[k].o.position,TOP+.35,.3,1.3))return {lamp:k}
  for(let i=0;i<this.bots.length;i++)if(near(this.bots[i].at,1.75,.62,1.5))return {robot:i+1}
  if(this.game==='tiles')return null
  return near(this.pileAt,TOP+.1,.52,1.15)?'pile':near(this.used(),TOP+.1,.55,1.15)?'stack':null
 }
 /** Where something happens to someone: their place at the table (the middle for -1). */
 private around(seat:number,r=R*.62){if(this.game==='tiles')return (seat<0?new THREE.Vector3():this.spot(seat,1.7)).setY(TOP);return seat<0?new THREE.Vector3(this.used().x,TOP,this.used().z):seat===0?new THREE.Vector3(0,TOP,2.9):this.spot(seat,r).setY(TOP)}
 private burst(at:THREE.Vector3,colors:number[],n:number,{up=3.4,out=2.1,fall=7,fade=.9,size=1}={}){
  const c=new THREE.Color();for(let i=0;i<n;i++){const a=i*2.399,k=.45+((i*37)%56)/100,slot=this.bits.length<BITS?this.bits.length:this.bits.reduce((m,b,j,l)=>b.life>l[m].life?j:m,0);this.bits[slot]={p:at.clone(),v:new THREE.Vector3(Math.cos(a)*out*k,up*(.6+((i*53)%50)/100),Math.sin(a)*out*k),life:0,fade,spin:(i%7)-3,size:size*(.7+(i%4)*.18),fall};this.bitMesh.setColorAt(slot,c.set(colors[i%colors.length]))}
  if(this.bitMesh.instanceColor)this.bitMesh.instanceColor.needsUpdate=true
 }
 private ripple(at:THREE.Vector3,color:number,size:number){const r=this.rings.reduce((a,b)=>b.life>a.life?b:a);r.life=0;r.size=size;r.o.position.set(at.x,TOP+.02,at.z);(r.o.material as THREE.MeshBasicMaterial).color.set(color)}
 private act(seat:number,k:NonNullable<Bot['act']>['k'],now:number){const b=this.bots[seat-1];if(b)b.act={k,born:now}}
 /** KONO, who drops in to celebrate when you win. */
 private kono:{k:KonoFigure;o:THREE.Group;gait:Gait;born:number}|null=null
 private invite(){
  const k=this.buildKono(konoNow.look,konoNow.outfit,this.night),o=new THREE.Group(),gait=new Gait();batch(k.body,new Set([...this.blinkers.flatMap(b=>b.eyes),...k.paws,...k.feet,k.cup]),this.pool);o.add(k.group);o.visible=false;this.scene.add(o);k.at={x:0,z:0};k.yaw=0
  const tiles=this.game==='tiles';o.position.set(0,tiles?TOP+.15:TOP,tiles?.3:1.55);o.rotation.x=tiles?-.62:-.12;gait.onLand=()=>{this.jolt=Math.max(this.jolt,.1);this.magic?.card(o.position,0xffe07a,true)};return this.kono={k,o,gait,born:0}
 }
 private cheer(now:number){const c=this.kono??this.invite();c.born=now;c.o.visible=true;c.gait.arrive(now)}
 private party(now:number,dt:number){
  const c=this.kono;if(!c?.o.visible)return
  const s=(now-c.born)/1000;if(s>6){c.o.visible=false;return}
  // In with a bump, a few big hops with a turn in the middle, a wave, and off
  const hop=s>1&&s<4.4?Math.abs(Math.sin((s-1)*3.7)):0,spin=s>2.2&&s<3.05?ease((s-2.2)/.85)*Math.PI*2:0;c.k.yaw=spin+(s<4.4?Math.sin(s*2.4)*.25:0);if(s>4.5&&s-dt<=4.5)c.gait.wave(now)
  c.gait.pose(c.k,{now,dt,still:false,ground:0,jump:hop*.62,glad:s<4.4});c.o.scale.setScalar((this.game==='tiles'?1.6:1.28)*(s>5.6?Math.max(.001,1-(s-5.6)/.4):1))
 }
 /** Light on top of what happens at the round table: on the table for you, by a friend for them. */
 private flourish(p:Pow,at:THREE.Vector3,color:number){
  const m=this.magic;if(!m)return
  const b=this.bots[p.seat-1],near=b?this.plot(p.seat).setY(TOP):at.clone().setY(TOP),face=b?b.at.clone().setY(2.5):at.clone().setY(TOP+.8)
  if(p.k==='slap')m.card(near,color,!!p.big);else if(p.k==='bolt')m.zap(near);else if(p.k==='boom'&&p.big)m.blast(near);else if(p.k==='burst')m.blast(near,[0x8fdcff,0xff9ec4,0xffffff]);else if(p.k==='splash')m.water(near,!!p.big)
  else if(p.k==='wheel')m.rainbow(near,color);else if(p.k==='sleep')m.sleepy(face);else if(p.k==='snow')m.snow(face);else if(p.k==='stars'&&!p.big||p.k==='open')m.glad(near);else if(p.k==='stars')m.triumph(near)
 }
 /** How whoever threw it throws (nothing of its own for a card that only moves along). */
 private styleOf(m:{at:Placed['at'];seat:number}):Style|null{
  const by=m.at==='stack'?this.thrower:m.at==='pond'||m.at==='front'||m.at==='show'?m.seat:-1;if(by<0)return null
  this.thrower=by;return by?FRIENDS[this.who[by-1]-1]??'stars':this.style
 }
 /** Slammed down: everything on the table jumps, the nearest first and highest. */
 private slam(from:{o:THREE.Object3D;p1:THREE.Vector3},now:number){
  this.magic?.slam(from.p1);this.jump(from.p1,.34,now,from.o)
  this.bots.forEach((_,i)=>this.act(i+1,'shock',now+120+i*60));this.jolt=Math.max(this.jolt,.2)
 }
 /** What lies on the table jumps, in a wave from there. */
 private jump(from:{x:number;z:number},up:number,now:number,not?:THREE.Object3D){
  if(!this.still)for(const m of this.cards.values()){if(!m.done||m.leaving||!m.o.visible||m.o===not||m.at==='hand'||m.at==='mine'||m.at==='stack')continue;const d=Math.hypot(m.p1.x-from.x,m.p1.z-from.z);m.hop={at:now+d*55,up:up/(1+d*.55)}}
 }
 private happen(p:Pow,now:number){
  if(p.k==='throw')this.thrower=p.seat
  if(p.seat===0&&(p.k==='tsumo'||p.k==='ron'||p.k==='stars'&&p.big))this.cheer(now+(p.k==='stars'?300:900))
  const at=this.around(p.seat),color=p.color??0xffe07a;if(this.game!=='tiles')this.flourish(p,at,color)
  if(this.game==='tiles'&&p.k==='slap'){const c=this.view.cards.filter(c=>c.at==='pond'&&c.seat===p.seat).at(-1);if(c){const q=this.layTile(c).p;at.set(q.x,TOP,q.z);this.jolt=Math.max(this.jolt,.035);this.magic?.land(at,suitLight(c));return}}
  const m=this.magic;if(m){if(p.k==='chow'||p.k==='pong'||p.k==='kong'||p.k==='flower'||p.k==='ready'){m[p.k](at);if(p.k==='pong')this.jump(at,.16,now+430);if(p.k==='kong')this.jump(at,.4,now+640);if(p.k!=='ready')this.act(p.seat,'twirl',now);return}if(p.k==='tsumo'||p.k==='ron'){this.dipAt=now+500;this.bots.forEach((_,i)=>this.act(i+1,i+1===p.seat?'twirl':p.seat?'shock':'giggle',now+900+i*120));const last=this.view.cards.filter(c=>c.at==='pond').at(-1);m.win(at,p.k==='ron'&&last?this.around(p.seat,1):null,!!p.big);return}}
  if(p.k==='throw')this.act(p.seat,'throw',now)
  else if(p.k==='slap'){for(let i=0;i<7;i++){const a=i/7*Math.PI*2;this.puff(new THREE.Vector3(at.x+Math.cos(a)*.42,TOP+.1,at.z+Math.sin(a)*.5),0xfff3dc,Math.cos(a)*1.9,Math.sin(a)*1.9)}this.ripple(at,color,1.15+(p.big??0)*.5);this.jolt=Math.max(this.jolt,.018+(p.big??0)*.05)}
  else if(p.k==='bolt'){this.boltLife=0;this.bolt.position.set(at.x*(p.seat>0?1.45:1),p.seat>0?3.1:2.2,at.z*(p.seat>0?1.45:1)+(p.seat>0?.5:0));this.flash=1;this.jolt=Math.max(this.jolt,.16);this.burst(new THREE.Vector3(at.x,TOP+.3,at.z),[0xffe14d,0xfff6c9,0xff9f43],20);this.act(p.seat,'shock',now)}
  else if(p.k==='boom'){
   const c=this.cannon;if(c){const to=this.around(p.seat);c.aim=Math.atan2(to.x-c.o.position.x,to.z-c.o.position.z);c.o.rotation.y=c.aim;c.kick=p.big?1:.25
    if(p.big){const m=new THREE.Vector3(Math.sin(c.aim)*.62,TOP+.75,Math.cos(c.aim)*.62).add(new THREE.Vector3(c.o.position.x,0,c.o.position.z));for(let i=0;i<8;i++)this.puff(m.clone().add(new THREE.Vector3(Math.cos(i)*.14,Math.sin(i*2)*.12,Math.sin(i)*.14)),0xffffff,Math.sin(c.aim)*(1+i*.3)+Math.cos(i*2.4),Math.cos(c.aim)*(1+i*.3)+Math.sin(i*2.4));this.burst(m,[0xffcb57,0xff7d4d,0xfff3dc],26,{up:2.6,out:2.6});this.flash=.5;this.jolt=.2}}
   if(p.big)this.act(p.seat,'shock',now)
  }
  else if(p.k==='bubble'){let n=0;for(const b of this.bubbles)if(b.life>=1&&n<(p.big??2)){b.life=-n*.12;b.x=0;b.o.position.set(1.72+(n-.5)*.24,TOP+.4,.05);n++}}
  else if(p.k==='burst'){for(const b of this.bubbles)b.life=Math.max(b.life,1);this.burst(new THREE.Vector3(1.6,TOP+1.3,.05),[0xff9ec4,0x8fdcff,0xffe07a,0xffffff],34,{up:2.8,out:3,fall:5});this.ripple(new THREE.Vector3(1.72,0,.05),0x8fdcff,1.5);this.act(p.seat,'shock',now);this.jolt=.1}
  else if(p.k==='ripple')this.ripple(at,color,p.big??1.3)
  else if(p.k==='splash'){this.burst(new THREE.Vector3(at.x,TOP+.1,at.z),[0x8fdcff,0xffffff,0x4ab8e8],p.big?34:20,{up:3.1,out:1.7});this.ripple(at,0xbdefff,1.4);this.act(p.seat,'shock',now);this.jolt=Math.max(this.jolt,.06)}
  else if(p.k==='stars'){const y=p.seat>0?2.4:TOP+.3,w=p.seat>0?this.bots[p.seat-1].at:at;this.burst(new THREE.Vector3(w.x,y,w.z),[0xffcb57,0xff8fa0,0x8fdcff,0xa6e07a,0xb9a2ff],p.big?70:22,p.big?{up:5,out:3.6,fall:5.5,fade:.5}:{up:3,out:1.8});this.ripple(at,0xffe07a,p.big?2.4:1.3);if(p.seat>0)this.act(p.seat,'twirl',now)}
  else if(p.k==='sleep'){const b=this.bots[p.seat-1],w=b?b.at:new THREE.Vector3(0,0,1.9);for(let i=0;i<3;i++)this.zed(w.x+.3+i*.12,(b?2.3:TOP+.5)+i*.22,w.z+.2)}
  else if(p.k==='open'){const g=this.popping,b=this.bots[p.seat-1];if(g&&b){g.life=0;const at=new THREE.Vector3(0,TOP,1.02).applyAxisAngle(new THREE.Vector3(0,1,0),b.turn);g.o.position.set(b.at.x+at.x,TOP,b.at.z+at.z);g.o.rotation.y=b.turn;this.act(p.seat,'giggle',now)}}
  else if(p.k==='snow'){const w=p.seat>0?this.bots[p.seat-1].at.clone().setY(2.3):new THREE.Vector3(0,TOP+.4,1.9);this.burst(w,[0xffffff,0xdff4ff,0xa9dcf8],38,{up:2.2,out:2.3,fall:4.5,fade:.65,size:1.2});for(let i=0;i<8;i++)this.puff(w.clone().add(new THREE.Vector3(Math.cos(i)*.3,0,Math.sin(i)*.2)),0xffffff,Math.cos(i*.8)*1.5,Math.sin(i*.8)*1.5);this.act(p.seat,'shock',now);this.jolt=Math.max(this.jolt,.08)}
  else if(p.k==='shock')this.act(p.seat,'shock',now)
  else if(p.k==='stamp'){const x=this.stamps.reduce((a,b)=>b.life>a.life?b:a),key=(p.art??'')+(p.text??'')+(p.color??''),had=this.stickers.get(key)??new THREE.MeshBasicMaterial({map:paintSticker(p.text??CARD_ART[p.art!],p.color===undefined?undefined:'#'+p.color.toString(16).padStart(6,'0')),transparent:true,depthTest:false,toneMapped:false});this.stickers.set(key,had);x.o.material=had;x.life=0;x.seat=p.seat;x.spin=p.art==='turn';x.hit=false;x.ms=p.seat<0?1050:1750}
  else if(p.k==='wheel'){this.wheel.life=0;this.wheel.to=p.color??0xffffff;this.wheel.petals.forEach((m,i)=>m.color.set([0xff7d78,0xffcb3d,0x7ccf5a,0x55b4f0][i]))}
  else if(p.k==='smoke'){const r=.9;for(let i=0;i<20;i++){const a=i/20*Math.PI*2;this.puff(new THREE.Vector3(at.x+Math.cos(a)*r,TOP+.14,at.z+Math.sin(a)*r),0xffffff,Math.cos(a)*(2+(i%3)*.5),Math.sin(a)*(2+(i%3)*.5))}this.burst(new THREE.Vector3(at.x,TOP+.1,at.z),[0xd79a5b,0xffcb57,0xa9703f],18,{up:2.4,out:3});this.ripple(at,0xffffff,2.2);this.jolt=Math.max(this.jolt,.2)}
 }
 private tickEffects(now:number,dt:number){
  if(this.waiting.length){const due=this.waiting.filter(p=>p.born<=now);if(due.length){this.waiting=this.waiting.filter(p=>p.born>now);for(const p of due)this.happen(p,now)}}
  this.jolt=Math.max(0,this.jolt-dt*(.12+this.jolt*3.4));this.flash=Math.max(0,this.flash-dt*3);this.renderer.toneMappingExposure=1+this.flash*.55
  const o=this.hold;let n=0
  for(const b of this.bits){if(b.life<1){b.life+=dt*b.fade;b.v.y-=b.fall*dt;b.p.addScaledVector(b.v,dt);if(b.p.y<TOP+.03&&Math.hypot(b.p.x,b.p.z-CZ)<BIG&&b.v.y<0){b.p.y=TOP+.03;b.v.y*=-.38;b.v.x*=.6;b.v.z*=.6}}o.position.copy(b.p);o.rotation.set(b.life*b.spin*3,b.life*b.spin*4,0);o.scale.setScalar(b.life<1?b.size*Math.min(1,(1-b.life)*3):.0001);o.updateMatrix();this.bitMesh.setMatrixAt(n++,o.matrix)}
  if(this.bits.length&&this.bits.every(b=>b.life>=1)){this.bits=[];n=0}
  this.bitMesh.count=n;if(n)this.bitMesh.instanceMatrix.needsUpdate=true
  for(const r of this.rings){r.life=Math.min(1,r.life+dt*1.9);r.o.visible=r.life<1;const k=.3+r.size*(1-(1-r.life)**3);r.o.scale.set(k,1,k);(r.o.material as THREE.MeshBasicMaterial).opacity=.8*(1-r.life)}
  this.boltLife=Math.min(1,this.boltLife+dt*2.1);this.bolt.visible=this.boltLife<1&&(this.boltLife<.3||this.boltLife>.38);if(this.bolt.visible){this.bolt.quaternion.copy(this.camera.quaternion);const k=this.boltLife<.12?.6+this.boltLife*4:1.08-this.boltLife*.25;this.bolt.scale.setScalar(k)}
  for(const b of this.bubbles){if(b.life>=1){b.o.visible=false;continue}const was=b.life;b.life=Math.min(1,b.life+dt*.62);b.o.visible=b.life>0;if(b.life<=0)continue;b.o.position.y=TOP+.45+b.life*1.75;b.o.position.x+=Math.sin(b.life*9+b.p)*dt*.5;const k=.7+b.life*.9;b.o.scale.set(k*(1+Math.sin(now/90+b.p)*.05),k*(1-Math.sin(now/90+b.p)*.05),k);if(was<1&&b.life>=1)this.burst(b.o.position,[0xffffff,0x8fdcff],5,{up:.9,out:.9,fall:3,size:.6})}
  this.bowl.forEach((b,i)=>{b.position.y=.34+(i%3)*.1+Math.sin(now/620+i*1.9)*.035})
  const face=(o:THREE.Object3D)=>o.quaternion.copy(this.camera.quaternion)
  for(const x of this.stamps){
   if(x.life>=1){x.o.visible=false;continue}
   x.life=Math.min(1,x.life+dt*1000/x.ms);x.o.visible=true;face(x.o);const u=x.life,mid=this.used(),up=new THREE.Vector3(mid.x,TOP+1.15+Math.sin(now/130)*.03,mid.z+.3)
   if(x.seat<0){const k=u<.2?u/.2*1.35:u<.32?1.35-(u-.2)/.12*.35:u>.82?1-(u-.82)/.18:1;x.o.position.copy(up);x.o.scale.setScalar(Math.max(.001,k));if(x.spin)x.o.rotateZ((this.view.dir>0?-1:1)*ease(Math.min(1,u/.8))*Math.PI*2);continue}
   // Up out of the card, a moment to read it, then over to whoever it's for, and down on them like a stamp
   const b=this.bots[x.seat-1],to=b?new THREE.Vector3(b.at.x*.9,1.95,b.at.z*.9+.55):new THREE.Vector3(0,TOP+.5,3.5)
   if(u<.38){x.o.position.copy(up);x.o.scale.setScalar(u<.1?u*13:u<.16?1.3-(u-.1)*5:1)}
   else if(u<.56){const q=ease((u-.38)/.18);x.o.position.lerpVectors(up,to,q);x.o.position.y+=Math.sin(q*Math.PI)*.5;x.o.scale.setScalar(1+Math.sin(q*Math.PI)*.5)}
   else{if(!x.hit){x.hit=true;this.act(x.seat,'shock',now);this.ripple(this.around(x.seat),0xffffff,1);this.jolt=Math.max(this.jolt,.07)}const q=(u-.56)/.44;x.o.position.copy(to);x.o.rotateZ(-.16);x.o.scale.setScalar(Math.max(.001,q<.16?1.45-q*4.4:q>.8?.75*(1-(q-.8)/.2):.75))}
  }
  const wh=this.wheel;if(wh.life<1){wh.life=Math.min(1,wh.life+dt*.72);const u=wh.life,mid=this.used(),k=u<.14?u/.14*1.18:u<.22?1.18-(u-.14)/.08*.18:u>.84?1-(u-.84)/.16:1;wh.o.visible=true;wh.o.position.set(mid.x,TOP+.85,mid.z+.35);face(wh.o);wh.o.rotateZ((1-ease(Math.min(1,u/.3)))*2.4+.785);wh.o.scale.setScalar(Math.max(.001,k*.92));wh.petals.forEach((m,i)=>{if(u>.34+i*.07)m.color.set(wh.to)})}else wh.o.visible=false
  this.raysOn+=((this.pull>.3?1:0)-this.raysOn)*Math.min(1,dt*7);this.rays.visible=this.raysOn>.03;if(this.rays.visible){face(this.rays);this.rays.rotateZ(now/1400);this.rays.scale.setScalar(.5+this.raysOn*.6);(this.rays.material as THREE.MeshBasicMaterial).opacity=this.raysOn*.55}
  const lit=this.game==='tiles'?undefined:this.bots[this.view.active-1];this.beam.visible=!!lit;if(lit){const to=new THREE.Vector3(lit.at.x,2,lit.at.z);if(this.beam.position.distanceToSquared(to)>30)this.beam.position.copy(to);this.beam.position.lerp(to,Math.min(1,dt*9));(this.beam.material as THREE.MeshBasicMaterial).opacity=.3+Math.sin(now/240)*.06}
  if(this.fresh){const m=this.view.fresh===undefined?undefined:this.cards.get(this.view.fresh),on=!!m?.done&&m.at==='pond';this.fresh.visible=on;if(on&&m){this.fresh.position.set(m.p1.x,TOP+.022,m.p1.z);this.fresh.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),m.seat*Math.PI/2));const k=1+Math.sin(now/170)*.05;this.fresh.scale.set(k,1,k)}}
  if(this.alike.length){let n=0;if(this.view.match!==undefined)for(const c of this.view.cards){const m=this.cards.get(c.id);if(n<4&&m?.done&&!c.over&&(c.at==='pond'||c.at==='meld')&&'tile' in c.art&&c.art.tile===this.view.match){const o=this.alike[n++];o.visible=true;o.position.set(m.p1.x,TOP+.024,m.p1.z);o.rotation.y=c.seat*Math.PI/2;o.scale.setScalar(m.s1*(1+Math.sin(now/150)*.06))}}for(;n<4;n++)this.alike[n].visible=false}
  const ar=this.arrow;ar.visible=!!this.view.must&&!!this.view.invite;if(ar.visible){ar.position.set(this.pileAt.x,TOP+.78+Math.abs(Math.sin(now/260))*.28,this.pileAt.z);ar.rotation.y=now/700}
  const g=this.popping;if(g){g.life=Math.min(1,g.life+dt*.72);g.o.visible=g.life<1;const u=g.life,open=Math.max(0,(u-.36)/.64),was=g.lid.position.y;g.o.scale.setScalar(u<.1?u*16:u>.85?1.6*(1-(u-.85)/.15)+.001:1.6);g.o.rotation.z=u<.36?Math.sin(u*120)*.12:0;g.lid.position.set(open*.7,.285+Math.sin(Math.min(1,open*1.4)*Math.PI)*1.1,0);g.lid.rotation.z=-open*4;if(was<=.2851&&open>0&&u<.5)this.burst(g.o.position.clone().setY(TOP+.5),[0xffcb57,0xff8fa0,0x8fdcff,0xa6e07a,0xffffff],26,{up:4,out:1.5})}
  const c=this.cannon;if(c){c.kick=Math.max(0,c.kick-dt*2.4);const k=Math.sin(Math.min(1,c.kick)*Math.PI*.5);c.barrel.position.z=-k*.2;c.barrel.scale.set(1+k*.14,1+k*.14,1-k*.12);c.barrel.rotation.x=-.34-k*.18}
 }
 private hold=new THREE.Object3D()
 private get pileAt(){return this.game==='seven'?new THREE.Vector3(0,0,.45):this.prop==='golf'?new THREE.Vector3(-.58,0,.5):new THREE.Vector3(-1.62,0,.1)}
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
  if(art){const k=artKey(art);let m=this.faces.get(k);if(!m){m=bend(new THREE.MeshBasicMaterial({map:paintFace(art),toneMapped:false}))/* as clear as the ones in your hand, whatever the light */;this.faces.set(k,m)}const f=new THREE.Mesh(this.face2,m);f.position.z=TD/2+.002;g.add(f)}
  return g
 }
 /** A friend on a stump: a big round head with hair of their own, a shirt, and two hands on the table. */
 /** Somewhere at a seat, `r` from the middle where R is the edge. */
 private spot(seat:number,r:number){const a=this.angles[seat],q=BIG-R+r;if(this.game==='tiles')return new THREE.Vector3(Math.sin(a)*r,0,seat?-Math.cos(a)*r:r);return new THREE.Vector3(Math.sin(a)*q,0,seat?CZ-Math.cos(a)*q:r)}
 private robot(i:number,seat:number):Bot{
  const {body,dark,skin:tone,hair:shade}=ROBOTS[i-1],hex=(x:string)=>new THREE.Color(x).getHex(),c=hex(body),d=hex(dark),skin=hex(tone),hair=hex(shade),dusky=0x3a2420,o=new THREE.Group(),head=new THREE.Group(),was=this.inkW;this.inkW=.02
  const add=(m:THREE.Object3D,x:number,y:number,z:number,to:THREE.Object3D=o)=>{m.position.set(x,y,z);to.add(m);return m}
  const ball=(r:number,color:number,ink?:false)=>this.mesh(new THREE.SphereGeometry(r,24,18),color,ink===false?{ink:false,shadow:false}:{})
  add(this.mesh(new THREE.CylinderGeometry(.42,.48,.62,18),0xb98a5c,{paint:'wood'}),0,.31,0)
  // A shirt with a round hem, a collar, two buttons
  add(this.mesh(new THREE.LatheGeometry([[0,0],[.43,.01],[.47,.1],[.42,.42],[.34,.7],[.22,.86],[.12,.92],[0,.93]].map(p=>new THREE.Vector2(...p as [number,number])),28),c),0,.56,0).scale.z=.84
  add(this.mesh(new THREE.TorusGeometry(.17,.05,10,24).rotateX(Math.PI/2),d,{ink:.01}),0,1.45,0);for(const y of [1.2,1.02])add(ball(.032,0xfff3d2,false),0,y,y>1.1?.3:.345)
  add(this.mesh(new THREE.CylinderGeometry(.11,.12,.2,16),skin,{ink:false}),0,1.52,0)
  // A big, slightly tall, round head. `at` finds the spot on the front of it.
  const H={x:.53,y:.55,z:.5},at=(x:number,y:number,out=0)=>H.z*Math.sqrt(Math.max(0,1-(x/H.x)**2-(y/H.y)**2))+out,skull=ball(1,skin);skull.scale.set(H.x,H.y,H.z);add(skull,0,0,0,head)
  for(const e of [-1,1]){const ear=ball(.11,skin);ear.scale.z=.6;add(ear,e*.53,-.03,0,head);const blush=new THREE.Mesh(new THREE.CircleGeometry(.07,18),bend(new THREE.MeshBasicMaterial({color:0xff7d7d,transparent:true,opacity:.38,depthWrite:false})));blush.position.set(e*.29,-.16,at(.29,.16,.018));blush.rotation.y=e*.6;head.add(blush)}
  const nose=ball(.045,skin);add(nose,0,-.08,at(0,.08,.012),head)
  // Hair: a cap that fits over the back of the head, and what makes each of them themselves
  const cap=(r:number,down:number,tilt:number,color=hair)=>{const m=this.mesh(new THREE.SphereGeometry(r,30,16,0,Math.PI*2,0,down),color);m.scale.set(1,1.03,.97);m.rotation.x=tilt;head.add(m);return m}
  if(i===1){cap(.575,1.5,-.62);for(const e of [-1,1]){add(ball(.21,hair),e*.4,.49,-.06,head);const tie=this.mesh(new THREE.TorusGeometry(.13,.038,8,18),0xffcb57,{ink:.008});tie.position.set(e*.33,.41,-.05);tie.lookAt(e*1,1.05,-.1);head.add(tie)}for(const e of [-1,1]){const lock=ball(.2,hair);lock.scale.set(1.15,.5,.55);lock.rotation.z=e*.52;add(lock,e*.2,.37,.33,head)}}
  else if(i===2){cap(.57,1.42,-.5);for(const [x,y,z,r,t,k] of [[.02,.53,.1,.24,-.5,1.5],[-.27,.47,.1,.2,-.1,1.35],[.3,.44,.08,.21,-.95,1.4],[-.43,.25,.06,.16,.9,1.3],[.46,.22,.04,.16,-1.1,1.3],[0,.45,-.24,.27,0,1.2],[-.22,.35,.34,.15,-.75,1.5],[.02,.36,.39,.15,-.95,1.55],[.25,.33,.33,.14,-1.15,1.45],[.16,.66,.08,.11,-.7,1.7]] as const){const tuft=ball(r,hair);tuft.scale.set(.78,k*.86,.72);tuft.rotation.z=t;add(tuft,x,y,z,head)}for(const [x,y] of [[-.24,-.11],[-.17,-.14],[.24,-.11],[.17,-.14]])add(ball(.014,0xd07f4c,false),x,y,at(x,y,.008),head)}
  else if(i===3){cap(.6,1.52,-.36);const bob=this.mesh(new THREE.SphereGeometry(.62,28,18),hair);bob.scale.set(1,.98,.72);add(bob,0,-.08,-.2,head);for(const e of [-1,1]){const side=ball(.2,hair);side.scale.set(.62,1.75,.9);add(side,e*.49,-.2,.08,head)}
   for(const e of [-1,1]){const rim=this.mesh(new THREE.TorusGeometry(.125,.021,10,26),0xe0527e,{ink:false});rim.rotation.y=e*.32;add(rim,e*.185,.03,at(.185,.03,.04),head)}add(this.mesh(new THREE.CylinderGeometry(.018,.018,.1,8).rotateZ(Math.PI/2),0xe0527e,{ink:false}),0,.05,at(0,.05,.03),head)}
  else{cap(.56,1.85,-.5);const hat=cap(.6,1.2,-.3,c);hat.scale.set(1,1.14,.99);const brim=this.mesh(new THREE.TorusGeometry(.555,.085,12,36).rotateX(Math.PI/2),0xe9f6d8);brim.scale.set(1,1,.97);brim.rotation.x=-.3;add(brim,0,.255,0,head);add(ball(.14,0xe9f6d8),0,.73,-.16,head);for(const e of [-1,1]){const half=ball(.1,hair);half.scale.set(1.35,.55,.6);half.rotation.z=-e*.3;add(half,e*.1,-.2,at(.1,.2,.02),head)}}
  // Eyes, brows and a mouth for every mood
  const inky=(g:THREE.BufferGeometry)=>new THREE.Mesh(g,this.glow(dusky)),ex=.185,z=at(ex,.03,.012),pair=(make:(e:number)=>THREE.Object3D)=>{const g=new THREE.Group();for(const e of [-1,1]){const m=make(e);m.position.x+=e*ex;m.position.y+=.03;m.position.z+=z;m.rotation.y=e*.3;g.add(m)}head.add(g);return g}
  const dot=()=>{const g=new THREE.Group(),m=inky(new THREE.SphereGeometry(.058,16,12)),w=new THREE.Mesh(new THREE.SphereGeometry(.018,8,8),this.glow(0xffffff));m.scale.set(1,1.45,.4);w.position.set(.018,.032,.026);g.add(m,w);return g},brow=(e:number,tilt:number,y:number)=>{const m=this.mesh(new THREE.CapsuleGeometry(i===4?.024:.016,.1,4,8).rotateZ(Math.PI/2),hair,{ink:false,shadow:false});m.rotation.z=e*tilt;m.position.set(0,y,.012);return m}
  const eyes={open:pair(e=>{const g=dot();if(i!==3)g.add(brow(e,.1,.155));return g}),happy:pair(e=>{const g=new THREE.Group();g.add(inky(new THREE.TorusGeometry(.06,.019,8,14,Math.PI)));if(i!==3)g.add(brow(e,-.1,.17));return g}),sad:pair(e=>{const g=dot();g.add(brow(e,-.5,.15));return g}),asleep:pair(()=>{const m=inky(new THREE.TorusGeometry(.058,.017,8,14,Math.PI));m.rotation.x=Math.PI;const g=new THREE.Group();g.add(m);return g})}
  const my=i===4?-.3:-.24,lips=(g:THREE.BufferGeometry,turn=0,color=dusky)=>{const m=new THREE.Mesh(g,this.glow(color));m.rotation.z=turn;m.position.set(0,my,at(0,-my,.014));m.rotation.x=.32;head.add(m);return m},grin=new THREE.Shape();grin.moveTo(-.1,.03);grin.lineTo(.1,.03);grin.absarc(0,.03,.1,0,Math.PI,true)
  const mouths={smile:lips(new THREE.TorusGeometry(.085,.017,8,16,Math.PI*.72),Math.PI*1.14),grin:lips(new THREE.ShapeGeometry(grin,12),0,0x8d2f34),frown:lips(new THREE.TorusGeometry(.075,.016,8,16,Math.PI*.7),Math.PI*.15),snooze:lips(new THREE.SphereGeometry(.03,12,10))}
  mouths.frown.position.y-=.07
  const hands=[-1,1].map(e=>{const h=ball(.125,skin);add(h,e*.42,TOP+.12,.62);return h})
  this.inkW=was;add(head,0,2.02,.04);const at0=this.spot(seat,R+.55);o.position.copy(at0);o.rotation.y=Math.atan2(-at0.x*.75,-at0.z+1.6);this.scene.add(o);o.traverse(m=>{if(m!==o)m.castShadow=(m as THREE.Mesh).isMesh?m.castShadow:false})
  return {o,head,eyes,mouths,hands,p:i*1.7,at:at0,since:0,mood:'idle',turn:o.rotation.y,look:0,act:null}
 }
 private glow(color:number){const k='lit'+color;let m=this.mats.get(k);if(!m){m=bend(new THREE.MeshBasicMaterial({color,toneMapped:false}));this.mats.set(k,m)}return m}
 /** Where a card lies (or is held), which way it faces, and how big it is. */
 private place(c:Placed){const to=this.lay(c);if(c.over)to.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI));return to}
 /** Mahjong: every seat's side of the table is the same, turned to face them. What you let go lies in rows of six along
  * the console, as at a real table; what you hold stands along the edge, with the sets you've called at its end. */
 private layTile(c:Placed):{p:THREE.Vector3;q:THREE.Quaternion;s:number;high:number}{
  if(c.at==='show')return {p:new THREE.Vector3(0,TOP+1.3,.25),q:flat(0,.36),s:3.3,high:.2}
  if(c.at==='mine')return {p:new THREE.Vector3((c.i-(c.n-1)/2)*Math.min(.5,(this.box.w/Math.max(1,this.box.h)*6.2)/c.n),TOP+.4,5.1),q:flat(0,.3),s:1.5,high:.5}
  const a=c.seat*Math.PI/2,out=(x:number,y:number,z:number)=>new THREE.Vector3(x*Math.cos(a)+z*Math.sin(a),y,-x*Math.sin(a)+z*Math.cos(a))
  if(c.at==='pond'){const row=Math.min(2,Math.floor(c.i/6)),col=c.i-row*6,w=(TW+.012)*POND,h=(TH+.03)*POND;return {p:out((col-2.5)*w+.24,TOP+TD*POND/2,CONSOLE+.07+h/2+row*h),q:flat(a),s:POND,high:.7}}
  const wide=(TW+.015)*EDGE,x=(c.i-(c.n-1)/2)*wide,up=c.at==='rack'
  return {p:out(x,up?TOP+TH*EDGE/2:TOP+TD*EDGE/2,c.seat?3.07:3.45),q:up?new THREE.Quaternion().setFromEuler(new THREE.Euler(0,a,0)):flat(a),s:EDGE,high:.4}
 }
 private lay(c:Placed):{p:THREE.Vector3;q:THREE.Quaternion;s:number;high:number}{
  const lie=TOP+(this.game==='tiles'?TD/2:THICK)
  if(this.game==='tiles')return this.layTile(c)
  if(c.at==='held'){const m=c.seat?this.spot(c.seat,R*.5):new THREE.Vector3(0,0,1);return {p:m.setY(TOP+.75),q:flat(0,.75),s:c.seat?.8:1.1,high:.3}}
  if(c.at==='grid'){const col=c.i%3-1,row=Math.floor(c.i/3)-.5;if(!c.seat)return {p:new THREE.Vector3(col*.74,lie,2.15+row*.98),q:flat(),s:1.02,high:.8};const m=this.plot(c.seat);return {p:new THREE.Vector3(m.x+col*.47,lie,m.z+.2+row*.66),q:flat(),s:.66,high:.8}}
  if(c.at==='stack')return {p:new THREE.Vector3(this.used().x+Math.sin(c.id*3.1)*.06,lie+c.i*(THICK+.004),this.used().z+Math.cos(c.id*2.3)*.06),q:flat(((c.id*47)%30-15)*Math.PI/180),s:this.prop==='golf'?1.12:1.4,high:.95}
  if(c.at==='mine')return {p:new THREE.Vector3((c.i-(c.n-1)/2)*Math.min(.5,3.4/Math.max(1,c.n)),.9,5.6),q:flat(0,.9),s:1,high:.8}
  if(c.at==='hand'){
   const o=this.bots[c.seat-1].o,f=c.i-(c.n-1)/2,g=Math.min(.16,.9/c.n),q=new THREE.Quaternion().setFromEuler(new THREE.Euler(.32,o.rotation.y+Math.PI,0,'YXZ')).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),f*Math.min(.17,.95/c.n)))
   const side=new THREE.Vector3(f*g,TOP+.34-Math.abs(f)*.018,.86+c.i*.012).applyAxisAngle(new THREE.Vector3(0,1,0),o.rotation.y);return {p:side.add(new THREE.Vector3(o.position.x,0,o.position.z)),q,s:.72,high:.5}
  }
  // In front of you: seven places in a row. In front of a robot: two short rows.
  if(c.seat===0){const gap=Math.min(.64,4.3/Math.max(6.5,c.n));return {p:new THREE.Vector3((c.i-(Math.min(7,Math.max(c.n,1))-1)/2)*gap,lie+c.i*.004,2.35),q:flat(c.twin?.5:0),s:.95,high:1.5}}
  const m=this.plot(c.seat),col=c.i%4,row=Math.floor(c.i/4),many=Math.min(4,c.n)
  return {p:new THREE.Vector3(m.x+(col-(many-1)/2)*.37,lie+c.i*.005,m.z-.1+row*.58),q:flat(c.twin?.45:0),s:.75,high:1.1}
 }
 /** Where a friend's own cards lie. With four of them, the two at the ends have theirs further in, round the curve of
  * the table, so everyone's can be big enough to read. */
 private plot(seat:number){if(this.bots.length<4)return this.spot(seat,R*.64);const end=seat===1||seat===4,side=seat<3?-1:1;return new THREE.Vector3(side*(end?2.26:.8),0,end?-.72:-1.86)}
 private used(){return this.game==='tiles'?new THREE.Vector3(0,TOP+.1,0):this.game==='seven'?new THREE.Vector3(1.6,TOP+THICK,.45):this.prop==='golf'?new THREE.Vector3(.58,TOP,.5):new THREE.Vector3(.1,TOP,.95)}
 tell(view:TableView){
  const now=performance.now(),old=this.view;this.view=view;if(view.look)this.dress(view.look)
  if(this.game==='tiles')this.magic?.turn(view.active<0?null:view.active?this.spot(view.active,2.75):this.spot(0,3.1))
  view.moods.forEach((m,i)=>{const b=this.bots[i];if(b.mood!==m){b.mood=m;b.since=now}})
  const keep=new Set(view.cards.map(c=>c.id)),opening=this.first&&!this.still;let wait=0
  if(opening)this.opening=now
  // A whole new deal goes round the table quickly; a few cards go one by one
  const busy=opening?view.cards.length:view.cards.reduce((n,c)=>{const m=this.cards.get(c.id);return n+(!m||m.at!==c.at?1:0)},0),gap=busy>12?Math.min(110,1500/busy):110,seats=this.bots.length+1,won=!this.still&&view.cards.some(c=>c.leap===2&&this.cards.get(c.id)?.leap!==2)
  if(this.game==='tiles'&&busy>40)this.magic?.deal()
  for(const c of view.cards){
   const to=this.place(c);let m=this.cards.get(c.id)
   if(m&&!m.leaving&&m.at===c.at&&m.over===!!c.over&&m.leap===(c.leap??0)&&m.p1.distanceToSquared(to.p)<1e-4)continue
   // One of yours, slid along in your hand: it isn't seen here, but it's thrown from there
   if(m&&!m.leaving&&m.at==='mine'&&c.at==='mine'&&m.done){m.p1=to.p;m.q1=to.q;m.o.position.copy(to.p);m.o.quaternion.copy(to.q);continue}
   const fresh=!m||m.leaving
   if(!m){const o=this.cardFigure(c.art);this.scene.add(o);const from=this.game==='tiles'?new THREE.Vector3(0,TOP+.3,0):this.cannon&&!this.first&&(c.at==='hand'||c.at==='mine')?new THREE.Vector3(1.72,TOP+.7,.2):new THREE.Vector3(this.pileAt.x,TOP+this.stackHeight(),this.pileAt.z);o.position.copy(from);o.quaternion.copy(flat()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI));m={o,at:c.at,p0:from,q0:o.quaternion.clone(),s0:1,p1:to.p,q1:to.q,s1:to.s,born:0,ms:0,high:0,leaving:false,spin:0,over:!!c.over,leap:0,side:0,seat:c.seat};this.cards.set(c.id,m)}
   const turned=m.over!==!!c.over,leaps=!this.still&&!!c.leap&&m.leap!==c.leap,moved=m.at!==c.at||fresh||turned||leaps;m.seat=c.seat;m.leap=c.leap??0;m.side=c.side??0;m.over=!!c.over;m.leaving=false;m.lit=busy<4&&(this.game==='tiles'||this.game==='seven'&&!this.first&&c.at==='front')&&fresh||this.prop==='golf'&&!this.first&&c.at==='stack'&&!fresh&&m.at!=='stack';if(m.done)this.sides(m.o,false);m.done=false;m.at=c.at;m.p0=m.o.position.clone();m.q0=m.o.quaternion.clone();m.s0=m.o.scale.x;m.p1=to.p;m.q1=to.q;m.s1=to.s
    m.ms=this.still?1:moved?busy>12?460:620:260;m.high=moved?to.high:0;m.born=now+(!moved||this.still?0:busy>12?(c.at==='stack'?busy:Math.min(busy,c.i*seats+c.seat))*gap:wait);if(this.game==='tiles'&&busy>12)m.o.visible=false;else m.o.visible=true;if(leaps){m.ms=c.leap===2?2100:m.side?1250:c.leap===3?920:1000;if(m.side||c.leap===2)m.born=now;else wait+=c.leap===2?1500:560}m.spin=c.at==='stack'&&!leaps&&this.game!=='tiles'&&moved&&!this.still?((c.id%2)*2-1)*Math.PI*2:0;if(won&&c.leap!==2&&moved)m.born+=2150;/* the card that wins goes first, and then everyone shows their hand */if(moved)wait=busy<=12&&c.at==='stack'&&this.game!=='tiles'?Math.max(wait+gap,430):wait+gap
  }
  for(const [id,m] of this.cards)if(!keep.has(id)&&!m.leaving){this.sides(m.o,false);m.leaving=true;m.p0=m.o.position.clone();m.q0=m.o.quaternion.clone();m.s0=m.o.scale.x;m.p1=this.used();m.q1=flat((id%7-3)*.1);m.s1=1;m.ms=this.still?1:520;m.high=.5;m.born=now+(id%9)*28}
  this.lamps.forEach((l,k)=>{const who=view.lamps?.[k]??-1;if(who!==l.who){l.who=who;l.from=l.o.position.clone();l.to=this.lampAt(k,who);l.born=now+(this.still?-2000:500+k*90)}})
  if(old.dir!==view.dir)this.turned=now
  this.pile.forEach((c,i)=>{c.visible=i<Math.ceil(view.pile/9)});this.first=false;this.paintDial()
 }
 private stackHeight(){return .02+Math.ceil(this.view.pile/9)*(THICK+.004)}
 /** Where a robot's name goes on the picture: over its head. */
 label(i:number):Pin{const b=this.bots[i-1];if(this.game==='tiles'){const q=i===2?(/* beside Dot, or under Dot's chin where there's no room */this.box.w<600?this.pin(0,TOP,-2.78):this.pin(1.25,TOP+.4,-3.8)):this.pin(i===1?3.1:-3.1,TOP+.5,i===1?-2.5:-2.5);return {x:q.x-this.box.x,y:q.y-this.box.y}}const p=this.pin(b.at.x,Math.abs(b.at.x)<2&&this.bots.length>3?3.16:2.94,b.at.z);return {x:p.x-this.box.x,y:p.y-this.box.y}}
 /** The picture is `w`×`h`; the table itself is meant for the part of it at `x`,`y`. */
 frame(x:number,y:number,bw:number,bh:number,w:number,h:number){
  const b=this.box,same=Math.abs(w-this.w)<.5&&Math.abs(h-this.h)<.5;if(same&&Math.abs(b.x-x)<.5&&Math.abs(b.y-y)<.5&&Math.abs(b.w-bw)<.5&&Math.abs(b.h-bh)<.5)return
  this.box={x,y,w:bw,h:bh};if(!same)this.resize(w,h);this.camera.aspect=bw/bh;this.fit(bw/bh);
 }
 protected fit(a:number){this.camera.fov=a<.95?33.4:a<1.35?28.900:25.200;/* Nothing comes closer than this, and far-off cards keep their faces in front of their edges */this.camera.near=1.2;this.lift=a<.95?.02:.03;if(this.game==='tiles'){this.camera.fov=24;this.lift=.045}}
 private frames=0
 /** Mahjong's camera: 0 looks down on the table, 1 is low, by your friends. It starts low and rises as the tiles are
  * dealt, and comes down a little to watch somebody win. */
 private low=0
 private begun=0
 private dipAt=-1e9
 private swoop(now:number,dt:number){
  if(this.still)return
  if(!this.begun){this.begun=now;this.low=1;this.bots.forEach((_,i)=>this.act(i+1,'wave',now+1500+i*260))}
  const since=now-this.begun,dip=(now-this.dipAt)/1000;this.low=since<3200?1-Math.max(0,Math.min(1,(since-1300)/1900)):Math.max(0,Math.min(1,this.low+((dip>0&&dip<3.7?.46:0)-this.low)*Math.min(1,dt*2.2)))
 }
 /** Only the side of a resting card that can be seen is drawn. */
 private sides(o:THREE.Group,rest:boolean){
  const [,front,back]=o.children.length>2?o.children:[null,null,o.children[1]];if(!back||this.game==='tiles')return
  const up=!rest||new THREE.Vector3(0,0,1).applyQuaternion(o.quaternion).dot(this.camera.position.clone().sub(o.position))>0;if(front)front.visible=up;back.visible=!rest||!up
 }
 protected move(now:number,dt:number){
  const still=this.still,t=now/1000,cam=this.camera,slim=cam.aspect<1.35;bendUniform.value.set(0,0,CURVE);this.focus.set(0,0,0)
  const b=this.box;cam.aspect=b.w/b.h;const drift=still?0:Math.sin(t*.22)*.1,far=1+this.pull*.2;cam.position.set(drift,(slim?9.1:8.400)*far,(slim?10.800:10.400)*far);cam.lookAt(0,1.02,slim?-.55:-.62);if(this.game==='tiles'){const half=Math.tan(Math.PI/15),d=Math.max(3.5/(half*cam.aspect),3.58/half)*(1+this.pull*.1),z=.08;cam.position.set(drift*.4,TOP+d*.93,z+d*.367);const aim=new THREE.Vector3(0,TOP,z);this.swoop(now,dt);if(this.low>.001){const k=ease(this.low);cam.position.lerp(new THREE.Vector3(Math.sin(now/2600)*1.3*k,TOP+d*.3,d*.72),k);aim.lerp(new THREE.Vector3(0,TOP+.55,-.9),k)}cam.lookAt(aim)}cam.setViewOffset(b.w,b.h,-b.x,-b.y-Math.round(b.h*this.lift),this.w,this.h);cam.updateMatrixWorld()
  if(this.opening!==null){const late=now-this.opening+(this.pile.length?RIFFLE:0);this.opening=null;this.riffle=this.pile.length?now:0;for(const m of this.cards.values())m.born+=late}
  if(!still&&this.jolt>.001){cam.position.x+=Math.sin(now*.071)*this.jolt;cam.position.y+=Math.sin(now*.093)*this.jolt;cam.updateMatrixWorld()}
  // The shuffle: the deck splits in the middle of the table, the halves fall together, and it's put in its place
  if(this.riffle){
   const u=(now-this.riffle)/RIFFLE,home=this.pileAt,mid=this.used(),back=flat().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI))
   this.pile.forEach((c,i)=>{const e=i%2?1:-1,fall=.34+i*.022,split=u<.16?ease(u/.16):u<fall?1:Math.max(0,1-(u-fall)/.1),go=ease(Math.min(1,Math.max(0,(u-.74)/.26))),arc=u>=fall&&u<fall+.1?Math.sin((u-fall)/.1*Math.PI)*.16:0,y=TOP+.015+(split>.5?i>>1:i)*(THICK+.004)
    c.position.set(THREE.MathUtils.lerp(mid.x,home.x,go)+e*split*.46,y+arc+split*.05*(i%4)+Math.sin(go*Math.PI)*.3,THREE.MathUtils.lerp(mid.z,home.z,go));c.quaternion.copy(back);c.rotateY(e*split*.28)})
   if(u>=1){this.riffle=0;this.pile.forEach((c,i)=>{c.position.set(home.x+Math.sin(i*7)*.012,TOP+.015+i*(THICK+.004),home.z+Math.cos(i*5)*.012);c.quaternion.copy(back)})}
  }
  if(this.swirl.length){const c=this.swirl[1].color;c.lerp(new THREE.Color(this.view.tint??0xe9dcff),still?1:Math.min(1,dt*6));this.swirl[0].color.copy(c).lerp(WHITE,.72)}
  this.lamps.forEach((l,k)=>{const u=Math.min(1,Math.max(0,(now-l.born)/720)),q=ease(u);l.o.position.lerpVectors(l.from,l.to,q);l.o.position.y=TOP+Math.sin(Math.PI*u)*1.25;l.o.rotation.y=q*Math.PI*2;l.o.rotation.z=still?0:Math.sin(t*1.7+k*2)*.05;l.o.scale.setScalar(1.25+Math.sin(Math.PI*u)*.5)})
  const v=this.view
  this.gifts.forEach((l,i)=>l.forEach((o,k)=>{o.visible=k<(v.boxes?.[i+1]??0)}))
  this.halos.forEach((o,i)=>{o.visible=!!v.invite&&(v.invite==='both'||v.invite===(i?'stack':'pile'));if(o.visible){const k=still?1:1+Math.sin(t*4.4)*.035;o.scale.set(k,1,k);(o.material as THREE.MeshBasicMaterial).opacity=still?.8:.66+Math.sin(t*4.4)*.24}})
  // After dark in Flip Side: the sun goes down on the table
  this.dusk+=((v.dark?1:0)-this.dusk)*(still?1:Math.min(1,dt*3));this.sun.intensity=this.sunny*(1-.62*this.dusk);this.cloth.color.setRGB(1-.45*this.dusk,1-.55*this.dusk,1-.2*this.dusk)
  // The ring glides to whoever is up
  const goal=v.active<0?this.ringAt:v.active===0?Math.PI*1.5:Math.PI/2-this.angles[v.active];let d=goal-this.ringAt;d=Math.atan2(Math.sin(d),Math.cos(d));this.ringAt+=still?d:d*Math.min(1,dt*7);this.ring.rotation.y=this.ringAt;if(!still&&this.game!=='tiles'&&Math.abs(d)>.12&&v.active>=0){this.trail+=dt*60;if(this.trail>1){this.trail=0;this.burst(new THREE.Vector3(Math.cos(this.ringAt)*(BIG-.15),TOP+.08,CZ-Math.sin(this.ringAt)*(BIG-.15)),[0xffe07a,0xfff6c9],2,{up:1.3,out:.5,fall:3.4,fade:1.7,size:.6})}}this.ring.visible=v.active>=0;const k=still?1:1+Math.sin(t*5)*.012;this.ring.scale.set(k,1,k)
  if(!still)this.spots.rotation.y-=dt*.55*v.dir*(now-this.turned<900?9:1);this.spots.scale.set(1,1,-v.dir)
  for(const b of this.bots){
   if(b.act&&now-b.act.born>ACT[b.act.k])b.act=null
   const a=b.act,u=a?Math.max(0,(now-a.born)/ACT[a.k]):0,arc=a?Math.sin(Math.PI*u):0
   const i=this.bots.indexOf(b)+1,on=v.active===i,mood:RobotMood=a&&a.k!=='throw'?a.k==='shock'?'sad':'happy':b.mood,e=(now-b.since)/1000,blink=!still&&(t+b.p)%4.3<.13
   b.eyes.open.visible=(mood==='idle'||mood==='think')&&!blink;b.eyes.happy.visible=mood==='happy';b.eyes.sad.visible=mood==='sad';b.eyes.asleep.visible=mood==='asleep'||blink&&(mood==='idle'||mood==='think')
   b.eyes.open.position.x=still?0:mood==='think'?Math.sin(t*2.6)*.02:Math.sin(t*.6+b.p)*.012
   // They follow the game: whoever's up, or you; and their own cards when it's their turn
   const eye=v.active>0&&!on?this.bots[v.active-1]?.at:null,want=eye?Math.max(-.62,Math.min(.62,Math.atan2(eye.x-b.at.x,eye.z-b.at.z+2.4)-b.turn)):on?Math.sin(t*1.8)*.1:0;b.look+=(want-b.look)*(still?1:Math.min(1,dt*4.5))
   b.mouths.grin.visible=mood==='happy';b.mouths.frown.visible=mood==='sad';b.mouths.snooze.visible=mood==='asleep';b.mouths.smile.visible=mood==='idle'||mood==='think'
   const hop=still?0:a?.k==='shock'?arc*.34:mood==='happy'?Math.abs(Math.sin(t*5.4+b.p))*.2:0,sag=mood==='sad'?Math.min(1,e*3):mood==='asleep'?.5:0
   b.o.position.y=hop;b.head.rotation.set((b.up??0)+sag*.3+(still?0:Math.sin(t*1.3+b.p)*.02),b.look,still?0:mood==='think'?Math.sin(t*3)*.07:mood==='sad'?.1:Math.sin(t*.9+b.p)*.025);b.head.position.y=2.02-sag*.07+(still?0:Math.sin(t*1.6+b.p)*.014)
   b.o.rotation.y=b.turn+(a?.k==='twirl'?ease(u)*Math.PI*2:0);if(a?.k==='giggle')b.head.rotation.z+=Math.sin(u*34)*.13*(1-u);else if(a?.k==='throw')b.head.rotation.x+=arc*.22
   b.hands.forEach((h,j)=>{const reach=a?.k==='throw'&&j?arc:0,hi=a?.k==='wave'&&j?Math.min(1,arc*2.4):0;h.position.z=.62+reach*.62;h.position.x=(j?.42:-.42)*(1-reach*.5)+hi*(.22+Math.sin(u*26)*.16);h.position.y=TOP+.12+reach*.3+hi*.95+(still||a&&a.k!=='shock'?0:mood==='happy'?Math.abs(Math.sin(t*7+j))*.5:on?Math.max(0,Math.sin(t*6+j*2.2))*.08:0)})
  }
  for(const [id,m] of this.cards){
   if(m.done&&!m.leaving){
    if(m.hop){const u=(now-m.hop.at)/340;if(u>=0){this.stirred=true;const y=u<1?Math.sin(u*Math.PI)*m.hop.up:u<1.6?Math.sin((u-1)/.6*Math.PI)*m.hop.up*.22:0;m.o.position.y=m.p1.y+y;m.o.quaternion.copy(m.q1);if(u<1)m.o.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),Math.sin(u*Math.PI*2)*m.hop.up*.5*(id%2?1:-1)));if(u>=1.6)m.hop=undefined}}
    continue
   }
   this.stirred=true;const u=Math.min(1,Math.max(0,(now-m.born)/m.ms)),q=ease(u);if(now<m.born&&m.ms>1)continue;if(!m.o.visible)m.o.visible=true
   if(m.leap&&u<1&&m.ms>800){
    // At you, big; a moment in the air; and down hard
    const tile=this.game==='tiles',win=m.leap===2,plain=m.leap===3,up=win?.24:.32,down=win?.84:.7,air=tile?new THREE.Vector3(Math.sin(this.angles[m.seat])*.9,TOP+1.5,m.seat?-Math.cos(this.angles[m.seat])*.7+.2:.9):win?new THREE.Vector3(0,TOP+2.5,2.3):new THREE.Vector3(m.side*.8,TOP+1.75,2.6),big=tile?3.5:win?3.1:plain?1.95:2.3,facing=this.camera.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,win?Math.sin(u*9)*.32:0,win?-.9+u*1.5+Math.sin(u*16)*.06:(m.side?-m.side*.12:.14)+Math.sin(u*10)*.07)))
    if(win)this.pull=u<down?Math.min(1,this.pull+dt*3.4):Math.max(0,this.pull-dt*7)
    if(u<down){const k=1-(1-Math.min(1,u/up))**3;m.o.position.lerpVectors(m.p0,air,k);m.o.quaternion.slerpQuaternions(m.q0,facing,k);m.o.scale.setScalar(m.s0+(big*(1+Math.max(0,u-up)*.16)-m.s0)*k);if(win)this.rays.position.copy(m.o.position).add(new THREE.Vector3(0,0,-.3).applyQuaternion(this.camera.quaternion))}
    else{const k=((u-down)/(1-down))**3;m.o.position.lerpVectors(air,m.p1,k);m.o.quaternion.slerpQuaternions(facing,m.q1,Math.min(1,k*1.4));m.o.scale.setScalar(big+(m.s1-big)*k)}
    if(this.magic){const c=this.view.cards.find(c=>c.id===id),style=this.styleOf(m);if(style)this.magic.trail(id,m.o.position,style);else this.magic.follow(id,m.o.position,c?suitLight(c):0xffffff)}
    continue
   }
   m.o.position.lerpVectors(m.p0,m.p1,q);m.o.position.y+=Math.sin(Math.PI*u)*m.high;m.o.quaternion.slerpQuaternions(m.q0,m.q1,ease(Math.min(1,Math.max(0,u*1.15-.05))));if(m.spin&&u<1)m.o.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),m.spin*(1-q)))
   m.o.scale.setScalar(m.s0+(m.s1-m.s0)*q);if(m.lit&&this.magic&&u<1){const style=this.styleOf(m);if(style)this.magic.trail(id,m.o.position,style);else this.magic.follow(id,m.o.position,0xa9e4ff)}
   if(u<1)continue
   if((m.leap||m.lit)&&!m.leaving&&this.magic){const style=this.styleOf(m);if(style){const hard=this.thrower===0&&slamming();this.magic.touch(m.p1,style,this.thrower?.55:hard?1.6:1);if(hard)this.slam(m,now)}}
   m.done=true;this.sides(m.o,true)
   if(m.leaving){this.scene.remove(m.o);this.cards.delete(id)}else if(m.at==='mine')m.o.visible=false
  }
  if(this.bodies.length&&this.stirred){let n=0;for(const m of this.cards.values()){if(!m.o.visible)continue;m.o.updateMatrix();for(const b of this.bodies)b.setMatrixAt(n,m.o.matrix);n++}for(const b of this.bodies){b.count=n;b.instanceMatrix.needsUpdate=true}this.stirred=false}
  if(!still)this.tickEffects(now,dt)
  this.party(now,dt)
  if(this.magic){if(this.frames===90){this.magic.warm();if(!this.kono)this.invite();this.renderer.compile(this.scene,cam)}this.magic.rich=1-.65*this.strain;this.magic.tick(now,cam,this.renderer.domElement.height*(b.h/Math.max(1,this.h)));this.jolt=Math.max(this.jolt,this.magic.quake);this.magic.quake=0}
  // Shadows follow what moves; when it's quiet they're redrawn now and then, and pictures come at a calmer pace
  let busy=!!this.magic?.busy||!!this.kono?.o.visible||this.riffle>0||this.waiting.length>0||this.bits.length>0||this.boltLife<1||this.wheel.life<1||this.pull>0||this.stamps.some(x=>x.life<1)||this.bots.some(b=>b.act);if(!busy)for(const m of this.cards.values())if(!m.done||m.hop){busy=true;break}
  this.pace=busy?15:33;this.frames++;this.renderer.shadowMap.needsUpdate=this.frames<4||this.frames%(busy?2:5)===0
  // Only the top card of the pile shows its back
  if(!this.riffle){let top=-1;this.pile.forEach((c,i)=>{if(c.visible)top=i});this.pile.forEach((c,i)=>{c.children[1].visible=i===top})}else for(const c of this.pile)c.children[1].visible=true
  if(!still)for(const k of this.koi){const a=t*.34+k.p,r=.75+.16*Math.sin(t*.5+k.p*3);k.o.position.set(-6.1+Math.cos(a)*r*.8,.06,2.5+Math.sin(a)*r*1.25);k.o.rotation.y=Math.atan2(-Math.sin(a)*.8,Math.cos(a)*1.25)+Math.sin(t*3+k.p)*.14;k.tail.rotation.y=Math.sin(t*7+k.p)*.5}
  if(!still)this.sway.forEach((o,i)=>{o.rotation.z=Math.sin(t*.8+i*1.7)*.02})
 }
 dispose(){this.magic?.dispose();for(const m of this.faces.values()){(m as THREE.MeshToonMaterial).map?.dispose();m.dispose()}for(const m of [this.back,this.edge]){(m as THREE.MeshToonMaterial).map?.dispose();m.dispose()}super.dispose()}
}
