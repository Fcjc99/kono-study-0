import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {friendFigure} from './friends'
import type {Fish} from '../../store/islandLife'
import {FISH,BUGS,travellerFor} from '../../store/islandLife'
import {batch} from './batch'
import {bugFigure,cropFigure,fishFigure} from './lifeFigures'
import {FLOWERBED,GARDEN,aItem,type DayId} from '../../store/islandLife'
import {museumFigure} from './lifeFigures'
import {Museum,type MuseumOptions} from './museum'
import {Sky} from './sky'
import {Ball,Birds,blow,gustAt,meadow} from './alive'
import {inGarden,Living,SEATS,USES,type LifeThing,type LifeView} from './living'
import {Gait} from './gait'
import {Play} from './play'
import {Deep,DIVE_MS,ringFigure} from './deep'
import {Snow} from './snow'
import {StudyTree} from './study'
import {Visitor} from './traveller'
import {afloat,ashore,CAMPS,alongJetty,BEACH,BRIDGE,DOOR,dry,GLIMS,HALL,HALL_DOOR,heightAt,ISLET,islandR,JETTY,jr,jx,jz,LIGHTHOUSE,LOOKOUT,OAK,onBridge,onJetty,onSteps,ORCHARD,PADS,PATHS,PLATEAU,PLATEAU_C,PLATEAU_TOP,POND,R,REST,ring,ROCKS,route,SNOWBALLS,START,STEPS,STUDY,SUN,WOOD} from './land'
import {beachFigure,beamFigure,bridgeFigure,crateFigure,lighthouseFigure,logFigure,padFigure,startFigure,telescopeFigure,toadstoolFigure,whaleFigure} from './places'
import {around,blade,ground,skyPainting,tone,type Season} from './paint'
import {Room,type RoomOptions} from './room'
import {bend,bendUniform,Studio,TOON,type Blinker,type KonoFigure,type Vec} from './studio'

/** KONO's island as a storybook scene in 3D (World3D). Everything is modelled in code and painted by paint.ts in
 * the colours of the island on the KONO page: mottled grass spilling over stone cliffs, worn paths, a thatched
 * cottage, leafy trees, a pond, and KONO and its friends as small furry figures in brown ink. The world curves
 * away from the middle of the view like a rolled-up map. Light, sky and glowing windows follow the time of day;
 * in winter the island is snowy and it snows. Original shapes and colours; nothing here is stored. */

export type Phase='morning'|'afternoon'|'evening'|'night'
export type WorldFriend={id:string;name:string}
/** A favor under way (store/islandFriends): things to pick up, things to catch, or hide-and-seek */
export type WorldFavor={friend:string;kind:'gather'|'catch'|'seek';thing:string;n:number}
export type Moment='pick'|'shake'|'cast'|'bite'|'catch'|'miss'|'gift'|'kick'|'thud'|'pat'
/** Doing something with island life; a fish met; something built was moved, or picked while building */
export type LifeEvent=LifeThing|{kind:'met';fish:Fish;cm:number}|{kind:'moved';id:string;x:number;z:number}|{kind:'picked';id:string|null}|{kind:'gave';item:string}|/** A friend was given something */{kind:'gifted';friend:string}|/** A glimmer found; the sparkle run: begun, a sparkle more, or done */{kind:'glim';i:number}|{kind:'run';n:number;state:'go'|'on'|'done'}|{kind:'sneak';n:number;state:'go'|'on'|'done'}|/** Today's traveller: one more thing brought back (of five), or time to settle up; a snowman made */{kind:'fetched';n:number}|{kind:'helped'}|/** The study tree: a star to pick, or just a look */{kind:'study'}|{kind:'snowman';perfect:boolean}
export type Place='museum'|'flowers'|'garden'|'jetty'|'pond'|'picnic'|'mailbox'|'house'|'lighthouse'|'orchard'|'wood'|'oak'|'beach'|'traveller'|'snow'|'study'|'dig'|'bottle'
export type WorldOptions={
 canvas:HTMLCanvasElement;phase:Phase;season:Season;still:boolean;/** Gentle motion: things move, but nothing big sweeps or bounces */calm:boolean;friends:WorldFriend[]
 /** KONO's look (store/konoLooks): a colour from the paint shop, or the form it has grown into */
 look:string|null
 /** What KONO is wearing (store/konoWardrobe), or null */
 outfit:string|null
 /** What the button would do here (null: nothing), and whether it can be pressed yet */
 onNear:(label:string|null,ready:boolean)=>void
 /** A line to show; `who` is empty for what KONO does */
 onSay:(who:string,line:string)=>void
 /** A friend was spoken to: what they say (and any favor) is up to the page */
 onTalk:(id:string)=>void
 /** How many of the favor's things are found so far */
 onGot:(n:number)=>void
 /** What's in KONO's pocket (just for this visit; nothing is stored) */
 onPocket:(pocket:Record<string,number>)=>void
 /** KONO stepped into the sailboat */
 onSail:()=>void
 /** KONO went in at the cottage door */
 onHome:()=>void
 onMuseum:()=>void
 /** What's on today (store/islandLife › dayOn), so the island can dress up for it */
 day:DayId|null
 /** Visiting: whose KONO is at home here, and what happens on saying hello to it */
 host:{name:string;look:string|null;outfit:string|null}|null;onHost:()=>void
 /** The day (the patches to dig move with it), who bites next, and something done that the page keeps count of */
 today:string
 /** Everything ever finished in the planner: the study tree grows with it */
 finished:number
 fishFor:(where:'sea'|'pond'|'deep')=>{fish:Fish;cm:number}
 onLife:(e:LifeEvent)=>void
 /** The first picture is on the screen */
 onReady:()=>void
 /** Something happened worth a sound */
 onMoment:(what:Moment)=>void
}
type Obstacle={x:number;z:number;r:number}
type Tree={x:number;z:number;r:number;o:THREE.Group;fruit:THREE.Group[];kind:string;shake:number}
type Pickup={o:THREE.Object3D;x:number;z:number;kind:string;y:number;floor:number;vy:number;gone:number;favor?:boolean;drift?:number}
type Walker={id:string;name:string;at:Vec;to:Vec;rest:number;body:THREE.Group;tag:THREE.Mesh;talkUntil:number;step:number;mark:THREE.Mesh;joy:number;hiding:boolean;gifted:boolean;guest?:boolean;side:number;trip:number;eyes:Blinker|null;/** Tagging along with KONO until then */follow?:number;plan?:'pond'|'seat';/** The built thing it's off to sit on */seat?:string;pastime?:{kind:'nap'|'pond'|'sit'|'hum'|'stretch';seat?:string;from:number;until:number;edge:Vec;next:number}|null}
type Thing={kind:'item';item:Pickup}|{kind:'tree';tree:Tree}|{kind:'found';w:Walker}|{kind:'gift';w:Walker;fruit:string}|{kind:'talk';w:Walker}|{kind:'cast';where:'sea'|'pond'}|{kind:'life';t:LifeThing}|{kind:'sail'}|{kind:'home'}|{kind:'museum'}|{kind:'host'}|{kind:'rest'}|{kind:'reel'}|{kind:'stand'}|{kind:'lookout'}|{kind:'run'}|{kind:'dive'}|{kind:'study'}|{kind:'disguise'}|{kind:'guest'}
/** How each friend gets about (pace, how high it bounces, how quickly it steps, how far it rocks) and what it does
 * when it has time to itself: a nap where it stands, or a while on the pond */
const HABIT:Record<string,{pace:number;hop:number;beat:number;rock:number;likes:'nap'|'pond'}>={
 cat:{pace:1.2,hop:.05,beat:10,rock:.05,likes:'nap'},fox:{pace:1.55,hop:.07,beat:12,rock:.05,likes:'nap'},duck:{pace:.95,hop:.04,beat:11,rock:.16,likes:'pond'},
 frog:{pace:1.35,hop:.42,beat:5,rock:0,likes:'pond'},bunny:{pace:1.6,hop:.3,beat:6.5,rock:0,likes:'nap'},turtle:{pace:.5,hop:.02,beat:5,rock:.05,likes:'pond'},
 hedgehog:{pace:.9,hop:.03,beat:13,rock:.08,likes:'nap'},owl:{pace:1,hop:.16,beat:8,rock:.06,likes:'nap'},
}
/** Where a tap sent KONO, and what to do on arriving */
type Goal={at:Vec;want:object|string|null;reach:number;left:number;side:number;then?:Goal}
type Line={at:number;bite:number;state:'wait'|'bite';to:THREE.Vector3;where:'sea'|'pond';nibble:number}

const CURVE=0.0058

const SKY:Record<Phase,{top:string;low:string;sun:number;sunI:number;hemi:number;fog:string;glow:number}>={
 morning:{top:'#9fd0ff',low:'#fff0dc',sun:0xfff1dc,sunI:2.4,hemi:1.5,fog:'#f9e8d8',glow:0},
 afternoon:{top:'#7cc2ff',low:'#e2f3ff',sun:0xfffaf0,sunI:2.7,hemi:1.6,fog:'#dcefff',glow:0},
 evening:{top:'#6a6fc4',low:'#ffc59a',sun:0xffb27a,sunI:1.9,hemi:1.1,fog:'#f0b99c',glow:.7},
 night:{top:'#141c4a',low:'#3a4690',sun:0xb8c8ff,sunI:1.05,hemi:.95,fog:'#28336f',glow:1},
}

const GIFT=['$? For me? This is the nicest part of my day.','$! I’ll save you the best bite. Well, the second best.','$! You remembered they’re my favorite.']

export class World extends Studio{
 private renderer:THREE.WebGLRenderer
 private sun!:THREE.DirectionalLight
 private camera=new THREE.PerspectiveCamera(32,1,.1,220)
 private raf=0
 private last=0
 private kono!:KonoFigure
 private focus=new THREE.Vector3()
 private steer={x:0,y:0}
 private walkers:Walker[]=[]
 private obstacles:Obstacle[]=[]
 private water!:THREE.ShaderMaterial
 private snow:THREE.Points|null=null
 private koi:{o:THREE.Object3D;p:number}[]=[]
 private nearLabel:string|null=null
 private thing:Thing|null=null
 private favor:WorldFavor|null=null
 private got=0
 private arrow!:THREE.Mesh
 private line:Line|null=null
 private rod=new THREE.Group()
 private bob=new THREE.Group()
 private joy=0
 private goal:Goal|null=null
 private living!:Living
 private lifeView:LifeView|null=null
 private trophy:{o:THREE.Group;at:number}|null=null
 private building=false
 private lift=0
 private lifting:string|undefined
 private pickedBuild:string|null=null
 private held:{id:string;dx:number;dz:number;moved:boolean;x:number;z:number;r:number}|null=null
 private ring!:THREE.Mesh
 private flag!:THREE.Mesh
 private shown=false
 private ball!:Ball
 private birds!:Birds
 private bumped=0
 private plants:THREE.Group|null=null
 private resting=false
 /** What KONO is sitting on, and where it stood before */
 private seat:{id:string;item:string;back:Vec}|null=null
 private boat=new THREE.Group()
 private gulls:{o:THREE.Object3D;p:number}[]=[]
 private flames:THREE.Object3D[]=[]
 private idle=0
 private zoom=1
 /** When KONO last put its eye to the telescope, and how far the view has gone out to sea with it */
 private caps:THREE.Object3D[]=[]
 private gaze=0
 private fun!:Play
 private deep!:Deep
 private study!:StudyTree
 private snowballs:Snow|null=null
 private visitor:Visitor|null=null
 private floatie!:THREE.Group
 /** In the water; when it last ducked under; how long it's been pushing at the water's edge */
 private swimming=false
 private diving=0
 private dove=false
 private edge=0
 private dancing=0
 private danceStep=0
 private sunAt=new THREE.Vector3()
 private out=0
 private whale!:THREE.Group
 private beam:THREE.Group|null=null
 private intro=1
 private pace={gaps:[] as number[],sum:0,level:0,frame:0}
 private rest=0
 /** The sharpness to go back to after the small first picture */
 private full=0
 private trees:Tree[]=[]
 private items:Pickup[]=[]
 private pocket:Record<string,number>={}
 private gait=new Gait()
 private prints!:THREE.InstancedMesh
 private trail:{x:number;y:number;z:number;yaw:number;at:number}[]=[]
 private mould=new THREE.Object3D()
 private o:WorldOptions
 private ro:ResizeObserver
 private stopped=false
 /** Something is open over the island: hold the picture still */
 paused=false
 /** KONO's house, while KONO is inside */
 room:Room|Museum|null=null
 private sky_:Sky|null=null
 private guestOf:{k:KonoFigure;gait:Gait}|null=null
 /** A contest is on: fish bite sooner */
 eager=false
 private sway:{o:THREE.Object3D;p:number;faded?:boolean}[]=[]
 private sky!:THREE.CanvasTexture
 private smoke:THREE.Mesh[]=[]
 private flutter:{o:THREE.Group;wings:THREE.Object3D[];c:Vec;r:number;p:number;y:number}[]=[]
 private fireflies:THREE.Points|null=null

 constructor(o:WorldOptions){
  super()
  this.o=o
  this.renderer=new THREE.WebGLRenderer({canvas:o.canvas,antialias:true,powerPreference:'high-performance'})
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75))
  this.renderer.outputColorSpace=THREE.SRGBColorSpace
  this.renderer.toneMapping=THREE.NeutralToneMapping
  this.renderer.toneMappingExposure=1
  this.renderer.shadowMap.enabled=true
  this.renderer.shadowMap.type=THREE.PCFShadowMap
  this.build()
  this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(o.canvas.parentElement??o.canvas)
  this.resize()
  this.raf=requestAnimationFrame(this.tick)
 }

 /** In at the door: the same screen and controls, now in KONO's room. */
 enter(o:Omit<RoomOptions,'phase'|'look'|'outfit'|'still'|'calm'>){
  this.goal=null;this.steer={x:0,y:0};this.room=new Room(this.renderer,{...o,phase:this.o.phase,look:this.o.look,outfit:this.o.outfit,still:this.o.still,calm:this.o.calm});this.resize()
 }
 /** Back out on the step. */
 visitMuseum(o:Omit<MuseumOptions,'phase'|'look'|'outfit'|'still'|'calm'>){this.goal=null;this.steer={x:0,y:0};this.room=new Museum(this.renderer,{...o,phase:this.o.phase,look:this.o.look,outfit:this.o.outfit,still:this.o.still,calm:this.o.calm});this.resize()}
 /** Lets a paper lantern go, from wherever KONO is. */
 lantern(){this.sky_?.lantern(new THREE.Vector3(this.kono.at.x,this.kono.y+1.1,this.kono.at.z));this.joy=performance.now()}
 leave(){const hall=this.room instanceof Museum;this.room?.dispose();this.room=null;this.gait.stop();this.nearLabel='';if(hall){this.kono.at={x:HALL_DOOR.x,z:HALL_DOOR.z+.1};this.kono.y=PLATEAU_TOP;this.kono.yaw=0;this.goal=null;this.resize();return}
  this.kono.at={x:DOOR.x-.4,z:DOOR.z+.75};this.kono.yaw=-.35;this.goal={at:{x:DOOR.x-1,z:DOOR.z+1.900},want:null,reach:.15,left:3,side:1};this.nearLabel='';this.resize()}
 setSteer(x:number,y:number){if(this.room){this.room.setSteer(x,y);return}this.steer={x,y};if(x||y)this.goal=null}
 /** Follows the line of sight until it meets the curved ground. */
 private groundAt(u:number,v:number):Vec|null{
  const o=this.camera.position.clone(),dir=new THREE.Vector3(u*2-1,1-v*2,.5).unproject(this.camera).sub(o).normalize(),p=o.clone()
  for(let i=0;i<700;i++){p.addScaledVector(dir,.08);const dz=p.z-this.focus.z,dx=(p.x-this.focus.x)*.35,q={x:p.x,z:p.z};if(p.y<=heightAt(q)-(dz*dz+dx*dx)*CURVE)return q}
  return null
 }
 /** How far (in pixels) a spot on the island is drawn from the finger, curve of the world included. */
 private offBy(u:number,v:number,x:number,y:number,z:number){const el=this.renderer.domElement,w=el.clientWidth,h=el.clientHeight,f=this.focus,dz=z-f.z,dx=(x-f.x)*.35,p=new THREE.Vector3(x,y-(dz*dz+dx*dx)*CURVE,z).project(this.camera);return Math.hypot((p.x+1)/2*w-u*w,(1-p.y)/2*h-v*h)}
 // ── Island life ──
 setLife(v:LifeView){this.lifeView=v;this.fun.sync(v.glims??[]);this.study.sync(v.study?.ready??0,v.study?.picked??0,performance.now());this.greetTraveller(v.done.has('guest'));this.living.sync(v)}
 /** KONO holds something up for a moment. */
 show(kind:'fish'|'bug'|'crop'|'relic',id:string){
  if(this.trophy)this.scene.remove(this.trophy.o)
  const night=this.o.phase==='night',fish=FISH.find(f=>f.id===id),bug=BUGS.find(b=>b.id===id),o=kind==='fish'&&fish?fishFigure(fish,this.kit,night):kind==='bug'&&bug?bugFigure(bug,this.kit):kind==='crop'?cropFigure(id as never,1,this.kit,night):this.keepsake()
  const g=new THREE.Group();g.add(o);if(kind==='fish')o.rotation.y=Math.PI/2;if(kind==='crop')o.scale.setScalar(.75);if(kind==='bug')o.scale.setScalar(1.5);this.scene.add(g);this.trophy={o:g,at:performance.now()};this.joy=performance.now()
 }
 private keepsake(){const g=new THREE.Group(),b=this.mesh(new THREE.OctahedronGeometry(.2,0),0xffd95e,{glow:.7,ink:.018,shadow:false});b.position.y=.3;b.scale.y=1.25;g.add(b);return g}
 /** Off to somewhere on the island (from the bag). */
 goTo(place:Place){
  const to:Record<Place,Vec>={museum:{x:HALL_DOOR.x+.25,z:HALL_DOOR.z+.1},flowers:{x:FLOWERBED.x+1.08,z:FLOWERBED.z+.75},garden:{x:GARDEN.x+1.08,z:GARDEN.z-.6},jetty:{x:jx*(R*jr+3),z:jz*(R*jr+3)},pond:{x:POND.x-2.3,z:POND.z},picnic:{x:REST.x+1.2,z:REST.z},mailbox:{x:7.2,z:-.6},house:{x:DOOR.x-.35,z:DOOR.z+.7},lighthouse:{x:LOOKOUT.x,z:LOOKOUT.z+.75},orchard:{x:ORCHARD.x,z:ORCHARD.z},wood:{x:WOOD.x+.2,z:WOOD.z+.5},oak:{x:OAK.x+.7,z:OAK.z+2.65},beach:{x:SUN.x+.2,z:SUN.z-1.3},traveller:this.visitor?(q=>q&&q!==this.visitor!.at?{x:q.x,z:q.z}:{x:this.visitor!.at.x,z:this.visitor!.at.z+1.25})(this.visitor.aim(this.kono.at)):{x:0,z:3},snow:{x:SNOWBALLS[0].x+.3,z:SNOWBALLS[0].z+1.4},study:{x:STUDY.x+.95,z:STUDY.z+.5},dig:this.closest(this.living.patches()),bottle:this.closest([this.living.where('bottle')])}
  this.goal=this.walk(to[place],null,.2)
 }
 /** Off to a spot on the map. */
 goSpot(p:Vec){if(!this.room)this.goal=this.walk(p,null,.3)}
 get where():Vec{return {...this.kono.at}}
 /** Up it goes. Friends close by think that's a fine idea. */
 hop(){
  if(this.room||this.swimming||this.now_dancing()||this.line||this.resting||this.seat||this.building||this.gait.falling(performance.now())||!this.fun.hop())return
  const now=performance.now(),k=this.kono.at;this.gait.poke(.35);this.gaze=0;this.o.onMoment('kick');for(const w of this.walkers)if(!w.hiding&&!w.pastime&&Math.hypot(w.at.x-k.x,w.at.z-k.z)<2.6)w.joy=now
 }
 startRun(mode:'run'|'sneak'='run'){if(this.room||this.swimming)return;this.dancing=0;this.goal=null;if(this.seat)this.stand();this.resting=false;this.line=null;this.fun.begin(performance.now(),{...this.kono.at},mode);if(mode==='sneak')for(const w of this.walkers.slice(0,2)){this.rouse(w);w.talkUntil=0;w.rest=0;w.to={...w.at};w.follow=0}this.o.onLife({kind:mode,n:0,state:'go'})}
 stopRun(){this.fun.stop()}
 startSneak(){if(this.room)return;this.startRun('sneak')}
 /** KONO dances; friends close by can't help joining in, and a couple tag along afterwards. */
 dance(quiet=false):boolean{
  const now=performance.now(),k=this.kono.at;if(this.room||this.swimming||this.line||this.resting||this.building||this.fun.running||now<this.dancing)return false
  this.goal=null;if(this.seat)this.stand();this.gait.stop();this.gaze=0;this.dancing=now+5600;this.danceStep=0;this.o.onMoment('gift')
  const with_=this.walkers.filter(w=>!w.hiding&&this.favor?.friend!==w.id&&Math.hypot(w.at.x-k.x,w.at.z-k.z)<6.5);for(const w of with_){this.rouse(w);w.to={...w.at};w.rest=6.5;w.talkUntil=0}
  const pals=with_.slice(0,2);for(const w of pals)w.follow=now+95000
  if(!quiet)this.o.onSay('',pals.length?pals.map(w=>w.name).join(' and ')+(pals.length>1?' are':' is')+' dancing too! Now '+(pals.length>1?'they’ll':'they’d like to')+' come along for a bit.':'KONO has the whole dance floor to itself. Friends nearby would join in.');return true
 }
 /** What came of settling up with today's traveller. */
 settle(ok:boolean){this.visitor?.finish(ok,performance.now());if(ok){this.joy=performance.now();if(this.visitor)this.heart(this.visitor.at.x,this.visitor.at.z)}}
 private closest(list:(Vec|null)[]):Vec{const k=this.kono.at;return list.reduce<Vec|null>((a,b)=>b&&(!a||Math.hypot(b.x-k.x,b.z-k.z)<Math.hypot(a.x-k.x,a.z-k.z))?b:a,null)??k}
 /** Walking orders: straight there, or corner by corner round whatever is in between. */
 private walk(at:Vec,want:object|string|null,reach:number,side=1):Goal{
  // Into the water only when that's where it's going, or where it is
  const wet=this.swimming||afloat(at),way=route(this.kono.at,at,(p,m)=>this.open(p,m)||wet&&this.deepEnough(p,m)),far=(p:Vec,q:Vec)=>2.5+Math.hypot(p.x-q.x,p.z-q.z)*.6
  if(wet)this.edge=1
  let goal:Goal={at,want,reach,left:far(way[way.length-2]??this.kono.at,at)+4,side}
  for(let i=way.length-2;i>=0;i--)goal={at:way[i],want:null,reach:.3,left:far(way[i-1]??this.kono.at,way[i]),side,then:goal}
  return goal
 }
 // ── Building ──
 setBuilding(on:boolean){this.building=on;this.goal=null;this.held=null;this.steer={x:0,y:0};if(!on)this.pickedBuild=null}
 pickBuild(id:string|null){this.pickedBuild=id}
 /** One step for something built, if it fits there. */
 stepBuilt(id:string,dx:number,dz:number):Vec|null{const b=this.living.pieces().find(q=>q.id===id);if(!b)return null;const p={x:b.x+dx,z:b.z+dz};this.lifting=id;const fits=this.living.room(p,b.r,id);this.lifting=undefined;if(!fits)return null;this.living.move(id,p.x,p.z);return p}
 /** Room for something new, as near KONO as can be. */
 freeSpot(r:number):Vec|null{const k=this.kono.at;for(let i=0;i<160;i++){const a=i*2.4,d=1.1+i*.045,p={x:k.x+Math.sin(a)*d,z:k.z+Math.cos(a)*d+.4};if(this.living.room(p,r))return p}return null}
 grab(u:number,v:number){
  if(this.room)return this.room.grab(u,v)
  let best:ReturnType<Living['pieces']>[number]|null=null,d=64;for(const b of this.living.pieces()){const q=Math.min(this.offBy(u,v,b.x,heightAt(b)+.2,b.z),this.offBy(u,v,b.x,heightAt(b)+.8,b.z));if(q<d){d=q;best=b}}
  this.pickedBuild=best?.id??null;this.o.onLife({kind:'picked',id:this.pickedBuild});const g=best&&this.groundAt(u,v);if(!best||!g)return false
  this.held={id:best.id,dx:best.x-g.x,dz:best.z-g.z,moved:false,x:best.x,z:best.z,r:best.r};return true
 }
 drag(u:number,v:number){
  if(this.room){this.room.drag(u,v);return}
  const h=this.held,g=h&&this.groundAt(u,v);if(!h||!g)return
  const p={x:g.x+h.dx,z:g.z+h.dz};this.lifting=h.id;const fits=this.living.room(p,h.r,h.id);this.lifting=undefined;if(fits){h.x=p.x;h.z=p.z;h.moved=true;this.living.move(h.id,p.x,p.z)}
 }
 drop(){if(this.room){this.room.drop();return}const h=this.held;this.held=null;if(h?.moved)this.o.onLife({kind:'moved',id:h.id,x:h.x,z:h.z})}
 /** A tap on the picture (0 to 1 across and down): KONO walks there, or up to what was tapped and does what the
  * button would. */
 tap(u:number,v:number){
  if(this.room){this.room.tap(u,v);return}
  const el=this.renderer.domElement,w=el.clientWidth,h=el.clientHeight
  // What's under the finger: compare with where each thing is drawn, curve of the world included
  const on=(x:number,y:number,z:number)=>{const f=this.focus,dz=z-f.z,dx=(x-f.x)*.35,p=new THREE.Vector3(x,y-(dz*dz+dx*dx)*CURVE,z).project(this.camera);return Math.hypot((p.x+1)/2*w-u*w,(1-p.y)/2*h-v*h)}
  let best:{d:number;at:Vec;want:object|string;reach:number}|null=null
  const offer=(d:number,at:Vec,want:object|string,reach:number)=>{if(d<52&&(!best||d<best.d))best={d,at,want,reach}}
  for(const f of this.walkers)if(!f.hiding)offer(on(f.at.x,heightAt(f.at)+.7,f.at.z)*.85,f.at,f,1)
  if(on(this.kono.at.x,this.kono.y+.5,this.kono.at.z)<46&&!this.line){this.gait.poke();this.joy=this.o.calm?0:performance.now();this.heart(this.kono.at.x,this.kono.at.z);this.o.onMoment('pat');return}
  offer(on(this.ball.at.x,this.ball.at.y,this.ball.at.z)*.9,{x:this.ball.at.x,z:this.ball.at.z},'ball',.1)
  for(const i of this.items)if(!i.gone)offer(on(i.x,i.y+.1,i.z),i,i,.5)
  for(const [i,t] of this.trees.entries())if(t.fruit.length||!this.lifeView?.done.has('tree-'+i))offer(on(t.x,t.o.position.y+1.4,t.z)*.8,t,t,t.r+.5)
  for(const b of this.living.bugs())offer(on(b.x,.8,b.z)*.8,b,b.bug,.6)
  this.lifeView?.plots.forEach((p,i)=>{const b=this.living.bedAt(i);if(!p||p.ready||p.thirsty)offer(on(b.x,.15,b.z),b,'plot-'+i,.12)})
  for(const f of this.living.wilds())if(!this.lifeView?.done.has('wild-'+f.wild.id))offer(on(f.x,.4,f.z)*.8,f,f.wild,.75)
  for(const b of this.living.pieces())if(b.item in USES)offer(on(b.x,.5,b.z),b,'use-'+b.id,b.r+.35)
  for(const d of this.living.patches())offer(on(d.x,.2,d.z),d,'dig-'+d.i,.3)
  if(this.lifeView&&!this.lifeView.done.has('letter'))offer(on(8,1.2,-1.2)*.8,{x:7.2,z:-.6},'letter',.25)
  offer(on(HALL.x,PLATEAU_TOP+1,HALL.z)*.6,{x:HALL_DOOR.x,z:HALL_DOOR.z+.05},'museum',.25);if(this.guestOf)offer(on(this.guestOf.k.at.x,.5,this.guestOf.k.at.z)*.8,{x:this.guestOf.k.at.x+.3,z:this.guestOf.k.at.z+1},'host',.3)
  for(const kind of ['bottle','balloon'] as const){const b=this.living.where(kind);if(b&&!this.lifeView?.guest)offer(on(b.x,kind==='bottle'?.1:1,b.z)*.7,b,kind,.5)}
  offer(on(DOOR.x,.6,DOOR.z)*.55,{x:DOOR.x-.35,z:DOOR.z+.7},'home',.3);offer(on(REST.x,.1,REST.z)*.8,{x:REST.x+1.2,z:REST.z},'rest',.4)
  if(!this.guestOf)offer(on(STUDY.x,(this.study.top+PLATEAU_TOP)/2,STUDY.z)*.7,{x:STUDY.x+.95,z:STUDY.z+.5},'study',.25);if(!this.guestOf)offer(on(START.x,1.2,START.z)*.8,{x:START.x,z:START.z+.7},'run',.25);offer(on(LOOKOUT.x,.8,LOOKOUT.z)*.8,{x:LOOKOUT.x,z:LOOKOUT.z+.75},'lookout',.25);{const o=this.living.oak;offer(on(o.x,.7,o.z)*.8,{x:o.x,z:o.z+.8},'use-'+o.id,.35)}
  offer(on(this.boat.position.x,.6,this.boat.position.z)*.8,{x:jx*(R*jr+1.6),z:jz*(R*jr+1.6)},'sail',.3)
  const hit=best as {at:Vec;want:object|string;reach:number}|null
  let at=hit?.at??null
  if(!at){
   at=this.groundAt(u,v)
   if(!at||Math.hypot(at.x,at.z)>R+10&&Math.hypot(at.x-ISLET.x,at.z-ISLET.z)>ISLET.r+8)return
  }
  this.goal=this.walk(at,hit?.want??null,hit?.reach??.15,Math.random()<.5?-1:1)
  if(this.line||this.resting)this.idle=0
  if(!hit){this.flag.position.set(at.x,heightAt(at)+.06,at.z);this.flag.userData.at=performance.now()}
 }
 /** The favor KONO is helping with: its things appear on the island (or the friend runs off to hide). */
 setFavor(f:WorldFavor|null){
  if(f?.friend===this.favor?.friend&&f?.kind===this.favor?.kind)return
  this.favor=f;this.got=0
  for(const it of this.items)if(it.favor){it.o.visible=false;it.gone=1}
  for(const w of this.walkers)if(w.hiding){w.hiding=false;w.to={...w.at}}
  if(!f)return
  if(f.kind==='seek'){const w=this.walkers.find(x=>x.id===f.friend);if(w)this.hide(w);return}
  const spots:Vec[]=[]
  for(let i=0;i<900&&spots.length<f.n;i++){const a=Math.random()*Math.PI*2,r=2+Math.random()*(R-2.6),p={x:Math.cos(a)*r,z:Math.sin(a)*r},far=i<500?3:1.4
   if(this.open(p,.45)&&!onSteps(p)&&!onJetty(p)&&Math.hypot(p.x-this.kono.at.x,p.z-this.kono.at.z)>2&&spots.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>far))spots.push(p)}
  for(const p of spots){const o=this.trinket(f.thing),floor=heightAt(p)+(f.kind==='catch'?.95:.03);o.position.set(p.x,floor,p.z);this.scene.add(o)
   this.items.push({o,x:p.x,z:p.z,kind:f.thing,y:floor,floor,vy:0,gone:0,favor:true,drift:f.kind==='catch'?Math.random()*6+.1:0})}
 }
 /** Which friends would like a hand: they get a "!" over their name. */
 setAsks(ids:string[]){for(const w of this.walkers)w.mark.visible=ids.includes(w.id)}
 /** A friend has heard their thank-you. */
 cheer(id:string){const w=this.walkers.find(x=>x.id===id);if(!w)return;const now=performance.now();w.joy=now;this.joy=now;for(let i=0;i<3;i++)this.heart(w.at.x+(i-1)*.4,w.at.z,i*.18)}
 /** The picture on screen right now, big enough to keep, without the game's markers. */
 photo(){
  const was=this.renderer.getPixelRatio();this.renderer.setPixelRatio(Math.max(2,was));this.resize();const marks=[this.arrow,this.flag,...this.walkers.map(w=>w.mark),this.ring],seen=marks.map(m=>m.visible);for(const m of marks)m.visible=false
  // KONO looks at the camera, eyes open
  const k=this.kono.group.rotation,yaw=k.y;k.y=this.resting?yaw:0;for(const e of this.blinkers[0].eyes)e.scale.y=e.userData.sy as number
  this.sun.shadow.needsUpdate=true;if(this.room)this.room.pose();else this.renderer.render(this.scene,this.camera);k.y=yaw;const el=this.renderer.domElement,c=document.createElement('canvas');c.width=el.width;c.height=el.height;c.getContext('2d')!.drawImage(el,0,0)
  marks.forEach((m,i)=>{m.visible=seen[i]});this.renderer.setPixelRatio(was);this.resize();return c
 }
 /** Closer or further away; 1 is the usual view. */
 zoomBy(f:number){if(this.room){this.room.zoomBy(f);return}this.zoom=Math.min(1.3,Math.max(.55,this.zoom*f))}
 /** Whatever a friend was up to by itself, it stops: awake, and back on dry land. */
 /** The ball, the birds, the wind, and everything that brushes past the plants. */
 private play(now:number,dt:number,first:boolean){
  const k=this.kono,g=this.gait,b=this.ball,still=this.o.still
  if(!first&&dt>0){
   const hard=g.speed
   if(!this.seat&&!this.resting&&b.kick('kono',k.at,k.y,g.vx,g.vz,now)){this.o.onMoment('kick');if(hard>2)g.poke(.35)}
   for(const w of this.walkers){const was=this.pace_.get(w.id)??w.at;if(!w.pastime&&!w.hiding&&b.kick(w.id,w.at,heightAt(w.at),(w.at.x-was.x)/dt,(w.at.z-was.z)/dt,now,.42)){w.joy=now;this.heart(w.at.x,w.at.z)}this.pace_.set(w.id,{...w.at})}
   b.step(dt,{floor:heightAt,sea:p=>!onJetty(p)&&!onBridge(p)&&!ashore(p),solid:(p,r)=>this.solid(p,r)},now)
   if(b.thump>2.2&&now-this.bumped>160){this.bumped=now;this.puff(new THREE.Vector3(b.at.x,b.at.y-b.r*.7,b.at.z),this.o.season==='winter'?0xf4f8ff:0xe9dcc0,b.v.x*.1,b.v.z*.1);if(b.thump>3.4&&Math.hypot(b.at.x-k.at.x,b.at.z-k.at.z)<7)this.o.onMoment('thud')}
  }
  if(this.guestOf){const {k:h,gait}=this.guestOf,want=Math.hypot(k.at.x-h.at.x,k.at.z-h.at.z)<4?Math.atan2(k.at.x-h.at.x,k.at.z-h.at.z):.3;gait.push(dt,0,0,still);gait.face(h,Math.max(-1.1,Math.min(1.1,want)),dt*.5,still);gait.pose(h,{now,dt,still,calm:this.o.calm,ground:heightAt(h.at),jump:0,glad:false})}
  this.sky_?.frame(now,dt)
  this.birds.frame(now,[{...k.at,fast:g.speed>2.6},...this.walkers.filter(w=>!w.pastime).map(w=>({...w.at,fast:false})),{x:b.at.x,z:b.at.z,fast:Math.hypot(b.v.x,b.v.z)>1.5}],still||this.o.calm)
  blow(now,still?0:this.o.calm?.35:1,[{x:k.at.x,z:k.at.z,r:.85},{x:b.at.x,z:b.at.z,r:b.at.y<1.3+b.r*2?.55:0},...this.walkers.filter(w=>!w.hiding).slice(0,5).map(w=>({x:w.at.x,z:w.at.z,r:.7}))])
 }
 /** Little flags from post to post, for a special day. */
 private bunting(){
  const cols=[0xef7f6d,0xffd152,0x7fa8e8,0x8ccf6a,0xf9a3bd],posts=[[-2.4,1.1],[-.5,-1.75],[3.3,-1.3]] as const,flags=new THREE.Group()
  for(let j=0;j<posts.length-1;j++){const [ax,az]=posts[j],[bx,bz]=posts[j+1],y0=j===1?2:2.15,y1=j===0?2:2.15,at=(t:number)=>new THREE.Vector3(ax+(bx-ax)*t,y0+(y1-y0)*t-Math.sin(t*Math.PI)*.42,az+(bz-az)*t),n=9
   const cord=this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length:12},(_,i)=>at(i/11))),24,.014,5),0xfff4dc,{ink:false,shadow:false});flags.add(cord)
   for(let i=0;i<n;i++){const p=at((i+.7)/(n+.4)),sh=new THREE.Shape();sh.moveTo(-.13,0);sh.lineTo(.13,0);sh.lineTo(0,-.3);sh.closePath();const f=this.mesh(new THREE.ExtrudeGeometry(sh,{depth:.012,bevelEnabled:false}),cols[(i+j*2)%5],{ink:.012,shadow:false});f.position.copy(p);f.rotation.y=-Math.atan2(bz-az,bx-ax);f.rotation.x=.12;flags.add(f)}}
  this.add(flags,0,0,0)
 }
 private pace_=new Map<string,Vec>()
 /** What a rolling ball would bump into: how far in it is, and which way is out. */
 private solid(p:Vec,r:number){
  for(const o of [...this.obstacles,...this.living.pieces().filter(q=>q.r>0)]){const dx=p.x-o.x,dz=p.z-o.z,d=Math.hypot(dx,dz)||.01,into=o.r*.92+r-d;if(into>0)return {x:dx/d,z:dz/d,d:into}}
  return null
 }
 private taken(id:string){return this.seat?.id===id||this.walkers.some(w=>w.pastime?.seat===id)}
 /** Off to sit on something nearby that's been built, if there's anything free. */
 private toSeat(w:Walker){
  const free=this.living.pieces().filter(b=>SEATS[b.item]&&!this.taken(b.id)&&!this.walkers.some(q=>q.plan==='seat'&&q.seat===b.id)&&Math.hypot(b.x-w.at.x,b.z-w.at.z)<9),b=free[Math.floor(Math.random()*free.length)];if(!b)return false
  const yaw=b.o.rotation.y,to=[0,.8,-.8,1.6,-1.6,Math.PI].map(a=>({x:b.x+Math.sin(yaw+a)*(b.r+.45),z:b.z+Math.cos(yaw+a)*(b.r+.45)})).find(p=>this.open(p,.1));if(!to)return false
  w.to=to;w.trip=14;w.plan='seat';w.seat=b.id;return true
 }
 private noteTex:THREE.CanvasTexture|null=null
 private tune(x:number,y:number,z:number){
  if(!this.noteTex){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d')!;g.lineJoin=g.lineCap='round';const draw=()=>{g.beginPath();g.ellipse(20,46,9,7,-.4,0,7);g.fill();g.stroke();g.beginPath();g.ellipse(46,41,9,7,-.4,0,7);g.fill();g.stroke();g.beginPath();g.moveTo(28,45);g.lineTo(28,16);g.lineTo(54,11);g.lineTo(54,40);g.stroke()};g.strokeStyle='#fffaf0';g.fillStyle='#fffaf0';g.lineWidth=11;draw();g.strokeStyle=g.fillStyle='#7a5fc0';g.lineWidth=5;draw();this.noteTex=new THREE.CanvasTexture(c);this.noteTex.colorSpace=THREE.SRGBColorSpace}
  this.float(this.noteTex,x,y,z,.42)
 }
 private rouse(w:Walker){
  if(w.pastime&&w.pastime.kind!=='nap'){w.at={...w.pastime.edge};w.to={...w.at};if(w.pastime.seat)this.living.riders.delete(w.pastime.seat)}
  w.pastime=null;w.plan=undefined;if(w.eyes)w.eyes.asleep=false
 }
 private hide(w:Walker){
  this.rouse(w)
  const behind=this.obstacles.filter(o=>o.r>=.45&&o.r<=.85).map(o=>({x:o.x,z:o.z-o.r-.4})).filter(p=>Math.hypot(p.x,p.z)<13&&this.open(p)&&Math.hypot(p.x-w.at.x,p.z-w.at.z)>3&&Math.hypot(p.x-this.kono.at.x,p.z-this.kono.at.z)>3)
  const p=behind[Math.floor(Math.random()*behind.length)]??{x:-w.at.x*.8,z:-w.at.z*.8}
  w.hiding=true;w.at={...p};w.to={...p};w.step=0;w.talkUntil=0;w.body.rotation.y=0
 }
 private found(n:number){this.got+=n;const f=this.favor,done=!!f&&this.got>=f.n,got=this.got;if(done){this.favor=null}this.o.onGot(got)}
 act(){
  if(this.room){this.room.act();return}
  const th=this.thing,now=performance.now(),k=this.kono;if(!th){this.hop();return}
  if(th.kind==='tree'){const t=th.tree;t.shake=now
   // The fruit tumbles down round the foot of the tree, ready to pick up
   t.fruit.forEach((f,i)=>{const a=Math.atan2(k.at.x-t.x,k.at.z-t.z)+(i-1)*.9,d=t.r+.55;let x=t.x+Math.sin(a)*d,z=t.z+Math.cos(a)*d
    if(!this.open({x,z})){x=k.at.x+(i-1)*.45;z=k.at.z+.35}
    const wp=new THREE.Vector3();f.getWorldPosition(wp);t.o.remove(f);f.traverse(c=>{const m=c as THREE.Mesh;if(m.userData.solid){m.material=m.userData.solid as THREE.Material;delete m.userData.solid}else if(m.isMesh)m.visible=true});f.position.set(x,wp.y,z);this.scene.add(f)
    this.items.push({o:f,x,z,kind:t.kind,y:wp.y,floor:heightAt({x,z})+.02,vy:0,gone:0})})
   const had=t.fruit.length;t.fruit=[];this.o.onMoment('shake');const source='tree-'+this.trees.indexOf(t),wood=!this.lifeView?.done.has(source);if(had)this.o.onSay('','KONO shook the tree. '+(t.kind==='peach'?'Peaches':'Apples')+(wood?' and a branch':'')+' fell down!');if(wood)this.o.onLife({kind:'gather',source,item:'wood'})
  }else if(th.kind==='item'){const it=th.item;it.gone=now;this.joy=now;this.o.onMoment('pick')
   if(it.favor)this.found(1)
   else{this.pocket[it.kind]=(this.pocket[it.kind]??0)+1;this.o.onPocket({...this.pocket});this.o.onSay('','KONO picked up '+(it.kind==='apple'?'an ':'a ')+it.kind+'!')}
  }else if(th.kind==='found'){const w=th.w;w.joy=now;this.heart(w.at.x,w.at.z);this.o.onMoment('pick');w.hiding=false
   this.found(1);if(this.favor)window.setTimeout(()=>{if(!this.stopped&&this.favor?.friend===w.id)this.hide(w)},1500)
  }else if(th.kind==='gift'){const w=th.w,f=th.fruit;if(this.pocket[f]){this.pocket[f]--;if(!this.pocket[f])delete this.pocket[f]}else this.o.onLife({kind:'gave',item:f});w.gifted=true;this.o.onLife({kind:'gifted',friend:w.id});w.talkUntil=now+4000;this.face2(w)
   this.o.onPocket({...this.pocket});this.o.onMoment('gift');this.cheer(w.id);this.o.onSay(w.name,GIFT[Math.floor(Math.random()*GIFT.length)].replace('$',((q:string)=>q[0].toUpperCase()+q.slice(1))(aItem(f))))
  }else if(th.kind==='life'){const t=th.t;if(t.kind==='balloon'){this.living.catchBalloon(now);this.joy=now}if(t.kind==='bottle')this.joy=now;if(t.kind==='wild'){this.living.greet(t.wild,now);this.joy=now;const f=this.living.wilds().find(q=>q.wild===t.wild);if(f){k.yaw=Math.atan2(f.x-k.at.x,f.z-k.at.z);this.heart(f.x,f.z)}}if(t.kind==='use')this.use(t.id,t.item);if(t.kind==='bug')this.living.caught(t.bug,now);if(t.kind==='dig'){const at=this.living.patches().find(d=>d.i===t.i);if(at)for(let i=0;i<7;i++)this.puff(new THREE.Vector3(at.x,heightAt(at)+.15,at.z),0xc9a070,Math.sin(i)*1.2,Math.cos(i)*1.2)}this.o.onLife(t)
  }else if(th.kind==='run'){this.startRun()
  }else if(th.kind==='disguise'){this.fun.disguise();this.gait.poke(.4);this.o.onMoment('shake')
  }else if(th.kind==='guest'){const v=this.visitor!;this.goal=null;this.gait.stop();k.yaw=Math.atan2(v.at.x-k.at.x,v.at.z-k.at.z);this.o.onMoment('gift');v.talk(now)
  }else if(th.kind==='dive'){if(now<this.diving)return;this.goal=null;this.gait.stop();this.diving=now+DIVE_MS;this.dove=false;this.o.onMoment('cast')
  }else if(th.kind==='study'){k.yaw=Math.atan2(STUDY.x-k.at.x,STUDY.z-k.at.z);if(this.study.left)this.joy=now;this.o.onLife({kind:'study'})
  }else if(th.kind==='lookout'){this.goal=null;k.yaw=Math.PI;this.gait.stop();this.idle=0;this.gaze=now;this.o.onMoment('gift');this.o.onSay('',this.o.phase==='night'?'KONO looks through the telescope. So many stars… and is that a whale?':'KONO looks through the telescope. Far out, something big comes up for air…')
  }else if(th.kind==='stand'){this.stand()
  }else if(th.kind==='cast'){const pond=th.where==='pond',q=Math.hypot(k.at.x-POND.x,k.at.z-POND.z)||1,to=pond?new THREE.Vector3(POND.x+(k.at.x-POND.x)/q*POND.rx*.3,.08,POND.z+(k.at.z-POND.z)/q*POND.rz*.3):new THREE.Vector3(jx*(R*jr+5.6),-.5,jz*(R*jr+5.6));this.gait.stop();k.yaw=Math.atan2(to.x-k.at.x,to.z-k.at.z);const wait=this.eager?700+Math.random()*1500:2200+Math.random()*3400;this.line={at:now,bite:now+wait,state:'wait',to,where:th.where,nibble:now+wait*.55};this.o.onMoment('cast');this.o.onSay('','KONO cast a line. Wait for the float to dip…')
  }else if(th.kind==='museum'){this.o.onMoment('gift');this.o.onMuseum()
  }else if(th.kind==='host'){const h=this.guestOf!;k.yaw=Math.atan2(h.k.at.x-k.at.x,h.k.at.z-k.at.z);h.gait.wave(now);h.gait.poke(.5);this.heart(h.k.at.x,h.k.at.z);this.o.onHost()
  }else if(th.kind==='home'){this.o.onMoment('gift');this.o.onHome()
  }else if(th.kind==='sail'){this.o.onSail()
  }else if(th.kind==='rest'){this.resting=true;const cold=this.o.season==='winter';k.at={x:REST.x+(cold?0:.05),z:REST.z+(cold?-1.1:.45)};k.yaw=cold?0:.12
   const seats=cold?[[-1.3,.1],[1.3,.1],[.95,-1.1]]:[[-1.45,.5],[1.55,.7],[.1,-1.35]];let any=false
   this.walkers.forEach((w,i)=>{if(w.hiding||!seats[i])return;any=true;this.rouse(w);w.guest=true;w.trip=16;w.talkUntil=0;w.rest=30;w.to={x:REST.x+seats[i][0],z:REST.z+seats[i][1]}})
   this.o.onMoment('gift');this.o.onSay('',(cold?'KONO warms up by the fire with a mug of cocoa.':'KONO pours the tea. Time for a picnic.')+(any?' Here come the others!':''))
  }else if(th.kind==='reel'){const l=this.line;this.line=null
   if(l?.state==='bite'){const c=this.o.fishFor(l.where);this.o.onMoment('catch');this.o.onLife({kind:'met',...c})}
   else{this.o.onMoment('miss');this.o.onSay('','Too soon! Wait until the float dips.')}
  }else{const w=th.w;if(w.pastime?.kind==='nap')this.rouse(w);w.talkUntil=now+5000;if(!w.pastime)w.to={...w.at};w.gifted=false;w.mark.userData.met=true;this.face2(w);this.heart(w.at.x,w.at.z);this.o.onTalk(w.id)}
  this.nearLabel=''
 }
 /** Something KONO built, put to use: seats are sat on until it walks off again. */
 private use(id:string,item:string){
  const b=this.living.thing(id),k=this.kono;if(!b)return
  this.goal=null;this.gait.stop();this.idle=0
  if(SEATS[item]){
   // A friend already there hops down to make room
   for(const w of this.walkers)if(w.pastime?.seat===id)this.rouse(w)
   this.seat={id,item,back:{...k.at}};k.at={x:b.x,z:b.z};k.yaw=b.o.rotation.y;this.living.riders.add(id);return}
  k.yaw=Math.atan2(b.x-k.at.x,b.z-k.at.z);this.joy=performance.now()
 }
 private stand(){const s=this.seat;if(!s)return;this.seat=null;this.living.riders.delete(s.id);this.kono.at={...s.back};this.nearLabel=''}
 /** How high the seat is, swinging with it. */
 private perch(k:World['kono'],now:number){
  const s=this.seat;if(!s)return 0
  const at=this.living.seatAt(s.id,now/1000);if(!at){this.stand();return 0}
  k.at={x:at.x,z:at.z};k.yaw=at.yaw;return at.up
 }
 private face2(w:Walker){w.body.rotation.y=Math.atan2(this.kono.at.x-w.at.x,this.kono.at.z-w.at.z);this.kono.yaw=w.body.rotation.y+Math.PI}
 /** The little things a favor is about. */
 private trinket(kind:string,tint=0xffa44f){
  const g=new THREE.Group(),was=this.inkW;this.inkW=.02
  if(kind==='acorn'){const nut=this.mesh(new THREE.SphereGeometry(.13,14,10),0xc98a4c);nut.scale.y=1.2;nut.position.y=.15;g.add(nut);const cap=this.mesh(new THREE.SphereGeometry(.15,14,8,0,Math.PI*2,0,Math.PI/2),0x8a5a38,{paint:'wood'});cap.scale.y=.75;cap.position.y=.2;g.add(cap);const st=this.mesh(new THREE.CylinderGeometry(.015,.02,.08,6),0x8a5a38);st.position.y=.34;g.add(st);g.rotation.z=.35}
  else if(kind==='feather'){const f=new THREE.Group();this.clump([-1,1].flatMap(sx=>Array.from({length:6},(_,i)=>blade(new THREE.Vector3(0,.05+i*.055,0),new THREE.Vector3(sx*.8,.8,0),new THREE.Vector3(0,.5,1),.17-i*.008,.035))),0x8fb8dc,.014,f);const q=this.mesh(new THREE.CylinderGeometry(.012,.016,.46,6),0xfff4d8);q.position.y=.2;f.add(q);f.rotation.set(-.6,.3,.7);f.position.y=.06;g.add(f)}
  else if(kind==='pebble')for(const [x,z,r,c] of [[0,0,.13,0xa9a3b5],[.17,.07,.09,0xcdbfae],[-.13,.1,.08,0xd8d2cc]] as const){const p=this.mesh(new THREE.SphereGeometry(r,12,8),c,{paint:'plaster'});p.scale.y=.6;p.position.set(x,r*.55,z);g.add(p)}
  else if(kind==='shell')g.add(this.shell(0xffc6d0))
  else if(kind==='snowflake'){const f=new THREE.Group();for(let i=0;i<3;i++){const b=this.mesh(new THREE.CapsuleGeometry(.022,.4,3,6),0xffffff,{glow:.35});b.rotation.z=i*Math.PI/3;f.add(b)}for(let i=0;i<6;i++){const a=i*Math.PI/3+Math.PI/2,b=this.mesh(new THREE.OctahedronGeometry(.055,0),0xcfe6ff,{glow:.35});b.position.set(Math.cos(a)*.2,Math.sin(a)*.2,0);f.add(b)}g.add(f)}
  else{for(const side of [-1,1]){const pivot=new THREE.Group();for(const [x,z,r] of [[.13,.05,.13],[.09,-.1,.09]] as const){const w=this.mesh(new THREE.SphereGeometry(r,12,8),tint,{ink:.014});w.scale.y=.12;w.position.set(side*x,0,-z);pivot.add(w)}pivot.userData.wing=side;g.add(pivot)}const b=this.mesh(new THREE.CapsuleGeometry(.025,.17,3,6),0x6a3f33);b.rotation.x=Math.PI/2;g.add(b)}
  this.inkW=was;return g
 }
 private shell(col:number){
  const sh=new THREE.Group(),cap=this.mesh(new THREE.SphereGeometry(.18,14,8,0,Math.PI*2,0,Math.PI/2),col,{ink:.018});cap.scale.set(1,.5,.9);sh.add(cap)
  for(const a of [-.9,-.45,0,.45,.9]){const rib=this.mesh(new THREE.CapsuleGeometry(.012,.2,3,5),tone(col,.45).getHex(),{ink:false,shadow:false});rib.rotation.set(1.15,0,0);rib.position.set(Math.sin(a)*.09,.075-Math.abs(a)*.025,.06);rib.rotation.z=-a*.6;sh.add(rib)}
  return sh
 }
 private heart(x:number,z:number,wait=0){this.heartAt(x,1.5+heightAt({x,z}),z,wait)}
 dispose(){
  this.room?.dispose()
  this.stopped=true;cancelAnimationFrame(this.raf);window.clearTimeout(this.rest);this.ro.disconnect()
  this.clearAway(this.scene)
  this.renderer.dispose()
 }

 /** One soft (smooth-shaded) material per colour, bent with the world. */
 private fadedOf(m:THREE.MeshToonMaterial){
  const key='fade:'+m.uuid;let f=this.mats.get(key);if(!f){const c=m.clone();c.transparent=true;c.opacity=.32;c.depthWrite=false;bend(c);f=c;this.mats.set(key,f)}return f
 }
 private add(obj:THREE.Object3D,x:number,y:number,z:number){obj.position.set(x,y,z);this.scene.add(obj);return obj}

 private build(){
  const {phase,season}=this.o,winter=season==='winter',autumn=season==='autumn',spring=season==='spring',sky=SKY[phase],s=this.scene,night=phase==='night'
  this.sky=skyPainting(sky.top,sky.low,phase);s.background=this.sky
  s.fog=new THREE.Fog(sky.fog,36,80)
  s.add(new THREE.HemisphereLight(winter?0xeaf2ff:0xe2f2ff,winter?0xc8d2e8:0xb7d69a,sky.hemi))
  const sun=new THREE.DirectionalLight(sky.sun,sky.sunI)
  sun.position.set(phase==='morning'?-14:phase==='evening'?15:7,24,14);sun.castShadow=true
  const big=Math.min(window.innerWidth,window.innerHeight)>700
  sun.shadow.mapSize.set(big?2048:1024,big?2048:1024);Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:60});sun.shadow.bias=-.0012;sun.shadow.normalBias=.06;sun.shadow.radius=2
  s.add(sun);sun.shadow.autoUpdate=false;this.sun=sun;this.sunAt=sun.position.clone()
  const rnd=(()=>{let v=11;return ()=>{v=(v*16807)%2147483647;return v/2147483647}})()

  // ── The land: rounded cliffs, a beach, a raised terrace at the back, stepping stones up the middle
  const cliff=winter?0xc2a596:0xd2a176,sand=winter?0xefe9e4:0xf6dfae
  const small=!big,grass=bend(new THREE.MeshToonMaterial({map:ground(36,season,PATHS.map(p=>p.map(q=>[q[0],q[1]] as const)),small),gradientMap:TOON}))
  const shape=(pts:Vec[])=>new THREE.Shape(pts.map(p=>new THREE.Vector2(p.x,-p.z)))
  const slab=(pts:Vec[],depth:number,y:number,topMat:THREE.Material,side:THREE.Material,bevel:number,c:Vec,turns:number,tall:number)=>{
   const geo=new THREE.ExtrudeGeometry(shape(pts),{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:5,curveSegments:1})
   geo.rotateX(-Math.PI/2)
   // Wrap the painted stone round the sides as one band
   const pos=geo.attributes.position,uv=geo.attributes.uv,from=geo.groups[1].start
   for(let i=from;i<pos.count;i+=3){const us=[0,1,2].map(j=>Math.atan2(pos.getZ(i+j)-c.z,pos.getX(i+j)-c.x)/(Math.PI*2)),hi=Math.max(...us)
    us.forEach((u,j)=>uv.setXY(i+j,(hi-u>.5?u+1:u)*turns,pos.getY(i+j)/tall))}
   // The flat top is its own finely divided sheet: the world's curve moves corners, so a few big triangles would sag
   geo.clearGroups();for(const k of ['position','normal','uv']){const a=geo.attributes[k];geo.setAttribute(k,new THREE.BufferAttribute((a.array as Float32Array).slice(from*a.itemSize),a.itemSize))}
   const m=new THREE.Mesh(geo,side);m.position.y=y-depth-bevel;m.receiveShadow=true;m.castShadow=true;s.add(m)
   const lip=topMat===grass?[[.38,.05],[.7,.23]]:[],RINGS=14+lip.length,n=pts.length,v:number[]=[],t:number[]=[],idx:number[]=[]
   for(let j=0;j<=RINGS;j++)for(const p of pts){const f=Math.min(1,j/14),[out,drop]=j>14?lip[j-15]:[0,0],len=Math.hypot(p.x-c.x,p.z-c.z),x=c.x+(p.x-c.x)*(f+out*bevel/len),z=c.z+(p.z-c.z)*(f+out*bevel/len);v.push(x,y-drop*bevel+(out?.02:0),z);t.push(x,-z)}
   for(let j=0;j<RINGS;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n;idx.push(a,b,b+n,a,b+n,a+n)}
   const top=new THREE.BufferGeometry();top.setAttribute('position',new THREE.Float32BufferAttribute(v,3));top.setAttribute('uv',new THREE.Float32BufferAttribute(t,2));top.setIndex(idx.reverse());top.computeVertexNormals()
   if(top.attributes.normal.getY(n*3)<0){top.setIndex(idx.reverse());top.computeVertexNormals()}
   for(let i=0;i<n;i++)top.attributes.normal.setXYZ(i,0,1,0)
   const sheet=new THREE.Mesh(top,topMat);sheet.receiveShadow=true;s.add(sheet)
  }
  const stoneWall=this.soft(cliff,{paint:'stone'}),beach=this.soft(sand,{paint:'plaster'}),O={x:0,z:0},round=(q:number)=>Array.from({length:48},(_,i)=>{const a=i/48*Math.PI*2;return {x:ISLET.x+Math.cos(a)*q,z:ISLET.z+Math.sin(a)*q}})
  slab(ring(R+BEACH),.6,-.42,beach,beach,.5,O,14,3)
  slab(ring(R),2.0,0,grass,stoneWall,.55,O,12,1.7)
  slab(round(ISLET.r+ISLET.beach),.6,-.42,beach,beach,.5,ISLET,5,3);slab(round(ISLET.r),2.0,0,grass,stoneWall,.55,ISLET,4,1.7)
  slab(PLATEAU,1.0,PLATEAU_TOP,grass,stoneWall,.38,PLATEAU_C,7,1.75)
  const turf=autumn?[0xa3913f,0xc3ae55,0xe0cd78]:spring?[0x82b358,0xa6d068,0xcbe585]:[0x86a84a,0xa9c65c,0xc9da74]
  // Grass (or a lip of snow) spills over every edge
  const spill=(pts:Vec[],c:Vec,out:number,y:number,every:number)=>{
   const dark:THREE.BufferGeometry[]=[],mid:THREE.BufferGeometry[]=[],light:THREE.BufferGeometry[]=[]
   pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length],n=Math.max(1,Math.round(Math.hypot(q.x-p.x,q.z-p.z)/every))
    for(let j=0;j<n;j++){const x=p.x+(q.x-p.x)*j/n,z=p.z+(q.z-p.z)*j/n,o=new THREE.Vector3(x-c.x,0,z-c.z).normalize(),side=new THREE.Vector3(-o.z,0,o.x)
     if(winter){if(j%2)continue;light.push(new THREE.SphereGeometry(1,8,6).scale(.24+rnd()*.12,.13+rnd()*.06,.24+rnd()*.1).translate(x+o.x*out*.72,y-.12,z+o.z*out*.72));continue}
     for(const [list,back,len] of [[dark,out*.96,.4],[mid,out*.72,.34],[light,out*.4,.26]] as const)
      list.push(blade(new THREE.Vector3(x+o.x*back,y-(list===dark?.2:list===mid?.09:.0),z+o.z*back),o.clone().multiplyScalar(list===light?1.1:.7).add(new THREE.Vector3(0,list===light?.25:-1,0)).addScaledVector(side,(rnd()-.5)*.9),new THREE.Vector3(o.x*.4,1,o.z*.4),len*(.7+rnd()*.7),.075+rnd()*.04))}})
   this.clump(dark,turf[0],.02);this.clump(mid,turf[1],false);this.clump(light,winter?0xfbfcff:turf[2],winter?.03:false)
  }
  spill(ring(R),O,.55,0,small?.2:.15);spill(round(ISLET.r),ISLET,.55,0,small?.2:.15);spill(PLATEAU.filter(p=>p.z<-4.4||Math.abs(p.x-STEPS.x)>.9),PLATEAU_C,.38,PLATEAU_TOP,small?.2:.14)
  // Wooden steps up to the terrace
  for(let i=0;i<5;i++){const h=PLATEAU_TOP/5*(i+1),deep=(STEPS.low-STEPS.high)/5,st=this.mesh(new RoundedBoxGeometry(STEPS.half*2,h+.1,deep+.1,2,.05),i%2?0xc98f58:0xdba56c,{paint:'wood',ink:.03});this.add(st,STEPS.x,h/2-.06,STEPS.low-deep*(i+.5))
   const edge=this.mesh(new RoundedBoxGeometry(STEPS.half*2+.08,.07,.09,2,.03),0xf0c48a,{ink:.024});this.add(edge,STEPS.x,h-.01,STEPS.low-deep*i+.05)
   if(winter){const sn=this.mesh(new RoundedBoxGeometry(STEPS.half*2-.2,.07,deep-.08,2,.03),0xfbfcff,{ink:false});this.add(sn,STEPS.x,h+.01,STEPS.low-deep*(i+.5)-.02)}}
  for(const sx of [-1,1])for(const [z,y] of [[STEPS.low-.05,0],[STEPS.high+.05,PLATEAU_TOP]] as const){const p=this.mesh(new THREE.CylinderGeometry(.075,.09,.75,8),0xb9814f,{paint:'wood',ink:.025});this.add(p,STEPS.x+sx*(STEPS.half+.1),y+.32,z)}

  // ── The sea, with a soft shallows colour and a gentle surf line
  this.water=new THREE.ShaderMaterial({
   uniforms:{uTime:{value:0},uBend:bendUniform,uDeep:{value:new THREE.Color(night?0x1d3a70:phase==='evening'?0x5f7fc0:0x4a9fdb)},uShallow:{value:new THREE.Color(night?0x35679a:phase==='evening'?0xb3bcd4:0x8fdce0)},uFog:{value:new THREE.Color(sky.fog)},uR:{value:R+BEACH},uIslet:{value:new THREE.Vector3(ISLET.x,ISLET.z,ISLET.r+ISLET.beach)}},
   vertexShader:`uniform float uTime;uniform vec3 uBend;varying vec3 vW;
    void main(){vec4 wp=modelMatrix*vec4(position,1.);wp.y+=sin(wp.x*.3+uTime*.8)*.04+cos(wp.z*.35+uTime*.6)*.04;
     vW=wp.xyz;float dz=wp.z-uBend.y,dx=(wp.x-uBend.x)*.35;wp.y-=(dz*dz+dx*dx)*uBend.z;gl_Position=projectionMatrix*viewMatrix*wp;}`,
   fragmentShader:`uniform float uTime,uR;uniform vec3 uDeep,uShallow,uFog,uBend,uIslet;varying vec3 vW;
    float isl(float a){return uR*(1.+.06*sin(3.*a+.6)+.04*sin(5.*a+2.1)+.02*sin(9.*a+.3));}
    void main(){float a=atan(vW.z,vW.x),d=length(vW.xz)-isl(a);
     vec2 off=vW.xz-uIslet.xy;float d2=length(off)-uIslet.z,meet=smoothstep(.1,1.1,abs(d-d2)),sm=max(0.,1.-abs(d-d2)/5.);if(d2<d){d=d2;a=atan(off.y,off.x);}float ds=d-sm*sm*1.25;
     float band=smoothstep(2.4,2.6,ds+.2*sin(vW.x*.5+vW.z*.4+uTime*.5))*.5+smoothstep(6.4,6.7,ds)*.5;
     vec3 col=mix(uShallow,uDeep,band);
     float r1=abs(d-.35-.16*sin(uTime*1.2+a*7.)),r2=abs(d-1.5-.22*sin(uTime*.9+a*5.));
     float surf=(1.-smoothstep(.12,.17,r1))+(1.-smoothstep(.05,.09,r2))*.55*meet;
     // Brush-drawn ripples: a short curved stroke here and there, drifting and fading
     vec2 q=vW.xz*vec2(.42,.95)+vec2(uTime*.05,0.),cell=floor(q),f=fract(q)-.5;float h=fract(sin(dot(cell,vec2(12.98,78.23)))*43758.5);
     f+=vec2(h-.5,fract(h*7.)-.5)*.4;float glint=(1.-smoothstep(.03,.06,abs(f.y+f.x*f.x*1.1)))*(1.-smoothstep(.16,.26,abs(f.x)))*step(.45,h)*(.32+.25*sin(uTime+h*30.))*smoothstep(1.6,2.6,d);
     col*=1.+.05*sin(vW.x*.7+sin(vW.z*.9)*1.6)*sin(vW.z*1.1+sin(vW.x*.5));
     col=mix(col,vec3(1.),clamp(surf+glint,0.,1.));
     float far=smoothstep(30.,74.,length(vW.xz-vec2(uBend.x,uBend.y)));gl_FragColor=vec4(mix(col,uFog,far),1.);
     #include <colorspace_fragment>
    }`,
  })
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(170,170,90,90),this.water);sea.rotation.x=-Math.PI/2;sea.position.y=-.55;s.add(sea)

  // ── Trees
  const snowCap=(r:number)=>this.mesh(new THREE.SphereGeometry(r,20,12,0,Math.PI*2,0,Math.PI*.42),0xfbfcff)
  const bark=0xa87048
  /** Leaves laid over the canopy's puffs like brush dabs: deeper below, sunny (or snowy) on top */
  const foliage=(t:THREE.Object3D,puffs:readonly (readonly number[])[],size:number,leaf:number)=>{
   const lists=[-.24,0,.34].map(()=>[] as THREE.BufferGeometry[]),snow:THREE.BufferGeometry[]=[],mid=new THREE.Vector3(0,puffs[0][1]*size,0)
   for(const [dx,dy,dz,r] of puffs){const c=new THREE.Vector3(dx,dy,dz).multiplyScalar(size)
    for(const d of around(Math.round((small?95:150)*r))){const p=c.clone().addScaledVector(d,r*size*.95)
     if(puffs.some(q=>q[0]!==dx&&p.distanceTo(new THREE.Vector3(q[0],q[1],q[2]).multiplyScalar(size))<q[3]*size*.86))continue
     const up=p.clone().sub(mid).normalize().lerp(d,.45),dir=d.clone().multiplyScalar(.5).add(new THREE.Vector3((rnd()-.5)*1.1,-.75,(rnd()-.5)*1.1)),lit=up.y*.8+up.z*.25+(rnd()-.5)*.5
     const b=blade(p,dir,up,(.24+rnd()*.12)*size,(.085+rnd()*.03)*size)
     if(winter&&up.y>.2+rnd()*.25)snow.push(b);else lists[lit>.42?2:lit>-.05?1:0].push(b)}}
   lists.forEach((l,i)=>this.clump(l,tone(leaf,[-.24,0,.34][i]).getHex(),i===2?false:.018,t));this.clump(snow,0xfbfcff,.018,t)
  }
  const roundTree=(x:number,z:number,y:number,size:number,leaf:number,kind:'apple'|'peach'='apple')=>{
   const t=new THREE.Group()
   const trunk=this.mesh(new THREE.CylinderGeometry(.15*size,.27*size,1.15*size,12),bark,{paint:'wood'});trunk.position.y=.55*size;t.add(trunk)
   for(const a of [.4,2.4,4.6]){const root=this.mesh(new THREE.SphereGeometry(.13*size,10,8),bark,{paint:'wood'});root.scale.set(1.5,.7,1);root.rotation.y=-a;root.position.set(Math.cos(a)*.24*size,.05,Math.sin(a)*.24*size);t.add(root)}
   const puffs=[[0,1.55,0,.8],[-.5,1.27,.15,.56],[.53,1.32,-.1,.58],[.06,2.02,.05,.55]] as const
   for(const [dx,dy,dz,r] of puffs){const b=this.mesh(new THREE.IcosahedronGeometry(r*size*.97,3),tone(leaf,-.2).getHex(),{paint:'leaf'});b.position.set(dx*size,dy*size,dz*size);t.add(b)}
   foliage(t,puffs,size,leaf)
   this.add(t,x,y,z);this.sway.push({o:t,p:x*1.7+z});this.obstacles.push({x,z,r:.55*size})
   // Fruit on the trees (not in winter): shake a tree to bring it down
   {const fruit:THREE.Group[]=[]
    if(!winter)for(const [fx,fy,fz] of [[-.45,1.12,.76],[.42,1.36,.78],[.05,1.82,.72]] as const){const f=new THREE.Group()
     const ball=this.mesh(new THREE.SphereGeometry(.15,16,12),kind==='peach'?0xf7a57c:0xe2574c,{ink:.02});ball.position.y=.15;f.add(ball)
     const shine=this.mesh(new THREE.SphereGeometry(.035,8,6),0xfff4d8,{shadow:false});shine.position.set(-.06,.21,.12);f.add(shine)
     const leafy=this.mesh(new THREE.SphereGeometry(.06,8,6),0x7da446,{ink:.012});leafy.scale.set(1.6,.5,.8);leafy.position.set(.06,.31,0);f.add(leafy)
     f.position.set(fx*size,fy*size-.15,fz*size);t.add(f);fruit.push(f)}
    this.trees.push({x,z,r:.55*size,o:t,fruit,kind,shake:0})}
  }
  const pine=(x:number,z:number,y:number,size:number)=>{
   const t=new THREE.Group(),needle=0x5c9a5e
   const trunk=this.mesh(new THREE.CylinderGeometry(.14*size,.2*size,.6*size,10),bark,{paint:'wood'});trunk.position.y=.3*size;t.add(trunk)
   const lists=[-.24,0,.26].map(()=>[] as THREE.BufferGeometry[]),snow:THREE.BufferGeometry[]=[]
   for(const [r,h,yy] of [[1,1.3,.95],[.78,1.1,1.6],[.54,.9,2.2]] as const){
    const cone=this.mesh(new THREE.ConeGeometry(r*size*.86,h*size*.96,16),tone(needle,-.22).getHex(),{paint:'leaf'});cone.position.y=yy*size;t.add(cone)
    // Boughs in rows down each tier, the lowest hanging free
    for(let row=0;row<4;row++){const f=.3+row*.22,rr=r*size*.86*f,yr=(yy+h*.48-h*.96*f)*size,n=Math.max(5,Math.round(rr*(small?15:21)))
     for(let i=0;i<n;i++){const a=(i+(row%2)*.5+rnd()*.3)/n*Math.PI*2,o=new THREE.Vector3(Math.cos(a),0,Math.sin(a)),up=o.clone().setY(.75)
      const b=blade(new THREE.Vector3(o.x*rr,yr,o.z*rr),o.clone().setY(-.85),up,(.3+rnd()*.1)*size,(.1+rnd()*.03)*size)
      if(winter&&row<3&&rnd()<.62-row*.13)snow.push(b);else lists[row===3?0:rnd()<.45?2:1].push(b)}}
   }
   lists.forEach((l,i)=>this.clump(l,tone(needle,[-.24,0,.26][i]).getHex(),i===2?false:.018,t));this.clump(snow,0xfbfcff,.018,t)
   if(winter&&y){const baubles=[0xe2574c,0xf2c14e,0x7fb0e0]
    for(let i=0;i<14;i++){const lv=[[.95,.6],[.74,1.3],[.5,1.98]][i%3],a=i*2.4;const b=this.mesh(new THREE.SphereGeometry(.085*size,12,8),baubles[i%3],{ink:.016,glow:sky.glow*.5});b.position.set(Math.cos(a)*lv[0]*size,lv[1]*size,Math.sin(a)*lv[0]*size);t.add(b)}
    const pts=new THREE.Shape();for(let i=0;i<10;i++){const a=i/10*Math.PI*2+Math.PI/2,q=(i%2?.13:.29)*size;if(i)pts.lineTo(Math.cos(a)*q,Math.sin(a)*q);else pts.moveTo(Math.cos(a)*q,Math.sin(a)*q)}
    const star=this.mesh(new THREE.ExtrudeGeometry(pts,{depth:.08,bevelEnabled:true,bevelSize:.03,bevelThickness:.03,bevelSegments:2}),0xffd15a,{glow:.35,ink:.022});star.position.set(0,2.92*size,-.04);t.add(star)}
   this.add(t,x,y,z);this.sway.push({o:t,p:x*1.3-z});this.obstacles.push({x,z,r:.7*size});this.trees.push({x,z,r:.7*size,o:t,fruit:[],kind:'',shake:0})
  }
  const green=winter?0x86a86a:autumn?0xe0a03f:spring?0xa6cf5c:0x9cbf4f,pink=winter?0x86a86a:autumn?0xcf6a45:0xf4a9b8,gold=autumn?0xe8c04f:spring?0xf9c6d0:green
  roundTree(-7.6,-1.6,0,1.05,green);roundTree(-8.4,3.4,0,.95,gold);roundTree(8.6,3.6,0,1,pink,'peach')
  roundTree(-7.7,6.3,0,.9,autumn?pink:green);roundTree(6.4,6.9,0,.85,pink,'peach')
  roundTree(-3.6,-7.9,PLATEAU_TOP,1,pink,'peach');roundTree(2.6,-7.6,PLATEAU_TOP,.95,autumn?gold:green)
  pine(-.5,-6.6,PLATEAU_TOP,1.15);pine(-6.2,-4.8,0,1);pine(8.8,-.6,0,.9)
  // Further out (added at the end: a tree is remembered by its place in line)
  pine(-12.1,-4.9,0,1.1);pine(-10.9,-7.6,0,1.25);pine(-8.3,-9.4,0,1.05);pine(-11.9,-2.2,0,.9);pine(-5.4,-12.1,0,1.2);pine(-1.6,-12.7,0,1.05);pine(2.4,-12.2,0,1.25);pine(6.4,-10.6,0,1.1)
  roundTree(OAK.x,OAK.z,0,1.9,autumn?0xd98a3c:green)
  roundTree(10.7,4.4,0,.95,pink,'peach');roundTree(13,4.7,0,.9,gold);roundTree(9.3,10.2,0,.95,green);roundTree(12.5,8,0,.95,pink,'peach');roundTree(11.4,-5.8,0,1,green);roundTree(ISLET.x+1.7,ISLET.z+2.5,0,.8,gold)

  // ── The cottage: stone footing, timbered walls, an arched door and a deep thatched roof (snowed over in winter)
  const house=new THREE.Group(),glow=sky.glow,beam=0xa86f42,put=(m:THREE.Object3D,x:number,y:number,z:number,rz=0)=>{m.position.set(x,y,z);m.rotation.z=rz;house.add(m);return m}
  const W=1.2,EAVE=1.35,PEAK=2.55,D=1.15,gable=new THREE.Shape([new THREE.Vector2(-W,0),new THREE.Vector2(W,0),new THREE.Vector2(W,EAVE),new THREE.Vector2(0,PEAK),new THREE.Vector2(-W,EAVE)])
  const wallGeo=new THREE.ExtrudeGeometry(gable,{depth:D*2,bevelEnabled:false});{const uv=wallGeo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.4,uv.getY(i)*.4)}
  put(this.mesh(wallGeo,0xf7e3c4,{paint:'plaster'}),0,0,-D)
  put(this.mesh(new RoundedBoxGeometry(W*2+.22,.34,D*2+.22,2,.08),0xb9a48f,{paint:'stone'}),0,.12,0)
  const timber=(w:number,h:number,x:number,y:number,z:number,rz=0)=>put(this.mesh(new RoundedBoxGeometry(w,h,.12,2,.03),beam,{paint:'wood',ink:.022}),x,y,z,rz)
  for(const sx of [-1,1])timber(.16,EAVE,sx*(W-.04),EAVE/2+.1,D+.02)
  timber(W*2,.14,0,EAVE+.06,D+.02);timber(.13,.8,0,EAVE+.5,D+.02)
  // Door: arched planks in a timber frame, with a round knob and a step
  const arch=(w:number,h:number)=>{const a=new THREE.Shape();a.moveTo(-w,0);a.lineTo(-w,h);a.absarc(0,h,w,Math.PI,0,true);a.lineTo(w,0);a.closePath();return a}
  const thick=(sh:THREE.Shape,depth:number)=>{const g=new THREE.ExtrudeGeometry(sh,{depth,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2,curveSegments:14});return g}
  put(this.mesh(thick(arch(.4,.72),.06),beam,{paint:'wood',ink:.022}),-.42,.1,D)
  put(this.mesh(thick(arch(.31,.7),.06),0xc98a4c,{paint:'wood',ink:.016}),-.42,.1,D+.06)
  for(const dx of [-.1,.1])put(this.mesh(new THREE.BoxGeometry(.018,.84,.02),0x7a4130,{ink:false,shadow:false}),-.42+dx,.55,D+.15)
  put(this.mesh(new THREE.SphereGeometry(.05,10,8),0xf2c14e,{ink:.014}),-.22,.55,D+.18)
  put(this.mesh(new RoundedBoxGeometry(1.05,.16,.5,2,.05),0xd7a067,{paint:'wood',ink:.025}),-.42,.06,D+.36)
  // Window: four panes that glow after dusk, with a planter underneath
  put(this.mesh(new RoundedBoxGeometry(.66,.66,.1,2,.03),beam,{paint:'wood',ink:.02}),.55,.84,D+.02)
  for(const px of [-1,1])for(const py of [-1,1])put(this.mesh(new THREE.BoxGeometry(.23,.23,.04),glow?0xffd98a:0x9fd0e6,{glow:glow*.9,ink:false}),.55+px*.135,.84+py*.135,D+.08)
  put(this.mesh(new RoundedBoxGeometry(.78,.18,.22,2,.04),0xc07b4a,{paint:'wood',ink:.02}),.55,.44,D+.14)
  for(let i=0;i<6;i++)put(this.mesh(new THREE.SphereGeometry(.085,10,8),winter?0xfbfcff:[0xf08a94,0xffd982,0xfff3e0][i%3],{ink:.014}),.24+i*.125,.58+(i%2)*.05,D+.17)
  // Roof: two thick slopes of thatch, shaggy at the eaves, tied along the ridge
  const slope=Math.atan2(PEAK-EAVE,W),long=Math.hypot(PEAK-EAVE,W)+.55,straw=0xe2b04f
  for(const sx of [-1,1]){
   const side=new THREE.Group();side.position.set(0,PEAK+.12,0);side.rotation.z=-sx*slope;house.add(side)
   const roofGeo=new RoundedBoxGeometry(long,.26,D*2+.7,3,.12);{const uv=roofGeo.attributes.uv,pos=roofGeo.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,pos.getZ(i)*.55,-sx*pos.getX(i)*.42)}
   const th=this.mesh(roofGeo,straw,{paint:'thatch'});th.position.set(sx*long/2,0,0);side.add(th)
   const fringe:THREE.BufferGeometry[]=[],ends:THREE.BufferGeometry[]=[]
   for(let i=0;i<30;i++)fringe.push(blade(new THREE.Vector3(sx*(long-.1),-.02,-D-.3+i*(D*2+.6)/29),new THREE.Vector3(sx*1,-.35+rnd()*.3,(rnd()-.5)*.5),new THREE.Vector3(0,1,.2),.24+rnd()*.14,.07))
   for(const ez of [-1,1])for(let i=0;i<20;i++)ends.push(blade(new THREE.Vector3(sx*(.05+i*(long-.1)/19),-.02,ez*(D+.27)),new THREE.Vector3(sx*.7,-.5+rnd()*.3,ez*.9),new THREE.Vector3(0,1,.5*ez),.18+rnd()*.12,.065))
   this.clump(fringe,tone(straw,-.12).getHex(),.018,side);this.clump(ends,tone(straw,.12).getHex(),.018,side)
   if(winter){const sn=this.mesh(new RoundedBoxGeometry(long-.12,.17,D*2+.5,3,.08),0xfbfcff,{ink:.03});sn.position.set(sx*(long/2-.08),.16,0);side.add(sn)
    for(let i=0;i<7;i++){const lip=this.mesh(new THREE.SphereGeometry(.17+rnd()*.07,12,8),0xfbfcff,{ink:.02});lip.scale.y=.6;lip.position.set(sx*(long-.18),.13,-D-.1+i*(D*2+.2)/6);side.add(lip)}}
  }
  const ridge=this.mesh(new THREE.CapsuleGeometry(.17,D*2+.36,6,14),winter?0xfbfcff:straw,winter?{}:{paint:'thatch'});ridge.rotation.x=Math.PI/2;put(ridge,0,PEAK+.27,0)
  if(!winter)for(const rz of [-.95,0,.95])put(this.mesh(new THREE.TorusGeometry(.18,.035,8,18),0x9a6a3a,{ink:.014}),0,PEAK+.27,rz)
  put(this.mesh(new RoundedBoxGeometry(.4,1,.4,2,.05),0xb9a48f,{paint:'stone'}),.72,2.5,-.5)
  put(this.mesh(new RoundedBoxGeometry(.5,.14,.5,2,.05),winter?0xfbfcff:0x9a7f6b),.72,3.03,-.5)
  house.rotation.y=-.35;house.scale.setScalar(1.08);this.add(house,5.6,0,-3.2);this.obstacles.push({x:5.6,z:-3.2,r:1.9})
  if(!this.o.still)for(let i=0;i<4;i++){const p=new THREE.Mesh(new THREE.IcosahedronGeometry(.17,2),bend(new THREE.MeshBasicMaterial({color:night?0x9aa2cf:0xfffaf0,transparent:true,depthWrite:false})));p.userData.p=i/4;s.add(p);this.smoke.push(p)}
  if(glow){const lamp=new THREE.PointLight(0xffc477,1.6*glow,6,1.6);lamp.position.set(5.2,1.2,-1.4);s.add(lamp)}
  // ── The pond, ringed with stones; lily pads in summer, ice in winter
  const pool=this.mesh(new THREE.CylinderGeometry(1,1,.05,40).rotateY(Math.PI/2),winter?0xc6e2f2:night?0x3b6796:0x6fb8d6,{paint:'plaster',ink:false,shadow:false});pool.scale.set(POND.rx,1,POND.rz);this.add(pool,POND.x,.03,POND.z)
  for(let i=0;i<17;i++){const a=i/17*Math.PI*2+rnd()*.12,q=.17+rnd()*.13,m=this.mesh(new THREE.IcosahedronGeometry(q,1),winter?0xbdb4b8:0xc3a98f,{paint:'plaster',ink:.025});m.scale.set(1.2,.8,1);m.rotation.y=rnd()*3;this.add(m,POND.x+Math.cos(a)*POND.rx,.07,POND.z+Math.sin(a)*POND.rz)
   if(winter){const cap=snowCap(q*1.06);cap.scale.set(1.15,.75,1);this.add(cap,m.position.x,.1,m.position.z)}}
  for(const [px,pz,q] of [[-.7,.15,.26],[.35,-.45,.2],[.75,.4,.23]] as const){if(winter)break
   const pad=this.mesh(new THREE.CylinderGeometry(q,q,.03,20,1,false,.4,Math.PI*2-.7),0x8fb551,{ink:.014,shadow:false});this.add(pad,POND.x+px,.08,POND.z+pz)
   if(px<0){const petals:THREE.BufferGeometry[]=[];for(let i=0;i<8;i++){const a=i/8*Math.PI*2;petals.push(blade(new THREE.Vector3(0,0,0),new THREE.Vector3(Math.cos(a),.8,Math.sin(a)),new THREE.Vector3(Math.cos(a)*.4,1,Math.sin(a)*.4),.17,.05))}const lily=new THREE.Group();this.clump(petals,0xffd3dc,.012,lily);this.add(lily,POND.x+px,.1,POND.z+pz)}}
  if(winter)for(let i=0;i<4;i++){const st=this.mesh(new THREE.TorusGeometry(.3+i*.13,.008,4,24,1.2),0xffffff,{ink:false,shadow:false});st.rotation.x=-Math.PI/2;st.rotation.z=i*1.7;this.add(st,POND.x-.2+i*.15,.065,POND.z)}
  this.obstacles.push({x:POND.x-.65,z:POND.z,r:1.45},{x:POND.x+.65,z:POND.z,r:1.45})
  // Mailbox
  const mb=new THREE.Group(),post=this.mesh(new THREE.CylinderGeometry(.06,.07,.9,8),0xa86f42,{paint:'wood'});post.position.y=.45;mb.add(post)
  const box=this.mesh(new THREE.CapsuleGeometry(.2,.32,4,12),0xe86a5a);box.rotation.z=Math.PI/2;box.position.y=.98;mb.add(box)
  const flag=this.mesh(new THREE.BoxGeometry(.04,.22,.1),0xffd36a);flag.position.set(.2,1.12,.12);mb.add(flag)
  this.add(mb,8.0,0,-1.2);this.obstacles.push({x:8,z:-1.2,r:.4})
  // Fence along the left shore
  for(let i=0;i<7;i++){const a=2.55+i*.13,r=R-1.6,x=Math.cos(a)*r,z=Math.sin(a)*r
   const p=this.mesh(new THREE.CylinderGeometry(.07,.08,.7,8),0xc98f5c,{paint:'wood',ink:.026});this.add(p,x,.35,z);this.obstacles.push({x,z,r:.25})
   if(i<6){const a2=a+.13,x2=Math.cos(a2)*r,z2=Math.sin(a2)*r,len=Math.hypot(x2-x,z2-z)
    for(const y of [.28,.55]){const rail=this.mesh(new THREE.BoxGeometry(len,.06,.05),0xd9a56c,{paint:'wood',ink:.02});rail.position.set((x+x2)/2,y,(z+z2)/2);rail.rotation.y=-Math.atan2(z2-z,x2-x);s.add(rail)}}}
  // Lamp posts that light up after dusk
  for(const [x,z] of [[-2.4,1.1],[1.3,4.6],[3.3,-1.3],[14.6,.6],[-8.1,2],[4.1,8]] as const){
   const lp=new THREE.Group(),pole=this.mesh(new THREE.CylinderGeometry(.06,.08,1.4,10),0x9a6540,{paint:'wood',ink:.026});pole.position.y=.7;lp.add(pole)
   const part=(g:THREE.BufferGeometry,c:number,y:number,o:{glow?:number;ink?:number}={})=>{const m=this.mesh(g,c,{ink:.022,...o});m.position.y=y;lp.add(m)}
   part(new THREE.CylinderGeometry(.19,.14,.07,12),0x8a5638,1.36);part(new THREE.CylinderGeometry(.15,.15,.3,12),0xffdf94,1.54,{glow:.25+glow*.9})
   for(let i=0;i<4;i++){const a=i*Math.PI/2+.78,m=this.mesh(new THREE.BoxGeometry(.03,.32,.03),0x8a5638,{ink:false});m.position.set(Math.cos(a)*.155,1.54,Math.sin(a)*.155);lp.add(m)}
   part(new THREE.ConeGeometry(.25,.17,12),winter?0xfbfcff:0xb06a44,1.78);part(new THREE.SphereGeometry(.045,8,6),0x8a5638,1.89)
   this.add(lp,x,0,z);this.obstacles.push({x,z,r:.25})
   if(glow&&(x!==4.1||big)){const l=new THREE.PointLight(0xffd08a,1.1*glow,4.5,1.8);l.position.set(x,1.5,z);s.add(l)}
  }
  // Rocks, faceted, round the shore and a few inland
  const stone=winter?0xbdb4b8:0xc3a083
  for(let i=0;i<28;i++){const a=rnd()*Math.PI*2,r=islandR(a,R+BEACH*.95),size=.3+rnd()*.42;if(Math.abs(a-JETTY.a)<.22||Math.abs(Math.atan2(Math.sin(a-BRIDGE.a),Math.cos(a-BRIDGE.a)))<.12||Math.hypot(Math.cos(a)*r-SUN.x,Math.sin(a)*r-SUN.z)<3)continue
   const m=this.mesh(new THREE.IcosahedronGeometry(size,1),stone,{paint:'plaster',ink:.032});m.position.set(Math.cos(a)*r,-.3,Math.sin(a)*r);m.rotation.set(rnd()*3,rnd()*3,rnd()*3);m.scale.y=.8;s.add(m);this.obstacles.push({x:m.position.x,z:m.position.z,r:size+.25})}
  for(const [x,z,size] of ROCKS){const m=this.mesh(new THREE.IcosahedronGeometry(size,1),stone,{paint:'plaster',ink:.032});m.scale.set(1.05,.85,.9);m.rotation.y=x;this.add(m,x,size*.42,z);const pal=this.mesh(new THREE.IcosahedronGeometry(size*.5,1),stone,{paint:'plaster',ink:.028});this.add(pal,x+size*.95,size*.2,z+size*.45);if(!winter){const moss=this.mesh(new THREE.SphereGeometry(size*.6,12,8),0xa9c65c,{paint:'leaf',ink:.018});moss.scale.set(1,.35,.8);this.add(moss,x-size*.15,size*1.12,z-size*.1)};if(winter){const cap=snowCap(size*.85);cap.scale.y=.75;this.add(cap,x,size*.7,z)}this.obstacles.push({x,z,r:size+.3})}
  // Shells along the shore to pick up, and a little wooden jetty out into the sea
  for(let i=0;i<13;i++){const a=.3+i*.47+rnd()*.3,r=islandR(a,R+.95),p={x:Math.cos(a)*r,z:Math.sin(a)*r};if(!this.open(p,.1))continue
   const o=this.shell([0xffc6d0,0xfff0dc,0xffd9a8][i%3]),y=heightAt(p)+.02;o.rotation.y=rnd()*6;o.position.set(p.x,y,p.z);s.add(o);this.items.push({o,x:p.x,z:p.z,kind:'shell',y,floor:y,vy:0,gone:0})}
  {const a=JETTY.a,jetty=new THREE.Group(),wood=winter?0xcaa58a:0xd9a877
   for(let i=0;i<8;i++){const plank=this.mesh(new THREE.BoxGeometry(1.5,.12,.42),i%2?wood:0xcf9c6c,{paint:'wood',ink:.025});plank.position.set(0,.05,i*.48);jetty.add(plank)}
   for(const [px,pz] of [[-.72,.9],[.72,.9],[-.72,2.8],[.72,2.8]] as const){const post=this.mesh(new THREE.CylinderGeometry(.09,.1,1.2,8),0xa87a52,{paint:'wood',ink:.025});post.position.set(px,-.3,pz);jetty.add(post)}
   const r=islandR(a,R+.3);jetty.position.set(Math.cos(a)*r,-.1,Math.sin(a)*r);jetty.rotation.y=Math.PI/2-a;s.add(jetty)}
  // Where the left-hand path leads: a picnic blanket, or a campfire with log seats in the snow
  {const spot=new THREE.Group(),add=(m:THREE.Object3D,x:number,y:number,z:number)=>{m.position.set(x,y,z);spot.add(m);return m}
   if(winter){
    for(let i=0;i<9;i++){const a=i/9*Math.PI*2,q=this.mesh(new THREE.IcosahedronGeometry(.15,1),0xb5a9ab,{paint:'plaster',ink:.022});q.scale.y=.75;add(q,Math.cos(a)*.52,.07,Math.sin(a)*.52)}
    for(const a of [.3,1.35,2.4]){const l=this.mesh(new THREE.CylinderGeometry(.065,.075,.85,9),0x9a6540,{paint:'wood',ink:.02});l.rotation.set(Math.PI/2-.35,0,a);add(l,0,.16,0);l.rotation.order='ZXY'}
    for(const [r,h,c,y] of [[.27,.75,0xe8541c,.42],[.19,.55,0xff9a24,.36],[.1,.34,0xffdf70,.3]] as const){const f=this.mesh(new THREE.ConeGeometry(r,h,10),c,{glow:.75,ink:c===0xe8541c?.02:false,shadow:false});add(f,0,y,r*.35);this.flames.push(f)}
    for(const [x,z,ry] of [[-1.25,.1,Math.PI/2],[1.25,.1,Math.PI/2]] as const){const l=this.mesh(new THREE.CylinderGeometry(.2,.2,1.1,14),0xb07a4c,{paint:'wood',ink:.026});l.rotation.set(Math.PI/2,0,0);l.rotation.order='YXZ';l.rotation.y=ry-Math.PI/2;add(l,x,.17,z)}
    const fire=new THREE.PointLight(0xff9a4a,glow?3:1.1,5,1.5);add(fire,0,.9,.2)
   }else{
    // A checked cloth, a basket, a teapot and a plate of buns
    const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')!;g.fillStyle='#fff4e2';g.fillRect(0,0,256,256);g.fillStyle='rgba(224,104,92,.55)';for(let i=0;i<4;i++){g.fillRect(i*64,0,32,256);g.fillRect(0,i*64,256,32)}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping
    const cloth=new THREE.Mesh(new RoundedBoxGeometry(2.5,.05,1.9,2,.02),bend(new THREE.MeshToonMaterial({map:t,gradientMap:TOON})));{const uv=cloth.geometry.attributes.uv,q=cloth.geometry.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,q.getX(i)*.7,q.getZ(i)*.7)}
    cloth.receiveShadow=true;const edge=this.mesh(new RoundedBoxGeometry(2.56,.04,1.96,2,.02),0xe0685c,{ink:.024});add(edge,0,.02,0);add(cloth,0,.035,0)
    const basket=this.mesh(new THREE.CylinderGeometry(.27,.21,.28,16),0xcf9a58,{paint:'thatch',ink:.022});basket.scale.x=1.3;add(basket,-.72,.2,-.5);const handle=this.mesh(new THREE.TorusGeometry(.25,.025,8,20,Math.PI),0xa8703c,{ink:.016});handle.scale.x=1.2;add(handle,-.72,.33,-.5)
    for(const [x,z,q] of [[-.84,-.5,0xe2574c],[-.62,-.46,0xf7a57c],[-.72,-.6,0x9cbf4f]] as const){const f=this.mesh(new THREE.SphereGeometry(.1,12,9),q,{ink:.016});add(f,x,.37,z)}
    const pot=this.mesh(new THREE.SphereGeometry(.17,18,12),0x9cc7d8,{paint:'plaster',ink:.02});pot.scale.y=.88;add(pot,.55,.2,-.42);const lid=this.mesh(new THREE.SphereGeometry(.035,8,6),0xe2574c,{ink:.012});add(lid,.55,.375,-.42)
    const spout=this.mesh(new THREE.ConeGeometry(.045,.2,8),0x9cc7d8,{ink:.014});spout.rotation.z=.85;add(spout,.36,.25,-.42);const ear=this.mesh(new THREE.TorusGeometry(.075,.018,6,14),0x9cc7d8,{ink:.012});add(ear,.73,.22,-.42)
    const plate=this.mesh(new THREE.CylinderGeometry(.24,.19,.035,20),0xfffdf6,{ink:.016});add(plate,.95,.08,.15);for(const [x,z] of [[.87,.12],[1.03,.1],[.95,.25]] as const){const b=this.mesh(new THREE.SphereGeometry(.085,12,8),0xe9b46a,{ink:.014});b.scale.y=.75;add(b,x,.14,z)}
   }
   spot.rotation.y=.12;this.add(spot,REST.x,0,REST.z);if(winter)this.obstacles.push({x:REST.x,z:REST.z,r:.75})}
  // A little sailboat tied up beside the jetty
  {const b=this.boat,hull=this.mesh(new THREE.SphereGeometry(.62,22,12,0,Math.PI*2,Math.PI/2,Math.PI/2),0xc0744a,{paint:'wood',ink:.03});hull.scale.set(.72,.72,1.45);hull.position.y=.3;b.add(hull)
   const deck=this.mesh(new THREE.CylinderGeometry(.6,.6,.04,26),0xe7b87c,{paint:'wood',ink:false});deck.scale.set(.7,1,1.42);deck.position.y=.27;b.add(deck);const rim=this.mesh(new THREE.TorusGeometry(.62,.045,8,30),0xfff1da,{ink:.02});rim.rotation.x=Math.PI/2;rim.scale.set(.72,1.45,1);rim.position.y=.31;b.add(rim)
   const mast=this.mesh(new THREE.CylinderGeometry(.035,.045,2,8),0xa8703c,{paint:'wood',ink:.018});mast.position.set(0,1.25,.1);b.add(mast)
   const sail=(pts:[number,number][],c:number)=>{const sh=new THREE.Shape();sh.moveTo(...pts[0]);sh.quadraticCurveTo(...pts[1],...pts[2]);sh.lineTo(...pts[3]);sh.closePath();const m=this.mesh(new THREE.ExtrudeGeometry(sh,{depth:.03,bevelEnabled:false,curveSegments:10}).rotateY(Math.PI/2),c,{ink:.022});b.add(m);return m}
   sail([[0,.55],[1.15,.75],[.05,2.15],[0,2.15]],0xfff6e4);sail([[-.2,.6],[-.75,.75],[-.18,1.95],[-.18,1.95]],0xf2a35c)
   const flag=this.mesh(new THREE.ConeGeometry(.07,.24,4),0xe2574c,{ink:.014});flag.rotation.x=-Math.PI/2;flag.position.set(0,2.24,-.02);b.add(flag)
   const d=R*jr+2.1,off=1.55;b.position.set(jx*d+jz*off,-.5,jz*d-jx*off);b.rotation.y=Math.atan2(jx,jz);s.add(b)}
  // Other islands, small and pale on the horizon, and gulls
  for(const [x,z,k] of [[-19,-38,.8],[14,-41,.95],[42,-30,.65]] as const){const isle=new THREE.Group(),far=(m:THREE.Mesh,px:number,py:number,pz=0)=>{m.position.set(px,py,pz);m.castShadow=m.receiveShadow=false;isle.add(m)}
   const hill=this.mesh(new THREE.SphereGeometry(3.2,24,10,0,Math.PI*2,0,Math.PI/2),winter?0xe9eef8:turf[1],{ink:.05});hill.scale.y=.5;far(hill,0,0);const bump=this.mesh(new THREE.SphereGeometry(1.9,20,10,0,Math.PI*2,0,Math.PI/2),winter?0xf6f8fd:turf[2],{ink:.05});far(bump,-.8,.7)
   const shore=this.mesh(new THREE.CylinderGeometry(3.5,3.8,.5,26),sand,{ink:.05});far(shore,0,-.15)
   for(const [tx,ty,tz] of [[1.2,1.7,.6],[2,1.2,.9],[-1.4,2.8,.3]] as const){const tr=this.mesh(new THREE.ConeGeometry(.5,1.3,9),winter?0x9db9a8:0x6da06a,{ink:.045});far(tr,tx,ty+.4,tz)}
   isle.scale.setScalar(k);this.add(isle,x,-.4,z)}
  for(let i=0;i<3;i++){const gull=new THREE.Group();for(const sx of [-1,1]){const w=new THREE.Group(),m=this.mesh(new THREE.SphereGeometry(.3,10,6),0xffffff,{ink:.02,shadow:false});m.scale.set(1,.14,.36);m.position.x=sx*.27;w.add(m);w.userData.wing=sx;gull.add(w)}const bd=this.mesh(new THREE.SphereGeometry(.13,10,8),0xffffff,{ink:.02,shadow:false});bd.scale.set(.8,.7,1.7);gull.add(bd);s.add(gull);this.gulls.push({o:gull,p:i*2.2})}
  // Flowers and bushes, or snow mounds, presents and a snowman in winter
  const walks=PATHS.flatMap(p=>new THREE.CatmullRomCurve3(p.map(([x,z])=>new THREE.Vector3(x,0,z))).getSpacedPoints(24)),onPath=(x:number,z:number)=>inGarden(x,z)||walks.some(w=>Math.hypot(w.x-x,w.z-z)<.75)
  if(!winter){
   const petals=[0xfffaf0,0xffd972,0xf59aa8,0xb9a4e0],byColour=petals.map(()=>[] as THREE.BufferGeometry[]),hearts:THREE.BufferGeometry[]=[],stems:THREE.BufferGeometry[]=[],tufts:THREE.BufferGeometry[]=[]
   for(let i=0;i<(spring?150:autumn?36:90);i++){const a=rnd()*Math.PI*2,r=2+Math.sqrt(rnd())*(R-3.2),x=Math.cos(a)*r,z=Math.sin(a)*r;if(!this.open({x,z})||heightAt({x,z})||onPath(x,z))continue
    stems.push(new THREE.CylinderGeometry(.025,.025,.28,5).translate(x,.14,z))
    for(let k=0;k<5;k++){const pa=k/5*Math.PI*2;byColour[i%4].push(new THREE.SphereGeometry(.075,10,8).scale(1,.55,1).translate(x+Math.cos(pa)*.085,.3,z+Math.sin(pa)*.085))}
    hearts.push(new THREE.SphereGeometry(.055,10,8).translate(x,.32,z))}
   for(let i=0;i<(small?260:400);i++){const a=rnd()*Math.PI*2,r=1+Math.sqrt(rnd())*(R-1.8),x=Math.cos(a)*r,z=Math.sin(a)*r;if(onPath(x,z)||onSteps({x,z})||!this.open({x,z}))continue
    const y=heightAt({x,z});for(const lean of [-.5,-.15,.2,.55])tufts.push(blade(new THREE.Vector3(x+lean*.16,y,z+rnd()*.04),new THREE.Vector3(lean,1,.1),new THREE.Vector3(lean*.4,1,.5),.2+rnd()*.12,.03))}
   // All of it leans in the wind and parts round whoever walks through
   const part=(list:THREE.BufferGeometry[],color:number,ink=.025)=>list.map(geo=>({geo,color,ink}))
   this.plants=meadow([...petals.flatMap((c,i)=>part(byColour[i],c)),...part(hearts,0xffc23d),...part(stems,turf[0],0),...part(tufts,tone(turf[0],.08).getHex(),.01)],heightAt);s.add(this.plants)
   for(const [x,z] of [[-4.2,-2.6],[1.9,-3.1],[7.4,2.1],[-9.2,8.4],[8.7,-6.6],[13.9,-.9],[ISLET.x+3,ISLET.z+.4]] as const){const b=new THREE.Group(),puffs=[[0,.36,0,.46],[.44,.28,.1,.35],[-.4,.27,.12,.33]] as const;for(const [dx,dy,dz,r] of puffs){const m=this.mesh(new THREE.IcosahedronGeometry(r*.96,3),tone(green,-.2).getHex(),{paint:'leaf'});m.position.set(dx,dy,dz);b.add(m)}foliage(b,puffs,1,autumn?0xb9a648:green);this.add(b,x,0,z);this.obstacles.push({x,z,r:.7})}
  }else{
   for(let i=0;i<30;i++){const a=rnd()*Math.PI*2,r=2+Math.sqrt(rnd())*(R-3.5),x=Math.cos(a)*r,z=Math.sin(a)*r;if(!this.open({x,z},.3)||heightAt({x,z})||onPath(x,z))continue;const m=this.mesh(new THREE.SphereGeometry(.3+rnd()*.3,16,10,0,Math.PI*2,0,Math.PI/2),0xfbfcff,{ink:.022});m.scale.y=.42;this.add(m,x,0,z)}
   for(const [x,z,col,size] of [[.95,-5.6,0xd9574b,.32],[-2,-5.7,0x6f9fd0,.26],[.42,-5.75,0xf2c14e,.24]] as const){const p=new THREE.Group(),b=this.mesh(new THREE.BoxGeometry(size*2,size*1.6,size*2),col);b.position.y=size*.8;p.add(b);const rib=this.mesh(new THREE.BoxGeometry(size*2.05,size*1.65,size*.4),0xffffff);rib.position.y=size*.8;p.add(rib);p.rotation.y=rnd()*2;this.add(p,x,PLATEAU_TOP,z);this.obstacles.push({x,z,r:size+.25})}
   const sm=new THREE.Group(),body=this.mesh(new THREE.SphereGeometry(.55,20,14),0xffffff);body.position.y=.5;sm.add(body)
   const head=this.mesh(new THREE.SphereGeometry(.38,20,14),0xffffff);head.position.y=1.25;sm.add(head)
   const nose=this.mesh(new THREE.ConeGeometry(.07,.32,10),0xff8a3c);nose.rotation.x=Math.PI/2;nose.position.set(0,1.25,.48);sm.add(nose)
   for(const ex of [-.13,.13]){const e=this.mesh(new THREE.SphereGeometry(.045,8,8),0x2a2430);e.position.set(ex,1.37,.33);sm.add(e)}
   const scarf=this.mesh(new THREE.TorusGeometry(.33,.08,8,20),0xe86a5a);scarf.rotation.x=Math.PI/2;scarf.position.y=.95;sm.add(scarf)
   const hat=this.mesh(new THREE.CylinderGeometry(.22,.26,.32,16),0x3d4a7a);hat.position.y=1.68;sm.add(hat)
   for(const sx of [-1,1]){const arm=this.mesh(new THREE.CylinderGeometry(.025,.035,.6,6),bark,{ink:.014});arm.rotation.z=-sx*1.05;arm.position.set(sx*.62,.78,0);sm.add(arm)}
   this.add(sm,-3,0,4.1);this.obstacles.push({x:-3,z:4.1,r:.6})
  }

  if(autumn){
   // Pumpkins by the cottage and toadstools in the grass
   for(const [x,z,q] of [[3.95,-2.75,.34],[3.55,-2.35,.24],[-6.6,-3.2,.3]] as const){const p=new THREE.Group();for(let i=0;i<7;i++){const a=i/7*Math.PI*2,m=this.mesh(new THREE.SphereGeometry(q*.62,12,10),0xe58a3a,{ink:.02});m.scale.y=1.15;m.position.set(Math.cos(a)*q*.5,q*.62,Math.sin(a)*q*.5);p.add(m)}const st=this.mesh(new THREE.CylinderGeometry(.03,.05,.18,7),0x7d8a45);st.position.y=q*1.4;st.rotation.z=.3;p.add(st);this.add(p,x,0,z);this.obstacles.push({x,z,r:q+.3})}
   for(let i=0;i<24;i++){const a=rnd()*Math.PI*2,r=2+Math.sqrt(rnd())*(R-3.5),x=Math.cos(a)*r,z=Math.sin(a)*r;if(!this.open({x,z})||heightAt({x,z})||onPath(x,z))continue
    const q=.7+rnd()*.5,st=this.mesh(new THREE.CylinderGeometry(.045*q,.06*q,.2*q,8),0xfff1dc,{ink:.014}),cap=this.mesh(new THREE.SphereGeometry(.14*q,14,8,0,Math.PI*2,0,Math.PI/2),0xd0533f,{ink:.016});this.add(st,x,.1*q,z);this.add(cap,x,.18*q,z)
    for(const [dx,dy,dz] of [[0,.13,.03],[.07,.09,.06],[-.07,.09,.05]] as const){const d=this.mesh(new THREE.SphereGeometry(.022*q,6,5),0xfff6e6,{ink:false,shadow:false});this.add(d,x+dx*q,(.18+dy)*q,z+dz*q)}}
  }
  // Fish gliding under the lily pads
  if(!winter)for(let i=0;i<3;i++){const f=new THREE.Group(),c=[0xf08a4b,0xfff0dc,0xf2b34f][i],b=this.mesh(new THREE.SphereGeometry(.12,12,8),c,{ink:.012,shadow:false});b.scale.set(.55,.3,1.4);f.add(b);const tl=this.mesh(new THREE.SphereGeometry(.07,8,6),c,{ink:.012,shadow:false});tl.scale.set(.9,.2,.9);tl.position.z=-.21;f.add(tl);this.add(f,POND.x,.055,POND.z);this.koi.push({o:f,p:i*2.1})}

  // ── KONO
  const kono=this.kono=this.buildKono(this.o.look,this.o.outfit,night),{group:k,body:kb,paws,feet}=kono;k.position.set(0,0,1.5)

  // Its footprints, in snow and on the sand
  this.prints=new THREE.InstancedMesh(new THREE.CircleGeometry(.125,12).rotateX(-Math.PI/2).scale(.85,1,1.35),bend(new THREE.MeshBasicMaterial({color:winter?(night?0x8090c4:0xaebadf):0xd9b684,transparent:true,opacity:.8,depthWrite:false})),34);this.prints.frustumCulled=false;this.prints.count=0;this.prints.renderOrder=1;s.add(this.prints)
  const dust=winter?0xd6e0f8:0xfff4dc
  this.gait.onStep=(foot,pace)=>{
   if(this.swimming){this.puff(new THREE.Vector3(kono.at.x-Math.sin(kono.yaw)*.5,-.4,kono.at.z-Math.cos(kono.yaw)*.5),0xeaf7ff,(foot?1:-1)*Math.cos(kono.yaw)*.7,-(foot?1:-1)*Math.sin(kono.yaw)*.7);return}
   const {at,yaw}=kono,h=heightAt(at),side=foot?1:-1,x=at.x+Math.cos(yaw)*side*.2,z=at.z-Math.sin(yaw)*side*.2
   if(pace>.6&&foot)this.puff(new THREE.Vector3(x-Math.sin(yaw)*.2,h+.06,z-Math.cos(yaw)*.2),dust,-Math.sin(yaw)*.5,-Math.cos(yaw)*.5)
   if(!onSteps(at)&&!onJetty(at)&&!onBridge(at)&&(winter||h<-.12)){this.trail.push({x,y:h+.022,z,yaw,at:performance.now()});if(this.trail.length>34)this.trail.shift()}
  }
  this.gait.onLand=()=>{for(let i=0;i<9;i++){const a=i/9*Math.PI*2;this.puff(new THREE.Vector3(kono.at.x+Math.sin(a)*.45,heightAt(kono.at)+.08,kono.at.z+Math.cos(a)*.45),dust,Math.sin(a)*1.900,Math.cos(a)*1.900)}this.o.onMoment('cast')}

  // ── Friends
  const spots=[{x:-5.7,z:-1},{x:3,z:1.5},{x:-1.5,z:4.5}]
  this.inkW=.024
  this.o.friends.forEach((f,i)=>{
   const at=spots[i%spots.length],fig=this.figure(f.id)
   this.add(fig,at.x,0,at.z)
   this.walkers.push({id:f.id,name:f.name,mark:this.bang(),side:i%2?1:-1,trip:0,eyes:this.blinkers[this.blinkers.length-1]??null,joy:0,hiding:false,gifted:false,at:{...at},to:{...at},rest:1+i,body:fig,tag:this.nameTag(f.name),talkUntil:0,step:0})
  })
  this.inkW=.04

  this.flag=new THREE.Mesh(new THREE.RingGeometry(.26,.36,30).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({color:0xfffdf0,transparent:true,opacity:0,depthWrite:false})));this.flag.renderOrder=1;s.add(this.flag)
  // The pointer round KONO's feet towards the favor, and the fishing rod and float
  {const a=new THREE.Shape();a.moveTo(0,.3);a.lineTo(.2,-.12);a.quadraticCurveTo(0,-.02,-.2,-.12);a.closePath();const g=new THREE.ExtrudeGeometry(a,{depth:.05,bevelEnabled:true,bevelSize:.03,bevelThickness:.02,bevelSegments:2}).rotateX(-Math.PI/2).rotateY(Math.PI);g.scale(.8,.8,.8);this.arrow=this.mesh(g,0xffc94d,{glow:.3,ink:.022,shadow:false});this.arrow.visible=false;s.add(this.arrow)}
  {const pole=this.mesh(new THREE.CylinderGeometry(.018,.035,1.7,7),0xb9814f,{ink:.014});pole.position.set(.5,.95,.75);pole.rotation.x=.95;this.rod.add(pole);this.rod.visible=false;k.add(this.rod)
   const top=this.mesh(new THREE.SphereGeometry(.11,14,8,0,Math.PI*2,0,Math.PI/2),0xe2574c,{ink:.016}),low=this.mesh(new THREE.SphereGeometry(.11,14,8,0,Math.PI*2,Math.PI/2,Math.PI/2),0xfff8ec,{ink:.016}),halo=new THREE.Mesh(new THREE.RingGeometry(.2,.24,28).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.7})));halo.name='ring';this.bob.add(top,low,halo);this.bob.scale.setScalar(1.6);this.bob.visible=false;s.add(this.bob)}
  // ── Butterflies by day, fireflies after dusk
  if(!winter&&!night&&phase!=='evening')for(let i=0;i<4;i++){
   const o=this.trinket('butterfly',[0xf59aa8,0xffd972,0xb9a4e0,0x8fc4e8][i]),wings=o.children.filter(c=>c.userData.wing)
   s.add(o);this.flutter.push({o,wings,c:{x:[-3,4,-6,2][i],z:[2,4,-1,-2][i]},r:1.2+i*.3,p:i*1.7,y:.9+(i%2)*.4})
  }
  if(glow&&!this.o.still){
   const n=46,pos=new Float32Array(n*3);for(let i=0;i<n;i++){const a=rnd()*Math.PI*2,r=rnd()*(R-1.5);pos[i*3]=Math.cos(a)*r;pos[i*3+1]=.4+rnd()*1.6;pos[i*3+2]=Math.sin(a)*r}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.userData.base=pos.slice()
   const dot=document.createElement('canvas');dot.width=dot.height=32;const dg=dot.getContext('2d')!,rg=dg.createRadialGradient(16,16,0,16,16,15);rg.addColorStop(0,'rgba(255,250,190,1)');rg.addColorStop(.35,'rgba(255,226,120,.8)');rg.addColorStop(1,'rgba(255,220,100,0)');dg.fillStyle=rg;dg.fillRect(0,0,32,32)
   this.fireflies=new THREE.Points(geo,new THREE.PointsMaterial({map:new THREE.CanvasTexture(dot),size:.32,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));s.add(this.fireflies)
  }

  if((spring||autumn)&&!this.o.still){
   // Blossom or leaves drifting down
   const n=spring?90:70,pos=new Float32Array(n*3);for(let i=0;i<n;i++){pos[i*3]=(rnd()-.5)*34;pos[i*3+1]=rnd()*14;pos[i*3+2]=(rnd()-.5)*34}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3))
   const c=document.createElement('canvas');c.width=c.height=48;const g=c.getContext('2d')!;g.translate(24,24);g.rotate(.6);g.fillStyle=spring?'#f9bccb':'#dd7f3f';g.strokeStyle=spring?'#c97f8f':'#8f4a2c';g.lineWidth=3;g.beginPath();g.moveTo(-18,0);g.quadraticCurveTo(0,-16,18,0);g.quadraticCurveTo(0,16,-18,0);g.fill();g.stroke()
   const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;this.snow=new THREE.Points(geo,new THREE.PointsMaterial({map:t,size:.26,transparent:true,depthWrite:false}));s.add(this.snow)
  }
  if(winter&&!this.o.still){
   const n=700,pos=new Float32Array(n*3);for(let i=0;i<n;i++){pos[i*3]=(rnd()-.5)*44;pos[i*3+1]=rnd()*16;pos[i*3+2]=(rnd()-.5)*44}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3))
   const dot=document.createElement('canvas');dot.width=dot.height=32;const dg=dot.getContext('2d')!,rg=dg.createRadialGradient(16,16,0,16,16,15);rg.addColorStop(0,'rgba(255,255,255,1)');rg.addColorStop(1,'rgba(255,255,255,0)');dg.fillStyle=rg;dg.fillRect(0,0,32,32)
   this.snow=new THREE.Points(geo,new THREE.PointsMaterial({map:new THREE.CanvasTexture(dot),color:0xffffff,size:.16,transparent:true,depthWrite:false}));s.add(this.snow)
  }
  // Join what never moves by itself, so there's far less to draw
  const eyes=new Set(this.blinkers.flatMap(b=>b.eyes)),fruit=this.trees.flatMap(t=>t.fruit)
  for(const f of fruit)batch(f,eyes,this.pool)
  for(const w of this.sway)batch(w.o,new Set(fruit),this.pool)
  batch(kb,new Set([...eyes,...paws,...feet,kono.cup]),this.pool);for(const o of [...eyes,...paws,...feet,...this.items.map(i=>i.o),...this.koi.map(f=>f.o),this.boat,kono.cup])batch(o,new Set(),this.pool);for(const w of this.walkers)batch(w.body,eyes,this.pool)
  {const m=museumFigure(this.kit,!!glow,winter);this.add(m,HALL.x,PLATEAU_TOP,HALL.z);this.obstacles.push({x:HALL.x-.55,z:HALL.z+.05,r:.78},{x:HALL.x+.55,z:HALL.z+.05,r:.78});if(glow){const l=new THREE.PointLight(0xffd08a,1,4.5,1.8);l.position.set(HALL.x,PLATEAU_TOP+1.1,HALL.z+1.3);s.add(l)}}
  if(this.o.day)this.bunting()
  this.further(!!glow,winter,autumn)
  if(!this.o.still&&(this.o.day==='lanterns'||this.o.day==='fireworks')&&glow)this.sky_=new Sky(s,this.o.day,this.o.calm)
  if(this.o.host){const h=this.o.host,g=this.buildKono(h.look,h.outfit,night);g.at={x:-1.5,z:2.6};g.yaw=.3;this.guestOf={k:g,gait:new Gait()};this.obstacles.push({...g.at,r:.45});if(!this.o.still)this.guestOf.gait.wave(performance.now()+2600)}
  this.ball=new Ball(this.kit,1.7,-.35,heightAt({x:1.7,z:-.35}));batch(this.ball.o,new Set(),this.pool);s.add(this.ball.o)
  this.birds=new Birds(this.kit,s,()=>{for(let i=0;i<40;i++){const a=Math.random()*Math.PI*2,r=2+Math.random()*7,p={x:this.kono.at.x*.8+Math.cos(a)*r,z:this.kono.at.z*.8+Math.sin(a)*r};if(this.open(p,.5)&&!onBridge(p,.3)&&!onSteps(p)&&!onJetty(p)&&!inGarden(p.x,p.z)&&Math.hypot(p.x-this.kono.at.x,p.z-this.kono.at.z)>2.5)return p}return null},heightAt,winter)
  for(const b of this.birds.all)batch(b.o,new Set(b.o.children.filter(c=>c.userData.wing!==undefined)),this.pool)
  batch(s,new Set<THREE.Object3D>([k,...(this.guestOf?[this.guestOf.k.group]:[]),this.ball.o,...(this.sky_?this.sky_.parts:[]),...this.birds.all.map(b=>b.o),...(this.plants?[this.plants]:[]),this.arrow,this.bob,sea,this.boat,this.whale,...this.caps,...(this.beam?[this.beam]:[]),...this.flames,...this.gulls.map(g=>g.o),...this.sway.map(w=>w.o),...this.walkers.flatMap(w=>[w.body,w.tag,w.mark]),...this.items.map(i=>i.o),...this.flutter.map(f=>f.o),...this.smoke,...this.koi.map(f=>f.o)]),this.pool,12)
  this.fun=new Play({scene:s,kit:this.kit,pool:this.pool,still:this.o.still,calm:this.o.calm,open:(p,m)=>this.open(p,m)&&!inGarden(p.x,p.z)&&!onJetty(p)&&!onBridge(p),heightAt,puff:(at,c,x,z)=>this.puff(at,c,x,z),found:i=>{this.joy=performance.now();this.o.onLife({kind:'glim',i})},caught:n=>this.o.onLife({kind:this.fun.mode,n,state:'on'}),over:n=>this.o.onLife({kind:this.fun.mode,n,state:'done'}),leaf:winter?0xc9d8cc:autumn?0xb9a648:green,seen:(by,left)=>{const w=this.walkers[by];this.gait.poke(.9);if(w){w.joy=performance.now();w.rest=1.6;w.to={...w.at}}if(left)this.o.onSay(w?.name??'',['Is that… KONO? Hello!','I see you!','Bushes don’t have feet, KONO!'][left%3]+' ('+(left===1?'One chance':left+' chances')+' left)');this.o.onMoment('miss')},bounced:n=>{this.gait.poke(.8);this.o.onMoment('kick');if(n>=3)this.o.onSay('',n===3?'Boing! Three in a row!':'Boing! '+n+' in a row!')}},!!this.o.host);this.fun.caps=this.caps
  this.study=new StudyTree({scene:s,kit:this.kit,pool:this.pool,at:STUDY,y:PLATEAU_TOP,finished:this.o.finished,winter,leaf:autumn?0xd98a5c:0x6fb39a,dark:!!glow});this.obstacles.push({x:STUDY.x,z:STUDY.z,r:.42},{x:STUDY.x-.98,z:STUDY.z+.42,r:.42})
  this.deep=new Deep(s,night,(at,c,x,z)=>this.puff(at,c,x,z));this.floatie=ringFigure(this.kit);batch(this.floatie,new Set(),this.pool);this.floatie.position.y=.27;this.floatie.visible=false;k.add(this.floatie)
  if(winter)this.snowballs=new Snow({scene:s,kit:this.kit,pool:this.pool,still:this.o.still,open:(p,m)=>this.open(p,m)&&!onJetty(p)&&!onBridge(p)&&!onSteps(p),ashore,heightAt,puff:(at,c,x,z)=>this.puff(at,c,x,z),touched:()=>this.o.onSay('','It rolls! The further it goes, the bigger it gets. Make two, then push them together.'),small:()=>this.o.onSay('','Still a bit small for a snowman. Give them a longer roll.'),built:perfect=>{this.joy=performance.now();for(const w of this.walkers)w.joy=performance.now();this.o.onLife({kind:'snowman',perfect})}})
  {const t=this.o.host?null:travellerFor(this.o.today);if(t)this.guestTraveller=t}
  const note=this.bang('letter');this.living=new Living({scene:s,kit:this.kit,pool:this.pool,night,dark:!!glow,winter,still:this.o.still,today:this.o.today,open:(p,m)=>this.open(p,m),heightAt,mailbox:{x:8,z:-1.2},beach:(()=>{let h=3;for(const c of this.o.today)h=(h*31+c.charCodeAt(0))>>>0;const a=[.35,2.05,2.5,.62,1.72][h%5],r=islandR(a,R+.75);return {x:Math.cos(a)*r,z:Math.sin(a)*r}})(),flutter:this.o.day==='bugs',noBuild:p=>onBridge(p,.4)||Math.hypot(p.x-OAK.x-.7,p.z-OAK.z-2.1)<1||[...PADS,...GLIMS].some(q=>Math.hypot(p.x-q.x,p.z-q.z)<.9)||CAMPS.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<1.3),quiet:[HALL_DOOR,{x:STUDY.x,z:STUDY.z+.9},{x:LOOKOUT.x,z:LOOKOUT.z+.75},{x:DOOR.x-.35,z:DOOR.z+.7},{x:REST.x+1.2,z:REST.z},{x:7.2,z:-.6}],rocks:ROCKS.map(([x,z,q],i)=>({id:'rock-'+i,x,z,r:q+.3})),sea:{x:jx*(R*jr+5.6),z:jz*(R*jr+5.6)},puff:(at,x,z)=>this.puff(at,winter?0xd6e0f8:0xd9b684,x,z)},note)
  this.ring=new THREE.Mesh(new THREE.RingGeometry(.88,1.04,44).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({color:0xffb52e,transparent:true,opacity:.95,depthWrite:false})));this.ring.visible=false;this.ring.renderOrder=2;s.add(this.ring)
 }

 private guestTraveller:ReturnType<typeof travellerFor>=null
 /** Whoever's passing through, once it's known whether they've been helped today. */
 private greetTraveller(done:boolean){
  const t=this.guestTraveller;if(!t||this.visitor)return;this.guestTraveller=null
  this.visitor=new Visitor({scene:this.scene,kit:this.kit,pool:this.pool,dark:!!SKY[this.o.phase].glow,still:this.o.still,today:this.o.today,open:(p,m)=>this.open(p,m)&&!onJetty(p)&&!onBridge(p)&&!onSteps(p),heightAt,puff:(at,c,x,z)=>this.puff(at,c,x,z),tag:n=>this.nameTag(n),mark:()=>this.bang(),
   say:(who,line)=>this.o.onSay(who,line),got:n=>{this.joy=performance.now();this.o.onLife({kind:'fetched',n})},help:()=>this.o.onLife({kind:'helped'}),dance:()=>{this.dancing=0;this.dance(true);window.setTimeout(()=>{if(!this.stopped)this.o.onLife({kind:'helped'})},5400)}},t.who,t.camp,t.want.many,done)
  this.obstacles.push({...this.visitor.at,r:this.visitor.r})
 }
 /** The places further out: the bridge and the lighthouse, the pine wood's clearing, the orchard, the beach. */
 private further(dark:boolean,winter:boolean,autumn:boolean){
  const kit=this.kit,put=(o:THREE.Object3D,x:number,z:number,turn=0,y=heightAt({x,z}))=>{o.rotation.y=turn;this.add(o,x,y,z);return o},solid=(x:number,z:number,r:number)=>this.obstacles.push({x,z,r})
  put(bridgeFigure(kit,winter),Math.cos(BRIDGE.a)*BRIDGE.from,Math.sin(BRIDGE.a)*BRIDGE.from,-BRIDGE.a,0)
  put(lighthouseFigure(kit,dark,winter),LIGHTHOUSE.x,LIGHTHOUSE.z);solid(LIGHTHOUSE.x,LIGHTHOUSE.z,1.4)
  if(dark){const l=new THREE.PointLight(0xffdf9a,2.2,11,1.4);l.position.set(LIGHTHOUSE.x-.6,3.2,LIGHTHOUSE.z+1.8);this.scene.add(l);this.beam=beamFigure();this.beam.position.set(LIGHTHOUSE.x,4.34,LIGHTHOUSE.z);this.scene.add(this.beam)}
  put(telescopeFigure(kit),LOOKOUT.x,LOOKOUT.z);solid(LOOKOUT.x,LOOKOUT.z,.32)
  put(logFigure(kit,winter),WOOD.x-.5,WOOD.z-1.5,.25);solid(WOOD.x-.95,WOOD.z-1.4,.6);solid(WOOD.x-.05,WOOD.z-1.6,.6)
  for(const [x,z,q,c] of [[-2.6,.5,.8,0xe58a5a],[-1.3,1.15,.65,0xd0533f],[2.2,-.8,.7,0xb9a4e0],[1.2,.95,.75,0xd0533f]] as const)put(toadstoolFigure(kit,q,winter?0xeef3ff:c,dark),WOOD.x+x,WOOD.z+z)
  const caps=PADS.map((p,i)=>{const {g,cap}=padFigure(kit,[0xe2574c,0x8f7be0,0xf2a03c,0x5fa8d8,0xe86f9a][i],dark);batch(g,new Set([cap]),this.pool);batch(cap,new Set(),this.pool);put(g,p.x,p.z);return cap});this.caps=caps
  put(startFigure(kit),START.x,START.z);solid(START.x,START.z,.22)
  if(dark){const l=new THREE.PointLight(0xc9b0ff,1.3,5,1.6);l.position.set(WOOD.x,1,WOOD.z);this.scene.add(l)}
  // The bough the swing hangs from
  const bough=this.mesh(new THREE.CylinderGeometry(.09,.17,2.5,10),0xa87048,{paint:'wood'});bough.rotation.set(1.42,0,-.3);this.add(bough,OAK.x+.4,1.78,OAK.z+1.05);const arm=this.mesh(new THREE.CylinderGeometry(.075,.085,1.25,10),0xa87048,{paint:'wood'});arm.rotation.z=Math.PI/2;this.add(arm,OAK.x+.7,1.94,OAK.z+2.1)
  for(const [x,z,t,c] of [[-.95,-1,.3,0xe2574c],[-1.75,.95,-.5,0xf7a57c]] as const){put(crateFigure(kit,winter?0xfbfcff:c),ORCHARD.x+x,ORCHARD.z+z,t);solid(ORCHARD.x+x,ORCHARD.z+z,.5)}
  if(!winter&&!autumn){put(beachFigure(kit),SUN.x,SUN.z,.2);solid(SUN.x-1.05,SUN.z,.2);solid(SUN.x+1.75,SUN.z-.35,.6)}
  this.whale=whaleFigure(kit);batch(this.whale,new Set(),this.pool);this.whale.visible=false;this.scene.add(this.whale)
 }

 /** "!": this friend could use a hand */
 private bang(kind:'!'|'letter'='!'){
  const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d')!;g.lineWidth=6;g.strokeStyle='#7a4130';g.fillStyle='#ffd25e'
  g.beginPath();g.moveTo(40,74);g.lineTo(48,90);g.lineTo(58,73);g.arc(48,42,34,1.25,Math.PI*2+1.85);g.closePath();g.fill();g.stroke();if(kind==='letter'){g.lineWidth=4;g.lineJoin='round';g.fillStyle='#fffaf0';g.beginPath();g.roundRect(28,28,40,28,4);g.fill();g.stroke();g.beginPath();g.moveTo(29,30);g.lineTo(48,45);g.lineTo(67,30);g.stroke()}else{g.fillStyle='#7a4130';g.beginPath();g.roundRect(43,20,11,28,5);g.fill();g.beginPath();g.arc(48.5,59,6,0,7);g.fill()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace
  const m=new THREE.Mesh(new THREE.PlaneGeometry(.75,.75),bend(new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false})));m.renderOrder=3;m.visible=false;this.scene.add(m);return m
 }
 private figure(id:string){
  const g=friendFigure(id,this.kit)
  g.scale.setScalar(1.12);return g
 }
 private nameTag(name:string){
  const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d')!
  g.font='800 30px system-ui, sans-serif';const w=Math.min(240,g.measureText(name).width+40)
  g.fillStyle='rgba(255,252,244,.95)';g.beginPath();g.roundRect((256-w)/2,10,w,44,22);g.fill();g.fillStyle='#5a4636';g.textAlign='center';g.textBaseline='middle';g.fillText(name,128,33)
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.38),bend(new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false})));m.renderOrder=2;this.scene.add(m);return m
 }

 private open(p:Vec,margin=0){
  if(onJetty(p)||onBridge(p))return true
  if(!dry(p))return false
  if(this.living?.blocked(p,margin,this.lifting))return false
  return this.obstacles.every(o=>Math.hypot(p.x-o.x,p.z-o.z)>o.r+margin)
 }
 /** Water to swim in, clear of the rocks. */
 private deepEnough(p:Vec,margin=0){return afloat(p)&&this.obstacles.every(o=>Math.hypot(p.x-o.x,p.z-o.z)>o.r*.8+margin)}
 private now_dancing(){return performance.now()<this.dancing}
 private resize(){
  const el=this.o.canvas.parentElement??this.o.canvas,w=el.clientWidth||1,h=el.clientHeight||1
  this.renderer.setSize(w,h,false);this.room?.resize(w/h);this.camera.aspect=w/h
  this.camera.fov=w/h<.8?44:32;this.camera.updateProjectionMatrix()
  // Cover the view with the square sky painting, keeping its top (where the clouds are)
  const a=w/h;if(a<1){this.sky.repeat.set(a,1);this.sky.userData.x=(1-a)/2;this.sky.offset.set((1-a)/2,0)}else{this.sky.repeat.set(1,1/a);this.sky.userData.x=0;this.sky.offset.set(0,1-1/a)}
 }

 /** Keeps the picture moving on slower phones: if frames take too long it draws a little softer, step by step. */
 private keepPace(gap:number){
  const p=this.pace;p.frame++;this.sun.shadow.needsUpdate=p.frame%[1,1,2,2,5,8][p.level]===0
  if(!gap)return
  // Fifty frames, or a second and a half's worth when they're slow: the slower the phone, the sooner it gets help
  p.gaps.push(gap);p.sum+=gap;if(p.gaps.length<50&&(p.gaps.length<5||p.sum<1500))return
  // The usual frame, not the average: one long hitch while things load says nothing about the phone
  const usual=p.gaps.sort((a,b)=>a-b)[p.gaps.length>>1],to=usual>200?p.level+2:usual>(p.level<3?25:60)?p.level+1:p.level;p.gaps=[];p.sum=0
  if(to>p.level&&p.level<5){p.level=Math.min(5,to);this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,[1.75,1.35,1.1,.85,.65,.5][p.level]));this.resize()}
 }
 /** A flag at the end of what's just been sent to be drawn. */
 private mark(gl:WebGL2RenderingContext,now:number,gap:number){if(this.pace.level<3&&gap<150||this.fence||!gl.fenceSync)return;this.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);this.fenceAt=now;gl.flush()}
 private fence:WebGLSync|null=null
 private fenceAt=0
 private easy=0
 private tick=(now:number)=>{
  if(this.stopped)return
  const gap=this.last?now-this.last:0
  // When drawing takes this long, leave a gap after it, so taps and buttons get their turn
  if(gap>200)this.rest=window.setTimeout(()=>{this.raf=requestAnimationFrame(this.tick)},Math.min(160,gap*.35));else this.raf=requestAnimationFrame(this.tick)
  if(document.hidden||this.paused){this.last=now;return}
  // On a slow device, wait until the last picture is really finished: a queue of them would hold up every tap
  const gl=this.renderer.getContext() as WebGL2RenderingContext
  if(this.fence){
   if(now-this.fenceAt<1500&&gl.getSyncParameter(this.fence,gl.SYNC_STATUS)===gl.UNSIGNALED)return
   // …and then let it rest for a share of the time that took, so the rest of the page can be drawn and pressed
   gl.deleteSync(this.fence);this.fence=null;const took=now-this.fenceAt;this.easy=took>60?now+Math.min(300,took*.4):0
  }
  if(now<this.easy)return
  const first=!this.last;this.last=now
  this.keepPace(gap)
  // Slow frames are caught up in small steps, so KONO covers the same ground however often the picture changes
  const steps=Math.max(1,Math.min(6,Math.ceil(gap/100))),dt=Math.min(.1,gap/1000/steps)
  if(this.room){this.room.frame(now,dt,steps);this.mark(gl,now,gap);return}
  for(let i=0;i<steps&&!this.room;i++)this.advance(now-(steps-1-i)*dt*1000,dt,first)
  if(this.room)return
  // The first picture is behind the loading screen, so it's drawn small: getting the paints ready is slow enough
  if(!this.shown){this.full=this.renderer.getPixelRatio();this.renderer.setPixelRatio(.3)}else if(this.full){this.renderer.setPixelRatio(this.full);this.full=0}
  this.renderer.render(this.scene,this.camera);this.mark(gl,now,gap)
  if(!this.shown){this.shown=true;if(!this.o.still&&!this.o.calm)this.gait.arrive(performance.now()+260);this.o.onReady()}
 }
 private advance(now:number,dt:number,first:boolean){
  const k=this.kono,still=this.o.still
  // KONO walks where the stick points, turning to face the way it goes, with a little hop in its step
  const go=this.goal;let pull=this.steer
  if(go){
   const dx=go.at.x-k.at.x,dz=go.at.z-k.at.z,d=Math.hypot(dx,dz),th=this.thing;go.left-=dt;pull={x:0,y:0}
   const there=!!th&&(th.kind===go.want||(th.kind==='item'&&th.item===go.want)||(th.kind==='tree'&&th.tree===go.want)||((th.kind==='talk'||th.kind==='gift')&&th.w===go.want)||(th.kind==='life'&&(th.t.kind==='bug'?th.t.bug===go.want:th.t.kind==='plot'?'plot-'+th.t.i===go.want:th.t.kind==='dig'?'dig-'+th.t.i===go.want:th.t.kind==='wild'?th.t.wild===go.want:th.t.kind==='use'?'use-'+th.t.id===go.want:th.t.kind===go.want)))
   if(there){this.goal=null;this.act()}
   else if(d<=go.reach||go.left<0)this.goal=go.then??null
   else{const way=Math.atan2(dx,dz),turn=[0,.45,.9,1.4,1.9,2.4].map(a=>way+a*go.side).find(a=>{const p={x:k.at.x+Math.sin(a)*.22,z:k.at.z+Math.cos(a)*.22};return this.open(p)||(this.swimming||this.edge>=.35)&&this.deepEnough(p)})
    if(turn===undefined)this.goal=null
    else{const v=Math.min(1,Math.max(.35,d/.5));pull={x:Math.sin(turn)*v,y:Math.cos(turn)*v}}}
  }
  const gait=this.gait
  if(gait.falling(now)||now<this.diving)pull={x:0,y:0}
  if(Math.hypot(pull.x,pull.y)>.15)this.dancing=0
  const len=Math.hypot(pull.x,pull.y),asked=len>.15,top=Math.max(1,len)
  gait.push(dt,asked?pull.x/top:0,asked?pull.y/top:0,still,this.swimming?2.9:this.fun.hidden?1.5:this.fun.up>.05?5.2:this.fun.sneaking?3.6:this.fun.running?4.8:undefined)
  if(gait.speed>0){
   const x=gait.vx*dt,z=gait.vz*dt,tryAt=(p:Vec)=>(this.open(p)||(this.swimming||this.edge>=.35||this.fun.up>.2)&&this.deepEnough(p))&&(k.at=p,true),ahead={x:k.at.x+x*2.5,z:k.at.z+z*2.5}
   // The sea's no place to fall into by accident: push at it for a moment, or jump
   if(!this.swimming){if(!this.open(ahead)&&this.deepEnough(ahead))this.edge=this.goal?Math.max(this.edge,.35):this.edge+dt;else if(!this.goal)this.edge=0}
   if(!(tryAt({x:k.at.x+x,z:k.at.z+z})||tryAt({x:k.at.x+x,z:k.at.z})||tryAt({x:k.at.x,z:k.at.z+z})))gait.stop()
  }
  if(asked&&this.seat)this.stand()
  if(asked){
   gait.face(k,Math.atan2(pull.x,pull.y),dt,still)
   this.idle=0;if(this.resting){this.resting=false;for(const w of this.walkers){w.guest=false;w.rest=1+Math.random()*3}};if(this.line){this.line=null;this.o.onSay('','KONO wound the line back in.')}
  }else this.idle+=dt
  {const was=this.swimming;this.swimming=afloat(k.at);if(was!==this.swimming){this.edge=0;if(this.swimming){this.o.onMoment('cast');if(!still)gait.poke(.9)}for(let i=0;i<9;i++)this.puff(new THREE.Vector3(k.at.x,-.35,k.at.z),0xeaf7ff,Math.sin(i*.7)*2,Math.cos(i*.7)*2)}}
  // Under it goes, down to where the bubbles come from, and up again with whoever it met
  const under=now<this.diving?1-(this.diving-now)/DIVE_MS:-1;this.floatie.visible=this.swimming&&under<0
  if(under>.62&&!this.dove){this.dove=true;const {s,d}=this.deep.nearest(k.at);if(d<1.35&&!this.guestOf){this.deep.met(s,k.at);this.o.onMoment('catch');this.o.onLife({kind:'met',...this.o.fishFor('deep')})}else{this.o.onMoment('miss');this.o.onSay('',this.guestOf?'KONO had a good look round, and left everyone in peace.':'Only bubbles here. Swim right over a shadow, then dive.')}}
  const lift=this.swimming?-.78+(still?0:Math.sin(now/520)*.05)-(under>=0?Math.sin(Math.min(1,under)*Math.PI)*1.5:0):heightAt(k.at);k.y+=(lift-k.y)*(still||first?1:Math.min(1,dt*14))
  // A happy double hop with paws in the air when something goes well; looking about when nothing's happening
  const cheer=(now-this.joy)/1000,glad=this.joy>0&&cheer<.9
  gait.pose(k,{now,dt,still,calm:this.o.calm,ground:k.y-(this.resting?.05:0)+this.perch(k,now),jump:this.fun.up||(this.now_dancing()&&!still?Math.abs(Math.sin(now/165))*(this.o.calm?.1:.24):0)||(glad&&!still?Math.abs(Math.sin(cheer/.9*Math.PI*2))*.42:0),glad:glad||!!this.trophy||this.now_dancing(),seated:this.resting||!!this.seat,holds:this.resting?'cup':null,
   look:this.now_dancing()&&!still?Math.sin(now/330)*.75:still||this.idle<4||this.line||this.resting?0:Math.sin((this.idle-4)*.9)*Math.min(1,this.idle-4)*.45})
  this.fun.frame(now,dt,{x:k.at.x,z:k.at.z,yaw:k.yaw},k.y,this.building||this.resting||!!this.seat||!!this.line||this.swimming||gait.falling(now))
  k.group.visible=!this.fun.hidden;this.fun.moving=gait.speed>.25
  if(this.fun.sneaking)this.fun.watch(now,dt,k.at,gait.speed,this.walkers.slice(0,2).map(w=>({x:w.at.x,z:w.at.z,yaw:w.body.rotation.y})))
  this.deep.frame(now,still);this.study.frame(now,still);this.visitor?.frame(now,k.at,this.building||this.fun.running||this.swimming);this.snowballs?.frame(now,dt,k.at,gait.vx,gait.vz,this.building||this.fun.running||this.fun.up>.3||this.swimming)
  if(this.now_dancing()){const beat=Math.floor(now/520);if(beat!==this.danceStep){this.danceStep=beat;this.tune(k.at.x+Math.sin(beat*2)*.6,k.y+1.5,k.at.z);for(const w of this.walkers)if(w.follow&&w.follow>now&&beat%2)this.tune(w.at.x,heightAt(w.at)+1.5,w.at.z)}}
  this.play(now,dt,first)
  // Footprints fade by shrinking away
  this.trail=this.trail.filter(f=>now-f.at<6000);this.prints.count=this.trail.length
  this.trail.forEach((f,i)=>{const q=Math.min(1,(6000-(now-f.at))/1400),o=this.mould;o.position.set(f.x,f.y,f.z);o.rotation.set(0,f.yaw,0);o.scale.setScalar(q);o.updateMatrix();this.prints.setMatrixAt(i,o.matrix)});if(this.trail.length)this.prints.instanceMatrix.needsUpdate=true
  // Fishing: the float bobs, dips when something bites, and waits a moment for you
  this.rod.visible=this.bob.visible=!!this.line
  if(this.line){const l=this.line,wait=now-l.bite;if(l.state==='wait'&&wait>0){l.state='bite';this.o.onMoment('bite');this.o.onSay('','A bite! Reel it in!')}
   if(l.state==='bite'&&wait>2800){this.line=null;this.o.onSay('','It got away. Next time!');this.o.onMoment('miss')}
   const fly=still?1:Math.min(1,(now-l.at)/500),bit=l.state==='bite',ring=this.bob.getObjectByName('ring')!
   // A nibble first: a small dip that isn't the real thing
   const tug=!bit&&now>l.nibble&&now<l.nibble+380,to=l.to;this.bob.position.set(k.at.x+(to.x-k.at.x)*fly,to.y+Math.sin(fly*Math.PI)*1.6-(bit?.13+(still?0:Math.abs(Math.sin(now/70))*.05):tug?.05:0)+(still?0:Math.sin(now/400)*.03),k.at.z+(to.z-k.at.z)*fly)
   ring.scale.setScalar(still?1:1+(now/(bit?260:900)%1)*(bit?2.4:1.4));this.rod.rotation.x=bit&&!still?Math.sin(now/50)*.05:0}
  // Friends amble about, stop now and then, and turn to whoever's talking to them
  let near:Walker|null=null,nearD=1.9
  this.tickPuffs(dt)
  this.living.frame(now,dt,k.at,gait.speed,this.line?.where==='sea'?{x:this.line.to.x,z:this.line.to.z,bite:this.line.state==='bite'}:null)
  if(this.trophy){const e=(now-this.trophy.at)/1000,o=this.trophy.o;if(e>2.6){this.scene.remove(o);o.traverse(m=>(m as THREE.Mesh).geometry?.dispose());this.trophy=null}else{o.position.set(k.at.x,k.y+1.32+(still?0:Math.sin(now/260)*.04),k.at.z+.05);o.scale.setScalar(Math.min(1,e*6)*Math.min(1,(2.6-e)*6)+.001);if(!still)o.rotation.y=Math.sin(now/500)*.35}}
  {const b=this.building?this.living.pieces().find(q=>q.id===this.pickedBuild):undefined;this.ring.visible=!!b;if(b){const q=Math.max(.5,b.r*1.15)*(still?1:1+Math.sin(now/260)*.02);this.ring.position.set(b.x,heightAt(b)+.05,b.z);this.ring.scale.set(q,1,q)}}
  this.tickFloats(dt,this.camera)
  // A tree between the camera and KONO turns see-through, so KONO is never lost behind it
  for(const w of this.sway){const o=w.o,dz=o.position.z-k.at.z,hide=dz>-.2&&dz<4&&o.position.y>=lift-.1&&Math.abs(o.position.x-k.at.x)<1.5
   if(hide!==!!w.faded){w.faded=hide;o.traverse(c=>{const m=c as THREE.Mesh;if(!m.isMesh)return
    const mat=m.material as THREE.Material;if(mat.side===THREE.BackSide){m.visible=!hide;return}
    if(hide){m.userData.solid=mat;m.material=this.fadedOf(mat as THREE.MeshToonMaterial)}else if(m.userData.solid)m.material=m.userData.solid as THREE.Material})}}
  // Trees wobble when shaken; fruit falls and bounces; picked-up things pop into the pocket
  for(const t of this.trees){const e=(now-t.shake)/1000;if(t.shake&&e<.7&&!still)t.o.rotation.z+=Math.sin(e*40)*.06*(1-e/.7)}
  for(const it of this.items){
   if(it.gone){const e=(now-it.gone)/250;it.o.scale.setScalar(Math.max(0,1+e*.6-e*e*1.6));it.o.position.y=it.y+e*.5;if(e>1)it.o.visible=false;continue}
   if(it.drift&&!still){const t=now/1000+it.drift;it.x+=Math.sin(t*.7)*dt*.35;it.z+=Math.cos(t*.9)*dt*.3;it.o.position.set(it.x,it.floor+Math.sin(t*2)*.14,it.z);it.o.rotation.y=Math.sin(t*.6)*.8;for(const c of it.o.children)if(c.userData.wing)c.rotation.z=(c.userData.wing as number)*Math.sin(t*15)*.8;continue}
   if(it.favor&&!still)it.o.position.y=it.floor+Math.abs(Math.sin(now/420+it.x))*.09
   else if(it.y>it.floor||it.vy){it.vy-=dt*14;it.y+=it.vy*dt;if(it.y<=it.floor){it.y=it.floor;it.vy=Math.abs(it.vy)>1.2?-it.vy*.35:0}it.o.position.y=it.y}
  }
  this.items=this.items.filter(it=>it.o.visible)
  let thing:Thing|null=null,thingD=Infinity
  for(const it of this.items){if(it.gone)continue;const d=Math.hypot(it.x-k.at.x,it.z-k.at.z)-(it.favor?.35:0);if(d<.95&&d<thingD){thingD=d;thing={kind:'item',item:it}}}
  if(!thing)for(const [i,t] of this.trees.entries()){if(!t.fruit.length&&(!this.lifeView||this.lifeView.done.has('tree-'+i)))continue;const d=Math.hypot(t.x-k.at.x,t.z-k.at.z)-t.r;if(d<1&&d<thingD){thingD=d;thing={kind:'tree',tree:t}}}
  for(const w of this.walkers){
   const party=(now-w.joy)/1000,bounce=w.joy>0&&party<1.1&&!still?Math.abs(Math.sin(party/1.1*Math.PI*3))*.34:0
   const way_=HABIT[w.id]??HABIT.cat,busy=this.favor?.friend===w.id
   if(w.pastime){const p=w.pastime,e=(now-p.from)/1000
    if(busy||now>p.until&&now>w.talkUntil)this.rouse(w)
    else if(p.kind==='pond'&&!still&&now>w.talkUntil){
     // Out over the stones in one hop, round the pond, and back the same way
     p.next+=dt*.55;const a=p.next,x=POND.x+Math.cos(a)*POND.rx*.6,z=POND.z+Math.sin(a)*POND.rz*.55,on=Math.min(1,e/.7,(p.until-now)/700)
     w.at={x:p.edge.x+(x-p.edge.x)*Math.max(0,on),z:p.edge.z+(z-p.edge.z)*Math.max(0,on)};w.body.rotation.y=on<1?Math.atan2(x-p.edge.x,z-p.edge.z)+(e>1?Math.PI:0):Math.atan2(-Math.sin(a)*POND.rx,Math.cos(a)*POND.rz)
    }else if(p.kind==='sit'){const at=this.living.seatAt(p.seat!,now/1000);if(!at)this.rouse(w);else{w.at={x:at.x,z:at.z};w.body.rotation.y=at.yaw}
    }else if(p.kind==='hum'&&!still&&now>p.next){p.next=now+780;this.tune(w.at.x+Math.sin(now)*.35,heightAt(w.at)+(w.body.userData.tall as number)*1.1,w.at.z)
    }else if(p.kind==='nap'&&!still&&now>p.next){p.next=now+1500;this.zed(w.at.x+.25,heightAt(w.at)+1.1,w.at.z)}
   }else if(now>w.talkUntil&&!w.hiding){
    const along=!!w.follow&&w.follow>now&&!busy&&!this.now_dancing()&&!this.fun.running,seeks=this.fun.sneaking&&this.walkers.indexOf(w)<2
    if(along){const g=Math.hypot(k.at.x-w.at.x,k.at.z-w.at.z),n=this.walkers.indexOf(w)%2?1:-1;w.rest=1.5;w.trip=9;if(g>1.9&&!this.swimming)w.to={x:k.at.x-Math.sin(k.yaw+n*.7)*1.15,z:k.at.z-Math.cos(k.yaw+n*.7)*1.15};else if(g<=1.9)w.to={...w.at}}
    if(seeks&&Math.hypot(w.to.x-w.at.x,w.to.z-w.at.z)<.05&&w.rest<=0){for(let i=0;i<14;i++){const a=Math.random()*Math.PI*2,r=1.6+Math.random()*3.6,p={x:k.at.x+Math.cos(a)*r,z:k.at.z+Math.sin(a)*r};if(this.open(p,.4)&&!onJetty(p)&&!onBridge(p)&&!inGarden(p.x,p.z)){w.to=p;w.trip=8;break}}w.rest=.7+Math.random()*.7}
    const dx=w.to.x-w.at.x,dz=w.to.z-w.at.z,d=Math.hypot(dx,dz)
    if(d<.05){w.step=0;w.rest-=dt;if(w.guest){w.guest=false;w.joy=now;this.heart(w.at.x,w.at.z);w.body.rotation.y=Math.atan2(k.at.x-w.at.x,k.at.z-w.at.z)}if(w.rest<=0&&w.plan==='pond'){w.plan=undefined;w.rest=3;if(!busy&&Math.hypot(w.at.x-POND.x,w.at.z-POND.z)<3.4)w.pastime={kind:'pond',from:now,until:now+16000,edge:{...w.at},next:Math.atan2(w.at.z-POND.z,w.at.x-POND.x)}}
     else if(w.rest<=0&&w.plan==='seat'){w.plan=undefined;w.rest=2;const at=!busy&&!this.taken(w.seat!)&&this.living.seatAt(w.seat!,0);if(at&&Math.hypot(at.x-w.at.x,at.z-w.at.z)<1.9){w.pastime={kind:'sit',seat:w.seat,from:now,until:now+12000+Math.random()*9000,edge:{...w.at},next:0};this.living.riders.add(w.seat!);w.joy=now}}
     else if(w.rest<=0&&!busy&&!still&&!this.resting&&!this.building&&Math.random()<.35&&this.toSeat(w))w.rest=0
     // A hobby of its own: humming a tune, or a good stretch
     else if(w.rest<=0&&!busy&&!still&&!this.resting&&Math.random()<.3){w.rest=2;w.pastime={kind:Math.random()<.55?'hum':'stretch',from:now,until:now+5200+Math.random()*3500,edge:{...w.at},next:now+300}}
     else if(w.rest<=0&&!busy&&!still&&!this.resting&&Math.random()<.4){w.rest=2+Math.random()*3
      if(way_.likes==='nap'){w.pastime={kind:'nap',from:now,until:now+9000+Math.random()*7000,edge:{...w.at},next:now+900};if(w.eyes)w.eyes.asleep=true}
      else{const edge={x:POND.x-2.35,z:POND.z-.5};if(this.open(edge)){w.to=edge;w.trip=16;w.plan='pond';w.rest=0}}
     }else if(w.rest<=0){for(let i=0;i<12;i++){const a=Math.random()*Math.PI*2,r=Math.random()*(R-3),p={x:Math.cos(a)*r,z:Math.sin(a)*r};if(this.open(p,.4)&&!inGarden(p.x,p.z)&&Math.hypot(p.x-w.at.x,p.z-w.at.z)<6){w.to=p;w.trip=9;break}}w.rest=2+Math.random()*4}}
    else if(!still){const st=Math.min(d,(along?Math.max(3.1,way_.pace*1.4):seeks?1.25:way_.pace)*dt),way=Math.atan2(dx,dz)
     // Straight there, or round whatever is in the way (always the same way round, so it gets past)
     const turn=[0,.5,1,1.5,2].map(a=>way+a*w.side).find(a=>this.open({x:w.at.x+Math.sin(a)*Math.max(st,.12),z:w.at.z+Math.cos(a)*Math.max(st,.12)}))
     w.trip-=dt
     if(turn===undefined||w.trip<0){w.to={...w.at};w.guest=false;w.side=-w.side}
     else{w.at={x:w.at.x+Math.sin(turn)*st,z:w.at.z+Math.cos(turn)*st};let q=turn-w.body.rotation.y;q=Math.atan2(Math.sin(q),Math.cos(q));w.body.rotation.y+=q*Math.min(1,dt*8);w.step+=dt*way_.beat}}
   }
   const afloat=w.pastime?.kind==='pond',e_=afloat?(now-w.pastime!.from)/700:0,out_=afloat?(w.pastime!.until-now)/700:0
   const sat=w.pastime?.kind==='sit'?this.living.seatAt(w.pastime.seat!,now/1000)?.up??0:0,up=heightAt(w.at)+sat+(afloat&&!still?(e_<1?Math.sin(e_*Math.PI)*.55:out_<1&&out_>0?Math.sin(out_*Math.PI)*.55:(this.o.season==='winter'?.06:-.19)+Math.sin(now/500)*.025):0);w.body.position.set(w.at.x,up+bounce+(still?0:Math.abs(Math.sin(w.step))*way_.hop),w.at.z);w.body.rotation.z=still?0:Math.sin(w.step)*way_.rock;if(!still&&this.now_dancing()&&w.follow&&w.follow>now){w.body.position.y+=Math.abs(Math.sin(now/165+.4))*.2;w.body.rotation.z=Math.sin(now/330)*.2}
   w.tag.position.set(w.at.x,up+(w.body.userData.tall as number)*1.12+.42+bounce,w.at.z);w.tag.visible=!w.hiding;w.mark.position.set(w.at.x,up+(w.body.userData.tall as number)*1.12+.95+(still?0:Math.sin(now/300)*.06),w.at.z)
   const d=Math.hypot(w.at.x-k.at.x,w.at.z-k.at.z);if(w.hiding){if(d<1.5){near=w;nearD=0}}else if(d<nearD){nearD=d;near=w}
  }
  // What the button does: a line in the water first, then a friend right here, then the nearest thing, then a chat
  const life=this.living.near(k.at),who=near as Walker|null,fruit=this.pocket.apple?'apple':this.pocket.peach?'peach':this.lifeView?.gift??''
  if(this.line)thing=this.line.state==='bite'?{kind:'reel'}:null
  else if(this.resting)thing={kind:'life',t:{kind:'cook'}}
  else if(this.seat)thing={kind:'stand'}
  else if(who?.hiding)thing={kind:'found',w:who}
  else if(life&&(!thing||life.d<thingD)&&(!who||life.d<nearD*.7))thing={kind:'life',t:life.t}
  else if(who&&(!thing||nearD<=1.1&&!(thing.kind==='item'&&thing.item.favor)))thing=fruit&&!who.mark.visible&&who.mark.userData.met&&!who.gifted?{kind:'gift',w:who,fruit}:{kind:'talk',w:who}
  else if(!thing&&onJetty(k.at)&&alongJetty(k.at)>R*jr+.7)thing=alongJetty(k.at)>R*jr+2.5?{kind:'cast',where:'sea'}:{kind:'sail'}
  else if(this.guestOf&&Math.hypot(k.at.x-this.guestOf.k.at.x,k.at.z-this.guestOf.k.at.z)<1.4)thing={kind:'host'}
  else if((!thing||thing.kind==='tree')&&Math.hypot(k.at.x-HALL_DOOR.x,k.at.z-HALL_DOOR.z)<.95)thing={kind:'museum'}
  else if(!thing&&!this.guestOf&&Math.hypot(k.at.x-DOOR.x,k.at.z-DOOR.z)<1.15)thing={kind:'home'}
  else if(!thing&&Math.hypot(k.at.x-REST.x,k.at.z-REST.z)<1.75)thing={kind:'rest'}
  else if(!thing&&!this.guestOf&&Math.hypot(k.at.x-STUDY.x,k.at.z-STUDY.z)<1.35)thing={kind:'study'}
  else if(!thing&&Math.hypot(k.at.x-LOOKOUT.x,k.at.z-LOOKOUT.z)<1.3)thing={kind:'lookout'}
  else if(!thing&&!this.guestOf&&Math.hypot(k.at.x-START.x,k.at.z-START.z)<1.25)thing={kind:'run'}
  else if(!thing&&this.o.season!=='winter'&&Math.hypot((k.at.x-POND.x)/POND.rx,(k.at.z-POND.z)/POND.rz)<1.85)thing={kind:'cast',where:'pond'}
  // Asked to go home or have a picnic: that's what happens there, whoever else is about
  const errand=this.goal?.want;if(!this.line&&!this.resting&&!this.seat&&(errand==='museum'&&Math.hypot(k.at.x-HALL_DOOR.x,k.at.z-HALL_DOOR.z)<.95||errand==='home'&&!this.guestOf&&Math.hypot(k.at.x-DOOR.x,k.at.z-DOOR.z)<1.15||errand==='rest'&&Math.hypot(k.at.x-REST.x,k.at.z-REST.z)<1.75))thing={kind:errand}
  if(this.guestOf&&(thing?.kind==='cast'||thing?.kind==='sail'))thing=null
  if(!this.building&&!this.fun.running&&!this.line&&!this.resting&&!this.seat&&this.visitor&&Math.hypot(k.at.x-this.visitor.at.x,k.at.z-this.visitor.at.z)<1.55&&thing?.kind!=='found')thing={kind:'guest'}
  if(this.swimming)thing={kind:'dive'}
  if(this.building||this.fun.running)thing=this.fun.sneaking&&!this.building?{kind:'disguise'}:null
  const label=!thing?(this.line?'Wait for a bite…':null):thing.kind==='item'?(thing.item.drift?'Catch the ':'Pick up the ')+thing.item.kind:thing.kind==='tree'?'Shake the tree':thing.kind==='found'?'Found you, '+thing.w.name+'!':thing.kind==='gift'?'Give '+thing.w.name+' '+aItem(thing.fruit):thing.kind==='home'?'Go inside':thing.kind==='museum'?'Visit the museum':thing.kind==='host'?'Say hi to '+this.o.host!.name+'’s KONO':thing.kind==='sail'?'Sail to the Lantern Isles':thing.kind==='rest'?(this.o.season==='winter'?'Sit by the fire':'Have a picnic'):thing.kind==='life'?(thing.t.kind==='cook'?'Cook something':life?.label??''):thing.kind==='cast'?(thing.where==='pond'?'Fish in the pond':'Cast a line'):thing.kind==='reel'?'Reel it in!':thing.kind==='stand'?'Get up':thing.kind==='lookout'?'Look out to sea':thing.kind==='run'?'Start a sparkle run':thing.kind==='dive'?'Dive':thing.kind==='study'?(this.study.left?'Pick a star':'Look at the study tree'):thing.kind==='disguise'?(this.fun.hidden?'Stop being a bush':'Be a bush'):thing.kind==='guest'?this.visitor!.label:'Talk to '+thing.w.name
  this.thing=thing
  if(label!==this.nearLabel){this.nearLabel=label;this.o.onNear(label,!!thing)}
  // While KONO helps with a favor, a little arrow at its feet points to the nearest of what's left
  let aim:Vec|null=null,aimD=Infinity
  if(this.favor)for(const p of this.favor.kind==='seek'?this.walkers.filter(w=>w.hiding).map(w=>w.at):this.items.filter(i=>i.favor&&!i.gone)){const d=Math.hypot(p.x-k.at.x,p.z-k.at.z);if(d<aimD){aimD=d;aim=p}}
  if(!aim&&!this.favor&&!this.fun.running){aim=this.swimming?this.deep.nearest(k.at).s:this.visitor?.aim(k.at)??null;if(aim)aimD=Math.hypot(aim.x-k.at.x,aim.z-k.at.z)}
  if(this.fun.aim){aim=this.fun.aim;aimD=Math.hypot(aim.x-k.at.x,aim.z-k.at.z)}
  this.arrow.visible=!!aim&&aimD>1.6
  if(aim){const a=Math.atan2(aim.x-k.at.x,aim.z-k.at.z),out=.45+(still?0:Math.sin(now/220)*.09);/* over its head, where its own fluff can't hide it */this.arrow.position.set(k.at.x+Math.sin(a)*out,k.y+this.fun.up+1.62,k.at.z+Math.cos(a)*out);this.arrow.scale.setScalar(1.7);this.arrow.rotation.y=a}
  // The camera follows KONO from above and behind; the world bends away from where it looks
  const slim=this.camera.aspect<.8,keep=(v:number,most:number)=>Math.max(-most,Math.min(most,v)),want=new THREE.Vector3(k.at.x-keep(k.at.x*.18,slim?1.4:2.2),k.y*.7,k.at.z-keep(k.at.z*.2,1.9)+.6+Math.min(7,Math.max(0,k.at.z-5))*(slim?.45:.12)+(this.line&&slim?1.6:0))
  if(still||first)this.focus.copy(want);else this.focus.lerp(want,1-Math.pow(.02,dt))
  const narrow=this.camera.aspect<.8
  // The visit opens close on KONO and eases back; pinch, wheel or +/- brings you nearer
  this.intro=still||this.o.calm?0:Math.max(0,this.intro-dt/1.6);const near_=(this.building?Math.max(1.12,this.zoom):this.zoom)*(1-.42*this.intro*this.intro)
  // (and from higher up when KONO is round the back, behind the hill)
  const over=Math.min(1,Math.max(0,(-6.2-this.focus.z)/2.4))*(Math.abs(this.focus.x)<8?1:.4)*4
  this.camera.position.set(this.focus.x,this.focus.y+(narrow?15:11.5)*near_+over,this.focus.z+(narrow?15:14.5)*near_)
  // Through the telescope: the view lifts to the horizon until KONO moves or a while has passed
  {if(asked)this.gaze=0;const on=this.gaze>0&&now-this.gaze<9000?1:0;this.out=still?on:this.out+(on-this.out)*(1-Math.pow(.12,dt));const u=this.out<.002?0:this.out*this.out*(3-2*this.out)
   this.camera.position.y-=u*(narrow?8:6.2);this.camera.position.z-=u*3
   this.camera.lookAt(this.focus.x,this.focus.y+.4+u*1.4,this.focus.z-(narrow?5.5:1.6)*near_-u*9)
   const w=this.whale,e=(now-this.gaze)/1000-1.2;w.visible=this.gaze>0&&(still||e>0&&e<8);if(w.visible){const up=still?1:Math.sin(Math.min(1,e/8)*Math.PI);w.position.set(LOOKOUT.x-2.4+(still?0:e*.45),-2+up*1.75,LOOKOUT.z-12);w.rotation.z=still?0:Math.cos(Math.min(1,e/8)*Math.PI)*.35
    if(!still&&up>.8&&Math.random()<dt*22)this.puff(new THREE.Vector3(w.position.x+.35,w.position.y+1.1,w.position.z),0xeaf7ff,(Math.random()-.5)*1.4,(Math.random()-.5)*.6)}
   if(this.beam)this.beam.rotation.y=still?.5:now/2600}
  // The sun's shadows keep to where the view is, in whole steps of the shadow map so that edges don't crawl
  {const c=this.sun.shadow.camera,step=(c.right-c.left)/this.sun.shadow.mapSize.x*4,x=Math.round(this.focus.x/step)*step,z=Math.round(this.focus.z/step)*step;this.sun.target.position.set(x,0,z);this.sun.position.copy(this.sunAt).add(this.sun.target.position);this.sun.target.updateMatrixWorld()}
  // While the building drawer is up, the view slides up so KONO isn't behind it
  {const to=this.building?(narrow?.2:.1):0;this.lift=still?to:this.lift+(to-this.lift)*(1-Math.pow(.004,dt));const el=this.renderer.domElement,w=el.clientWidth,h=el.clientHeight
   if(this.lift>.002)this.camera.setViewOffset(w,h,0,Math.round(h*this.lift),w,h);else if(this.camera.view?.enabled)this.camera.clearViewOffset()}
  bendUniform.value.set(this.focus.x,this.focus.z,CURVE)
  this.water.uniforms.uTime.value=now/1000
  {const e=(now-((this.flag.userData.at as number|undefined)??-1e4))/600;this.flag.visible=e<1;if(e<1){this.flag.scale.setScalar(still?1:1.35-e*.6);(this.flag.material as THREE.MeshBasicMaterial).opacity=.95*(1-e)}}
  // Blinks, swaying trees, drifting clouds, butterflies and fireflies
  this.tickBlinks(now,glad)
  if(!still){
   const t=now/1000
   const gale=gustAt(t)*(this.o.calm?.35:1);for(const w of this.sway){w.o.rotation.z=(Math.sin(t*.9+w.p)*.026+Math.sin(t*2.3+w.p*2)*.01-.02)*(.5+gale*1.7);w.o.rotation.x=Math.sin(t*1.1+w.p)*.014*(.4+gale)}
   this.sky.offset.x=(this.sky.userData.x as number)+t*.0025
   for(const p of this.smoke){const u=(t*.16+(p.userData.p as number))%1;p.position.set(5.6+.65+Math.sin(u*4+t*.3)*.18+u*.5,3.45+u*1.9,-3.5);p.scale.setScalar(Math.sin(Math.min(1,u*1.08)*Math.PI)*1.5+.01);(p.material as THREE.MeshBasicMaterial).opacity=.92}
   this.boat.position.y=-.5+Math.sin(t*1.1)*.05;this.boat.rotation.z=Math.sin(t*.8)*.05
   this.flames.forEach((f,i)=>f.scale.set(1+Math.sin(t*9+i)*.08,1+Math.sin(t*11+i*2)*.14,1))
   for(const g of this.gulls){const a=t*.11+g.p;g.o.position.set(Math.cos(a)*(15+g.p),5.4+Math.sin(t*.7+g.p)*.5,-17+Math.sin(a)*(8+g.p));g.o.rotation.y=-a;for(const c of g.o.children)if(c.userData.wing)c.rotation.z=(c.userData.wing as number)*(.12+Math.sin(t*4.5+g.p)*.38*Math.max(0,Math.sin(t*.6+g.p)))}
   for(const f of this.koi){const a=t*.35+f.p;f.o.position.x=POND.x+Math.cos(a)*POND.rx*.58;f.o.position.z=POND.z+Math.sin(a)*POND.rz*.55;f.o.rotation.y=Math.atan2(-Math.sin(a)*POND.rx,Math.cos(a)*POND.rz)+Math.sin(t*6+f.p)*.15}
   for(const f of this.flutter){const a=t*.5+f.p;f.o.position.set(f.c.x+Math.cos(a)*f.r,f.y+.5+Math.sin(t*2.3+f.p)*.18,f.c.z+Math.sin(a*1.3)*f.r);f.o.rotation.y=-a;const flap=Math.sin(t*16+f.p)*.9;f.wings[0].rotation.z=-flap;f.wings[1].rotation.z=flap}
   for(const w of this.walkers)if(w.pastime?.kind==='stretch'){const q=Math.sin((now-w.pastime.from)/430),up=Math.max(0,q);w.body.scale.set(1.12*(1-up*.07),1.12*(1+up*.17-Math.max(0,-q)*.06),1.12*(1-up*.05));w.body.rotation.z=Math.sin((now-w.pastime.from)/860)*.14}else if(w.pastime?.kind==='hum'){const q=Math.sin(now/260);w.body.scale.set(1.12-q*.025,1.12+q*.035,1.12);w.body.rotation.z=Math.sin(now/520)*.11}else if(!w.step){const nap=w.pastime?.kind==='nap';w.body.scale.set(nap?1.17:1.12,(nap?.96:1.12)+Math.sin(t*(nap?1.4:2.2)+w.side)*(nap?.035:.02),1.12)}else w.body.scale.set(1.12,1.12,1.12)
   if(this.fireflies){const p=this.fireflies.geometry.attributes.position as THREE.BufferAttribute,a=p.array as Float32Array,base=this.fireflies.geometry.userData.base as Float32Array
    for(let i=0;i<a.length;i+=3){a[i]=base[i]+Math.sin(t*.7+i)*.5;a[i+1]=base[i+1]+Math.sin(t*1.3+i*.7)*.25;a[i+2]=base[i+2]+Math.cos(t*.6+i*1.3)*.5}
    p.needsUpdate=true;(this.fireflies.material as THREE.PointsMaterial).opacity=.75+Math.sin(t*3)*.25}
  }
  if(this.snow){const p=this.snow.geometry.attributes.position as THREE.BufferAttribute,a=p.array as Float32Array
   for(let i=0;i<a.length;i+=3){a[i+1]-=dt*((this.o.season==='winter'?1.1:.7)+(i%7)*.08);a[i]+=Math.sin(now/900+i)*dt*(this.o.season==='winter'?.2:.9);if(a[i+1]<-.4){a[i+1]=14+Math.random()*2;a[i]=this.focus.x+(Math.random()-.5)*44;a[i+2]=this.focus.z+(Math.random()-.5)*44}}
   p.needsUpdate=true}
 }
}
