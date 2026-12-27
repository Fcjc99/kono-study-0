import * as THREE from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** KONO's island as a little 3D toy diorama (World3D). Everything is modelled in code from soft, rounded
 * shapes: the land with its rounded cliffs and raised terrace, the beach and sea, chunky trees, a cottage,
 * rocks, flowers, a fence and lamps, and KONO and its friends as small figures. The world curves away from
 * the middle of the view like a rolled-up map. Light, sky and glowing windows follow the time of day; in
 * winter the island is snowy and it snows. Original shapes and colours; nothing here is stored. */

export type Phase='morning'|'afternoon'|'evening'|'night'
export type WorldFriend={id:string;name:string;lines:string[]}
export type WorldOptions={
 canvas:HTMLCanvasElement;phase:Phase;winter:boolean;still:boolean;friends:WorldFriend[]
 /** KONO's fur, matching the colour it wears (the paint shop) */
 fur:number
 onNear:(label:string|null)=>void
 onSay:(who:string,line:string)=>void
 /** Something went in KONO's pocket (just for this visit; nothing is stored) */
 onFind:(what:string,pocket:Record<string,number>)=>void
}
type Vec={x:number;z:number}
type Obstacle={x:number;z:number;r:number}
type Tree={x:number;z:number;r:number;o:THREE.Group;fruit:THREE.Group[];kind:string;shake:number}
type Pickup={o:THREE.Object3D;x:number;z:number;kind:string;y:number;vy:number;gone:number}
type Puff={o:THREE.Mesh;life:number}
type Walker={id:string;name:string;lines:string[];at:Vec;to:Vec;rest:number;body:THREE.Group;tag:THREE.Mesh;talkUntil:number;step:number}

const R=11,BEACH=1.7,CURVE=0.0058
const islandR=(a:number,r=R)=>r*(1+.06*Math.sin(3*a+.6)+.04*Math.sin(5*a+2.1)+.02*Math.sin(9*a+.3))
const ring=(r:number,n=96)=>Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2,rr=islandR(a,r);return {x:Math.cos(a)*rr,z:Math.sin(a)*rr}})
const PLATEAU_C={x:-0.5,z:-6.4}
const PLATEAU=Array.from({length:64},(_,i)=>{const a=i/64*Math.PI*2,r=4.3*(1+.07*Math.sin(2*a+1)+.04*Math.sin(4*a+.4));return {x:PLATEAU_C.x+Math.cos(a)*r*1.4,z:PLATEAU_C.z+Math.sin(a)*r*.6}})
const PLATEAU_TOP=1.3
const inside=(p:Vec,poly:Vec[])=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)hit=!hit}return hit}
const SHORE=ring(R-1.0)

const SKY:Record<Phase,{top:string;low:string;sun:number;sunI:number;hemi:number;fog:string;glow:number}>={
 morning:{top:'#9fd0ff',low:'#fff0dc',sun:0xfff1dc,sunI:2.4,hemi:1.5,fog:'#f9e8d8',glow:0},
 afternoon:{top:'#7cc2ff',low:'#e2f3ff',sun:0xfffaf0,sunI:2.7,hemi:1.6,fog:'#dcefff',glow:0},
 evening:{top:'#6a6fc4',low:'#ffc59a',sun:0xffb27a,sunI:1.9,hemi:1.1,fog:'#f0b99c',glow:.7},
 night:{top:'#141c4a',low:'#3a4690',sun:0xb8c8ff,sunI:1.05,hemi:.95,fog:'#28336f',glow:1},
}

/** Bends a material's vertices down with distance from the point the camera looks at. */
const bendUniform={value:new THREE.Vector3(0,0,CURVE)}
function bend<M extends THREE.Material>(m:M):M{
 m.onBeforeCompile=s=>{
  s.uniforms.uBend=bendUniform
  s.vertexShader='uniform vec3 uBend;\n'+s.vertexShader.replace('#include <project_vertex>',`
   vec4 mvPosition=vec4(transformed,1.0);
   #ifdef USE_INSTANCING
   mvPosition=instanceMatrix*mvPosition;
   #endif
   vec4 wp=modelMatrix*mvPosition;
   float dz=wp.z-uBend.y,dx=(wp.x-uBend.x)*.35;
   wp.y-=(dz*dz+dx*dx)*uBend.z;
   mvPosition=viewMatrix*wp;
   gl_Position=projectionMatrix*mvPosition;`)
 }
 m.customProgramCacheKey=()=>'bent'
 return m
}
/** Toon light in three soft steps, so shapes read as painted rather than rendered. */
const TOON=(()=>{const t=new THREE.DataTexture(new Uint8Array([150,150,150,255,210,210,210,255,255,255,255,255]),3,1);t.minFilter=t.magFilter=THREE.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t})()
/** A soft outline: the back faces pushed out a little and drawn in a deeper shade of the same colour. */
function ink(color:number,w:number){
 const c=new THREE.Color(color),hsl={h:0,s:0,l:0};c.getHSL(hsl)
 const pale=hsl.s<.25&&hsl.l>.8;c.setHSL(pale?.07:hsl.h,pale?.35:Math.min(1,hsl.s*.85+.12),pale?.42:hsl.l*.42)
 const m=new THREE.MeshBasicMaterial({color:c,side:THREE.BackSide})
 m.onBeforeCompile=s=>{
  s.uniforms.uBend=bendUniform
  s.vertexShader='uniform vec3 uBend;\n'+s.vertexShader.replace('#include <project_vertex>',`
   vec4 wp=modelMatrix*vec4(transformed,1.0);
   wp.xyz+=normalize(mat3(modelMatrix)*normal)*${w.toFixed(3)};
   float dz=wp.z-uBend.y,dx=(wp.x-uBend.x)*.35;
   wp.y-=(dz*dz+dx*dx)*uBend.z;
   vec4 mvPosition=viewMatrix*wp;
   gl_Position=projectionMatrix*mvPosition;`)
 }
 m.customProgramCacheKey=()=>'ink'+w
 return m
}

/** Animals as a few soft shapes: body and head colours, and what makes each one itself. */
const ANIMAL:Record<string,{body:number;head:number;belly?:number;ears?:'cat'|'bunny'|'owl'|'round';extra?:'tail'|'fluff'|'shell'|'spikes'|'frog'}>={
 cat:{body:0xf4ad62,head:0xf6b46c,belly:0xfff0dc,ears:'cat',extra:'tail'},
 fox:{body:0xee8a45,head:0xf09450,belly:0xfff6ea,ears:'cat',extra:'fluff'},
 bunny:{body:0xfaf6f2,head:0xfdf9f6,belly:0xffd9e2,ears:'bunny'},
 frog:{body:0x7fcf6a,head:0x8ad874,belly:0xe8f6c8,extra:'frog'},
 hedgehog:{body:0x9a7254,head:0xe8cfb2,extra:'spikes',ears:'round'},
 owl:{body:0xa88462,head:0xb08c6a,belly:0xf3e2c8,ears:'owl'},
 turtle:{body:0x9bd087,head:0xa6d892,extra:'shell'},
}

export class World{
 private renderer:THREE.WebGLRenderer
 private scene=new THREE.Scene()
 private camera=new THREE.PerspectiveCamera(32,1,.1,220)
 private raf=0
 private last=0
 private kono!:{group:THREE.Group;body:THREE.Group;at:Vec;yaw:number;step:number}
 private focus=new THREE.Vector3()
 private steer={x:0,y:0}
 private walkers:Walker[]=[]
 private obstacles:Obstacle[]=[]
 private water!:THREE.ShaderMaterial
 private snow:THREE.Points|null=null
 private nearLabel:string|null=null
 private nearId:string|null=null
 private nearThing:{tree?:Tree;item?:Pickup}|null=null
 private trees:Tree[]=[]
 private items:Pickup[]=[]
 private pocket:Record<string,number>={}
 private puffs:Puff[]=[]
 private puffAt=0
 private hearts:{o:THREE.Mesh;life:number}[]=[]
 private heartTex:THREE.CanvasTexture|null=null
 private o:WorldOptions
 private ro:ResizeObserver
 private stopped=false
 private mats=new Map<string,THREE.Material>()
 /** Outline weight for what's being built: thinner on the little figures */
 private inkW=.04
 private blinkers:{eyes:THREE.Object3D[];next:number}[]=[]
 private sway:{o:THREE.Object3D;p:number;faded?:boolean}[]=[]
 private sky!:THREE.CanvasTexture
 private flutter:{o:THREE.Group;wings:THREE.Object3D[];c:Vec;r:number;p:number;y:number}[]=[]
 private fireflies:THREE.Points|null=null

 constructor(o:WorldOptions){
  this.o=o
  this.renderer=new THREE.WebGLRenderer({canvas:o.canvas,antialias:true,powerPreference:'high-performance'})
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75))
  this.renderer.outputColorSpace=THREE.SRGBColorSpace
  this.renderer.toneMapping=THREE.NeutralToneMapping
  this.renderer.toneMappingExposure=1
  this.renderer.shadowMap.enabled=true
  this.renderer.shadowMap.type=THREE.PCFSoftShadowMap
  this.build()
  this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(o.canvas.parentElement??o.canvas)
  this.resize()
  this.raf=requestAnimationFrame(this.tick)
 }

 setSteer(x:number,y:number){this.steer={x,y}}
 act(){
  const th=this.nearThing
  if(th?.tree){const t=th.tree;t.shake=performance.now()
   // The fruit tumbles down round the foot of the tree, ready to pick up
   t.fruit.forEach((f,i)=>{const a=Math.atan2(this.kono.at.x-t.x,this.kono.at.z-t.z)+(i-1)*.9,d=t.r+.55;let x=t.x+Math.sin(a)*d,z=t.z+Math.cos(a)*d
    if(!this.open({x,z})){x=this.kono.at.x+(i-1)*.45;z=this.kono.at.z+.35}
    const wp=new THREE.Vector3();f.getWorldPosition(wp);t.o.remove(f);f.traverse(c=>{const m=c as THREE.Mesh;if(m.userData.solid){m.material=m.userData.solid as THREE.Material;delete m.userData.solid}else if(m.isMesh)m.visible=true});f.position.set(x,wp.y,z);this.scene.add(f)
    this.items.push({o:f,x,z,kind:t.kind,y:wp.y,vy:0,gone:0})})
   t.fruit=[];this.o.onSay('','You shook the tree. '+(t.kind==='peach'?'Peaches':'Apples')+' fell down!');this.nearLabel=null;return}
  if(th?.item){const it=th.item;it.gone=performance.now();this.pocket[it.kind]=(this.pocket[it.kind]??0)+1
   this.o.onFind(it.kind,{...this.pocket});this.nearLabel=null;return}
  const w=this.walkers.find(f=>f.id===this.nearId);if(!w)return
  w.talkUntil=performance.now()+5000;w.to={...w.at}
  w.body.rotation.y=Math.atan2(this.kono.at.x-w.at.x,this.kono.at.z-w.at.z)
  this.heart(w.at.x,w.at.z)
  this.o.onSay(w.name,w.lines[Math.floor(Math.random()*w.lines.length)]??'Hello!')
 }
 /** A little heart floats up over a friend you talk to. */
 private heart(x:number,z:number){
  if(!this.heartTex){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d')!
   g.translate(32,34);g.beginPath();g.moveTo(0,18);g.bezierCurveTo(-30,-2,-18,-28,0,-12);g.bezierCurveTo(18,-28,30,-2,0,18);g.closePath()
   g.lineWidth=6;g.strokeStyle='#fff';g.stroke();g.fillStyle='#ff6f91';g.fill();g.fillStyle='rgba(255,255,255,.7)';g.beginPath();g.ellipse(-9,-8,4,6,-.6,0,7);g.fill()
   this.heartTex=new THREE.CanvasTexture(c);this.heartTex.colorSpace=THREE.SRGBColorSpace}
  const m=new THREE.Mesh(new THREE.PlaneGeometry(.5,.5),bend(new THREE.MeshBasicMaterial({map:this.heartTex,transparent:true,depthWrite:false})))
  m.position.set(x,1.5,z);m.renderOrder=3;this.scene.add(m);this.hearts.push({o:m,life:0})
 }
 dispose(){
  this.stopped=true;cancelAnimationFrame(this.raf);this.ro.disconnect()
  this.scene.traverse(obj=>{const m=obj as THREE.Mesh;m.geometry?.dispose?.();const mats=Array.isArray(m.material)?m.material:m.material?[m.material]:[];for(const mat of mats){for(const v of Object.values(mat))if(v instanceof THREE.Texture)v.dispose();mat.dispose()}})
  this.renderer.dispose()
 }

 /** One soft (smooth-shaded) material per colour, bent with the world. */
 private soft(color:number,opts:{flat?:boolean;glow?:number}={}){
  const key=color+':'+!!opts.flat+':'+(opts.glow??0)
  let m=this.mats.get(key) as THREE.MeshToonMaterial|undefined
  if(!m){m=bend(new THREE.MeshToonMaterial({color,gradientMap:TOON,emissive:opts.glow?color:0x000000,emissiveIntensity:opts.glow??0}));this.mats.set(key,m)}
  return m
 }
 private fadedOf(m:THREE.MeshToonMaterial){
  const key='fade:'+m.uuid;let f=this.mats.get(key);if(!f){const c=m.clone();c.transparent=true;c.opacity=.32;c.depthWrite=false;bend(c);f=c;this.mats.set(key,f)}return f
 }
 private inkFor(color:number,w:number){
  const key='ink:'+color+':'+w;let m=this.mats.get(key);if(!m){m=ink(color,w);this.mats.set(key,m)}return m
 }
 private mesh(geo:THREE.BufferGeometry,color:number,opts:{flat?:boolean;glow?:number;shadow?:boolean;ink?:number|false}={}){
  // Faceted pieces (rocks, the roof): every face gets its own normal
  if(opts.flat){geo=geo.index?geo.toNonIndexed():geo;geo.computeVertexNormals()}
  const m=new THREE.Mesh(geo,this.soft(color,opts));m.castShadow=opts.shadow!==false;m.receiveShadow=true
  const w=opts.ink??(opts.shadow===false?false:this.inkW)
  if(w){const line=new THREE.Mesh(geo,this.inkFor(color,w));line.castShadow=false;m.add(line)}
  return m
 }
 /** Big glossy eyes with two shines and rosy cheeks; they blink now and then. */
 private face(g:THREE.Object3D,y:number,z:number,gap:number,r:number,cheeks=true){
  const eyes:THREE.Object3D[]=[]
  for(const side of [-1,1]){const ex=side*gap
   const e=this.mesh(new THREE.SphereGeometry(r,16,12),0x2a2030,{shadow:false});e.scale.set(1,1.3,.55);e.position.set(ex,y,z);e.userData.sy=1.3;g.add(e);eyes.push(e)
   for(const [hx,hy,hr] of [[.32,.38,.34],[-.28,-.34,.16]] as const){const hi=this.mesh(new THREE.SphereGeometry(r*hr,8,6),0xffffff,{shadow:false,glow:.8});hi.position.set(hx*r,hy*r,r*.9);e.add(hi)}
   if(cheeks){const b=this.mesh(new THREE.SphereGeometry(r*.95,12,8),0xff9fb4,{shadow:false});b.scale.set(1.3,.6,.25);b.position.set(ex*1.55,y-r*1.55,z-r*.2);g.add(b)}
  }
  this.blinkers.push({eyes,next:performance.now()+1500+Math.random()*3000})
 }
 private add(obj:THREE.Object3D,x:number,y:number,z:number){obj.position.set(x,y,z);this.scene.add(obj);return obj}

 private build(){
  const {phase,winter}=this.o,sky=SKY[phase],s=this.scene,night=phase==='night'
  this.sky=this.paintSky(phase);s.background=this.sky
  s.fog=new THREE.Fog(sky.fog,36,80)
  s.add(new THREE.HemisphereLight(winter?0xeaf2ff:0xe2f2ff,winter?0xc8d2e8:0xb7d69a,sky.hemi))
  const sun=new THREE.DirectionalLight(sky.sun,sky.sunI)
  sun.position.set(phase==='morning'?-14:phase==='evening'?15:7,24,14);sun.castShadow=true
  const big=Math.min(window.innerWidth,window.innerHeight)>700
  sun.shadow.mapSize.set(big?2048:1024,big?2048:1024);Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:60});sun.shadow.bias=-.0012;sun.shadow.normalBias=.06;sun.shadow.radius=5
  s.add(sun)
  const rnd=(()=>{let v=11;return ()=>{v=(v*16807)%2147483647;return v/2147483647}})()

  // ── The land: rounded cliffs, a beach, a raised terrace at the back, stepping stones up the middle
  const top=winter?0xf6f9ff:0xa4e27c,cliff=winter?0xdcc8b4:0xf2c896,sand=winter?0xf2ebe0:0xfbe8bc
  const shape=(pts:Vec[])=>new THREE.Shape(pts.map(p=>new THREE.Vector2(p.x,-p.z)))
  const slab=(pts:Vec[],depth:number,y:number,topColor:number,side:number,bevel:number)=>{
   const geo=new THREE.ExtrudeGeometry(shape(pts),{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:5,curveSegments:1})
   geo.rotateX(-Math.PI/2);const m=new THREE.Mesh(geo,[this.soft(topColor),this.soft(side)]);m.position.y=y-depth-bevel;m.receiveShadow=true;m.castShadow=true;s.add(m)
  }
  slab(ring(R+BEACH),.6,-.42,sand,0xdcc495,.5)
  slab(ring(R),2.0,0,top,cliff,.55)
  slab(PLATEAU,1.0,PLATEAU_TOP,top,cliff,.38)
  for(let i=0;i<6;i++){const st=this.mesh(new THREE.CylinderGeometry(.42,.46,.12,18),winter?0xd8d0c4:0xe8dcc6);this.add(st,-.4+Math.sin(i*1.3)*.5,.02,6.2-i*1.25)}

  // ── The sea, with a soft shallows colour and a gentle surf line
  this.water=new THREE.ShaderMaterial({
   uniforms:{uTime:{value:0},uBend:bendUniform,uDeep:{value:new THREE.Color(night?0x1d3a70:0x45b4dc)},uShallow:{value:new THREE.Color(night?0x35679a:0x8eeee0)},uFog:{value:new THREE.Color(sky.fog)},uR:{value:R+BEACH}},
   vertexShader:`uniform float uTime;uniform vec3 uBend;varying vec3 vW;
    void main(){vec4 wp=modelMatrix*vec4(position,1.);wp.y+=sin(wp.x*.3+uTime*.8)*.04+cos(wp.z*.35+uTime*.6)*.04;
     vW=wp.xyz;float dz=wp.z-uBend.y,dx=(wp.x-uBend.x)*.35;wp.y-=(dz*dz+dx*dx)*uBend.z;gl_Position=projectionMatrix*viewMatrix*wp;}`,
   fragmentShader:`uniform float uTime,uR;uniform vec3 uDeep,uShallow,uFog,uBend;varying vec3 vW;
    float isl(float a){return uR*(1.+.06*sin(3.*a+.6)+.04*sin(5.*a+2.1)+.02*sin(9.*a+.3));}
    void main(){float a=atan(vW.z,vW.x),d=length(vW.xz)-isl(a);
     float band=smoothstep(2.4,2.6,d+.2*sin(a*6.+uTime*.5))*.5+smoothstep(6.4,6.7,d)*.5;
     vec3 col=mix(uShallow,uDeep,band);
     float r1=abs(d-.35-.16*sin(uTime*1.2+a*7.)),r2=abs(d-1.5-.22*sin(uTime*.9+a*5.));
     float surf=(1.-smoothstep(.12,.17,r1))+(1.-smoothstep(.05,.09,r2))*.55;
     float glint=step(.985,sin(vW.x*1.7+uTime*.7)*sin(vW.z*2.1-uTime*.5))*.5;
     col=mix(col,vec3(1.),clamp(surf+glint,0.,1.));
     float far=smoothstep(30.,74.,length(vW.xz-vec2(uBend.x,uBend.y)));gl_FragColor=vec4(mix(col,uFog,far),1.);
     #include <colorspace_fragment>
    }`,
  })
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(170,170,90,90),this.water);sea.rotation.x=-Math.PI/2;sea.position.y=-.55;s.add(sea)

  // ── Trees
  const snowCap=(r:number)=>this.mesh(new THREE.SphereGeometry(r,20,12,0,Math.PI*2,0,Math.PI*.42),0xffffff)
  const roundTree=(x:number,z:number,y:number,size:number,leaf:number)=>{
   const t=new THREE.Group()
   const trunk=this.mesh(new THREE.CylinderGeometry(.16*size,.26*size,1.1*size,10),0xa0704a);trunk.position.y=.55*size;t.add(trunk)
   for(const [dx,dy,dz,r] of [[0,1.55,0,.8],[-.45,1.25,.15,.58],[.48,1.3,-.1,.6],[.05,1.95,.05,.55]] as const){
    const b=this.mesh(new THREE.IcosahedronGeometry(r*size,3),leaf);b.position.set(dx*size,dy*size,dz*size);t.add(b)
    if(winter&&dy>1.5){const cap=snowCap(r*size*1.02);cap.position.copy(b.position);t.add(cap)}
   }
   this.add(t,x,y,z);this.sway.push({o:t,p:x*1.7+z});if(!y)this.obstacles.push({x,z,r:.55*size})
   // Fruit on the trees you can reach (not in winter): shake a tree to bring it down
   if(!y&&!winter){const kind=leaf===pink?'peach':'apple',fruit:THREE.Group[]=[]
    for(const [fx,fy,fz] of [[-.45,1.15,.62],[.4,1.4,.66],[.05,1.85,.55]] as const){const f=new THREE.Group()
     const ball=this.mesh(new THREE.SphereGeometry(.15,16,12),kind==='peach'?0xffa98c:0xff5f5f,{ink:.02});ball.position.y=.15;f.add(ball)
     const leafy=this.mesh(new THREE.SphereGeometry(.06,8,6),0x5fb854,{ink:false});leafy.scale.set(1.6,.5,.8);leafy.position.set(.06,.31,0);f.add(leafy)
     f.position.set(fx*size,fy*size-.15,fz*size);t.add(f);fruit.push(f)}
    this.trees.push({x,z,r:.55*size,o:t,fruit,kind,shake:0})}
  }
  const pine=(x:number,z:number,y:number,size:number)=>{
   const t=new THREE.Group()
   const trunk=this.mesh(new THREE.CylinderGeometry(.14*size,.2*size,.6*size,8),0x8d5f3e);trunk.position.y=.3*size;t.add(trunk)
   for(const [r,h,yy] of [[1,1.3,.95],[.78,1.1,1.6],[.54,.9,2.2]] as const){
    const cone=this.mesh(new THREE.ConeGeometry(r*size,h*size,14),0x3f9a6a);cone.position.y=yy*size;t.add(cone)
    if(winter){const sc=this.mesh(new THREE.ConeGeometry(r*size*.62,h*size*.5,14),0xffffff);sc.position.y=(yy+h*.26)*size;t.add(sc)}
   }
   if(winter){const star=this.mesh(new THREE.OctahedronGeometry(.16*size,0),0xffd15a,{glow:.6});star.position.y=2.85*size;t.add(star)}
   this.add(t,x,y,z);this.sway.push({o:t,p:x*1.3-z});if(!y)this.obstacles.push({x,z,r:.7*size})
  }
  const green=winter?0x74c08e:0x78d468,pink=0xffb3cc
  roundTree(-7.6,-1.6,0,1.05,green);roundTree(-8.4,3.4,0,.95,green);roundTree(8.6,3.6,0,1,winter?green:pink)
  roundTree(-5.6,6.2,0,.9,green);roundTree(6.4,6.9,0,.85,winter?green:pink)
  roundTree(-3.6,-7.9,PLATEAU_TOP,1,winter?green:pink);roundTree(2.6,-7.6,PLATEAU_TOP,.95,green)
  pine(-.5,-6.6,PLATEAU_TOP,1.15);pine(-6.2,-4.8,0,1);pine(8.8,-.6,0,.9)

  // ── The cottage: cream walls, a peaked roof, windows and a door; the windows glow after dusk
  const house=new THREE.Group(),glow=sky.glow
  const walls=this.mesh(new THREE.BoxGeometry(2.6,1.7,2.1),0xfff1dd);walls.position.y=.85;house.add(walls)
  // A three-sided prism along the ridge, turned so its point is at the top
  const roofGeo=new THREE.CylinderGeometry(1.75,1.75,2.5,3,1);roofGeo.rotateZ(Math.PI/2);roofGeo.rotateX(-Math.PI/2)
  const roof=this.mesh(roofGeo,0xe9735d,{flat:true});roof.position.y=2.05;roof.scale.set(1.12,.62,.78);house.add(roof)
  const eave=this.mesh(new THREE.BoxGeometry(2.9,.12,2.4),0xd4604c);eave.position.y=1.72;house.add(eave)
  const door=this.mesh(new THREE.BoxGeometry(.62,1.05,.08),0x9a6440);door.position.set(0,.53,1.06);house.add(door)
  const knob=this.mesh(new THREE.SphereGeometry(.05,8,8),0xffd36a);knob.position.set(.2,.55,1.11);house.add(knob)
  for(const wx of [-.85,.85]){const w=this.mesh(new THREE.BoxGeometry(.46,.46,.06),0xfff2b0,{glow:glow*.9});w.position.set(wx,1.05,1.07);house.add(w)
   const frame=this.mesh(new THREE.BoxGeometry(.56,.08,.08),0xffffff);frame.position.set(wx,1.05,1.1);house.add(frame)}
  const chim=this.mesh(new THREE.BoxGeometry(.36,.8,.36),0xc6806a);chim.position.set(.75,2.45,-.3);house.add(chim)
  house.rotation.y=-.35;this.add(house,5.6,0,-3.2);this.obstacles.push({x:5.6,z:-3.2,r:1.9})
  if(glow){const lamp=new THREE.PointLight(0xffc477,1.6*glow,6,1.6);lamp.position.set(5.2,1.2,-2);s.add(lamp)}
  // Mailbox
  const mb=new THREE.Group(),post=this.mesh(new THREE.CylinderGeometry(.06,.07,.9,8),0x8d5f3e);post.position.y=.45;mb.add(post)
  const box=this.mesh(new THREE.CapsuleGeometry(.2,.32,4,12),0xe86a5a);box.rotation.z=Math.PI/2;box.position.y=.98;mb.add(box)
  const flag=this.mesh(new THREE.BoxGeometry(.04,.22,.1),0xffd36a);flag.position.set(.2,1.12,.12);mb.add(flag)
  this.add(mb,8.0,0,-1.2);this.obstacles.push({x:8,z:-1.2,r:.4})
  // Fence along the left shore
  for(let i=0;i<7;i++){const a=2.55+i*.13,r=R-1.6,x=Math.cos(a)*r,z=Math.sin(a)*r
   const p=this.mesh(new THREE.CylinderGeometry(.07,.08,.7,8),0xf2e2c8);this.add(p,x,.35,z);this.obstacles.push({x,z,r:.25})
   if(i<6){const a2=a+.13,x2=Math.cos(a2)*r,z2=Math.sin(a2)*r,len=Math.hypot(x2-x,z2-z)
    for(const y of [.28,.55]){const rail=this.mesh(new THREE.BoxGeometry(len,.06,.05),0xf2e2c8);rail.position.set((x+x2)/2,y,(z+z2)/2);rail.rotation.y=-Math.atan2(z2-z,x2-x);s.add(rail)}}}
  // Lamp posts that light up after dusk
  for(const [x,z] of [[-2.2,2.8],[2.6,4.2],[3.4,-1.2]] as const){
   const lp=new THREE.Group(),pole=this.mesh(new THREE.CylinderGeometry(.06,.08,1.4,10),0x8fa6dc);pole.position.y=.7;lp.add(pole)
   const bulb=this.mesh(new THREE.SphereGeometry(.17,14,10),0xfff0b8,{glow:.25+glow*.9});bulb.position.y=1.5;lp.add(bulb)
   const hat=this.mesh(new THREE.ConeGeometry(.24,.18,12),0x8fa6dc);hat.position.y=1.67;lp.add(hat)
   this.add(lp,x,0,z);this.obstacles.push({x,z,r:.25})
   if(glow){const l=new THREE.PointLight(0xffd08a,1.1*glow,4.5,1.8);l.position.set(x,1.5,z);s.add(l)}
  }
  // Rocks, faceted, round the shore and a few inland
  const stone=winter?0xc9ccd6:0xb8b0a4
  for(let i=0;i<20;i++){const a=rnd()*Math.PI*2,r=islandR(a,R+BEACH*.5),size=.3+rnd()*.5
   const m=this.mesh(new THREE.IcosahedronGeometry(size,0),stone,{flat:true});m.position.set(Math.cos(a)*r,-.3,Math.sin(a)*r);m.rotation.set(rnd()*3,rnd()*3,rnd()*3);m.scale.y=.75;s.add(m)}
  for(const [x,z,size] of [[-6.2,1.4,.55],[4.4,2.2,.42],[-2.4,7.0,.38]] as const){const m=this.mesh(new THREE.IcosahedronGeometry(size,0),stone,{flat:true});m.scale.y=.7;this.add(m,x,size*.3,z);if(winter){const cap=snowCap(size*.85);cap.scale.y=.6;this.add(cap,x,size*.45,z)}this.obstacles.push({x,z,r:size+.3})}
  // Shells along the shore to pick up, and a little wooden jetty out into the sea
  for(let i=0;i<6;i++){const a=.35+i*1.05+rnd()*.3,r=islandR(a,R-1.5),x=Math.cos(a)*r,z=Math.sin(a)*r;if(!this.open({x,z},.2))continue
   const sh=new THREE.Group(),col=[0xffc6d0,0xfff0dc,0xffd9a8][i%3]
   const cap=this.mesh(new THREE.SphereGeometry(.17,12,8,0,Math.PI*2,0,Math.PI/2),col,{ink:.018});cap.scale.set(1,.45,.85);sh.add(cap)
   for(const rx of [-.08,0,.08]){const rib=this.mesh(new THREE.CylinderGeometry(.012,.012,.3,4),col,{ink:false,shadow:false});rib.rotation.x=Math.PI/2;rib.rotation.y=rx*4;rib.position.y=.06;sh.add(rib)}
   sh.rotation.y=rnd()*6;sh.position.set(x,.02,z);s.add(sh);this.items.push({o:sh,x,z,kind:'shell',y:.02,vy:0,gone:0})}
  {const a=1.2,jetty=new THREE.Group(),wood=winter?0xcaa58a:0xd9a877
   for(let i=0;i<7;i++){const plank=this.mesh(new THREE.BoxGeometry(1.5,.12,.42),i%2?wood:0xcf9c6c,{ink:.025});plank.position.set(0,.05,i*.48);jetty.add(plank)}
   for(const [px,pz] of [[-.72,.9],[.72,.9],[-.72,2.8],[.72,2.8]] as const){const post=this.mesh(new THREE.CylinderGeometry(.09,.1,1.2,8),0xa87a52,{ink:.025});post.position.set(px,-.3,pz);jetty.add(post)}
   const r=islandR(a,R+.3);jetty.position.set(Math.cos(a)*r,-.1,Math.sin(a)*r);jetty.rotation.y=Math.PI/2-a;s.add(jetty)}
  // Flowers and bushes, or snow mounds, presents and a snowman in winter
  if(!winter){
   const petals=[0xffffff,0xffd45e,0xff9fb8,0xc9a2ff],byColour=petals.map(()=>[] as THREE.BufferGeometry[]),hearts:THREE.BufferGeometry[]=[],stems:THREE.BufferGeometry[]=[],tufts:THREE.BufferGeometry[]=[]
   for(let i=0;i<60;i++){const a=rnd()*Math.PI*2,r=2+rnd()*(R-3.5),x=Math.cos(a)*r,z=Math.sin(a)*r;if(!this.open({x,z}))continue
    stems.push(new THREE.CylinderGeometry(.025,.025,.28,5).translate(x,.14,z))
    for(let k=0;k<5;k++){const pa=k/5*Math.PI*2;byColour[i%4].push(new THREE.SphereGeometry(.075,10,8).scale(1,.55,1).translate(x+Math.cos(pa)*.085,.3,z+Math.sin(pa)*.085))}
    hearts.push(new THREE.SphereGeometry(.055,10,8).translate(x,.32,z))}
   for(let i=0;i<110;i++){const a=rnd()*Math.PI*2,r=1.5+rnd()*(R-2.5),x=Math.cos(a)*r,z=Math.sin(a)*r;if(!this.open({x,z}))continue
    for(const [dx,lean] of [[-.07,.35],[0,0],[.07,-.35]] as const)tufts.push(new THREE.ConeGeometry(.045,.26,4).translate(0,.13,0).rotateZ(lean).translate(x+dx,0,z))}
   const merged=(list:THREE.BufferGeometry[],color:number,ink:number|false=.025)=>{if(!list.length)return;const m=this.mesh(mergeGeometries(list),color,{ink});m.castShadow=false;s.add(m);for(const g of list)g.dispose()}
   petals.forEach((c,i)=>merged(byColour[i],c));merged(hearts,0xffc23d);merged(stems,0x5fae4c,false);merged(tufts,0x5fb854,false)
   for(const [x,z] of [[-4.2,-2.8],[1.6,-3.4],[7.2,1.6]] as const){const b=new THREE.Group();for(const [dx,dz,r] of [[0,0,.45],[.42,.1,.34],[-.38,.12,.32]] as const){const m=this.mesh(new THREE.IcosahedronGeometry(r,3),0x66c866);m.position.set(dx,r*.8,dz);b.add(m)}this.add(b,x,0,z);this.obstacles.push({x,z,r:.7})}
  }else{
   for(let i=0;i<16;i++){const a=rnd()*Math.PI*2,r=2+rnd()*(R-3.5),x=Math.cos(a)*r,z=Math.sin(a)*r;if(!this.open({x,z}))continue;const m=this.mesh(new THREE.SphereGeometry(.3+rnd()*.35,16,10,0,Math.PI*2,0,Math.PI/2),0xffffff);m.scale.y=.45;this.add(m,x,0,z)}
   for(const [x,z,col,size] of [[.5,-5.4,0xe86a5a,.32],[-1.4,-5.5,0x6fa8e8,.26],[1.4,-5.9,0xffd15a,.24]] as const){const p=new THREE.Group(),b=this.mesh(new THREE.BoxGeometry(size*2,size*1.6,size*2),col);b.position.y=size*.8;p.add(b);const rib=this.mesh(new THREE.BoxGeometry(size*2.05,size*1.65,size*.4),0xffffff);rib.position.y=size*.8;p.add(rib);p.rotation.y=rnd()*2;this.add(p,x,PLATEAU_TOP,z)}
   const sm=new THREE.Group(),body=this.mesh(new THREE.SphereGeometry(.55,20,14),0xffffff);body.position.y=.5;sm.add(body)
   const head=this.mesh(new THREE.SphereGeometry(.38,20,14),0xffffff);head.position.y=1.25;sm.add(head)
   const nose=this.mesh(new THREE.ConeGeometry(.07,.32,10),0xff8a3c);nose.rotation.x=Math.PI/2;nose.position.set(0,1.25,.48);sm.add(nose)
   for(const ex of [-.13,.13]){const e=this.mesh(new THREE.SphereGeometry(.045,8,8),0x2a2430);e.position.set(ex,1.37,.33);sm.add(e)}
   const scarf=this.mesh(new THREE.TorusGeometry(.33,.08,8,20),0xe86a5a);scarf.rotation.x=Math.PI/2;scarf.position.y=.95;sm.add(scarf)
   const hat=this.mesh(new THREE.CylinderGeometry(.22,.26,.32,16),0x3d4a7a);hat.position.y=1.68;sm.add(hat)
   this.add(sm,-2.6,0,3.1);this.obstacles.push({x:-2.6,z:3.1,r:.6})
  }

  // ── KONO, a soft cream puff
  const k=new THREE.Group(),kb=new THREE.Group(),cream=this.o.fur
  this.inkW=.026
  const body=this.mesh(new THREE.SphereGeometry(.52,28,20),cream);body.scale.set(1,.9,1);body.position.y=.5;kb.add(body)
  // Fluffy tufts round its sides and back (never over its face)
  for(let i=0;i<14;i++){const a=i/14*Math.PI*2;if(Math.sin(a)>.35)continue;const tuft=this.mesh(new THREE.SphereGeometry(.15,12,10),cream);tuft.position.set(Math.cos(a)*.47,.52+Math.sin(i*1.7)*.12+(i%2)*.1,Math.sin(a)*.47);kb.add(tuft)}
  for(const [x,y] of [[-.12,.9],[0,.98],[.12,.9]] as const){const t=this.mesh(new THREE.SphereGeometry(.14,12,10),cream);t.position.set(x,y,0);kb.add(t)}
  this.face(kb,.6,.47,.17,.085)
  const mouth=this.mesh(new THREE.TorusGeometry(.045,.012,6,12,Math.PI),0x2a2228,{shadow:false});mouth.rotation.z=Math.PI;mouth.position.set(0,.5,.5);kb.add(mouth)
  for(const fx of [-.2,.2]){const f=this.mesh(new THREE.SphereGeometry(.12,12,8),0xff9e4a);f.scale.set(1,.55,1.3);f.position.set(fx,.06,.12);kb.add(f)}
  k.add(kb);this.add(k,0,0,1.5);this.inkW=.04
  this.kono={group:k,body:kb,at:{x:0,z:1.5},yaw:0,step:0}

  // ── Friends
  const spots=[{x:-4,z:-1},{x:3,z:1.5},{x:-1.5,z:4.5}]
  this.inkW=.024
  this.o.friends.forEach((f,i)=>{
   const at=spots[i%spots.length],fig=f.id==='duck'?this.duck():this.animal(f.id)
   this.add(fig,at.x,0,at.z)
   this.walkers.push({...f,at:{...at},to:{...at},rest:1+i,body:fig,tag:this.nameTag(f.name),talkUntil:0,step:0})
  })
  this.inkW=.04

  // ── Butterflies by day, fireflies after dusk
  if(!winter&&!night&&phase!=='evening')for(let i=0;i<4;i++){
   const col=[0xffa3c4,0xffe07a,0xb9a6ff,0x9fe0ff][i],mat=bend(new THREE.MeshBasicMaterial({color:col,side:THREE.DoubleSide}))
   const o=new THREE.Group(),wings:THREE.Object3D[]=[]
   for(const side of [-1,1]){const w=new THREE.Mesh(new THREE.CircleGeometry(.13,12).translate(side*.13,0,0).scale(1,1.25,1),mat);w.rotation.x=-Math.PI/2;const pivot=new THREE.Group();pivot.add(w);o.add(pivot);wings.push(pivot)}
   s.add(o);this.flutter.push({o,wings,c:{x:[-3,4,-6,2][i],z:[2,4,-1,-2][i]},r:1.2+i*.3,p:i*1.7,y:.9+(i%2)*.4})
  }
  if(glow&&!this.o.still){
   const n=46,pos=new Float32Array(n*3);for(let i=0;i<n;i++){const a=rnd()*Math.PI*2,r=rnd()*(R-1.5);pos[i*3]=Math.cos(a)*r;pos[i*3+1]=.4+rnd()*1.6;pos[i*3+2]=Math.sin(a)*r}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.userData.base=pos.slice()
   const dot=document.createElement('canvas');dot.width=dot.height=32;const dg=dot.getContext('2d')!,rg=dg.createRadialGradient(16,16,0,16,16,15);rg.addColorStop(0,'rgba(255,250,190,1)');rg.addColorStop(.35,'rgba(255,226,120,.8)');rg.addColorStop(1,'rgba(255,220,100,0)');dg.fillStyle=rg;dg.fillRect(0,0,32,32)
   this.fireflies=new THREE.Points(geo,new THREE.PointsMaterial({map:new THREE.CanvasTexture(dot),size:.32,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));s.add(this.fireflies)
  }

  if(winter&&!this.o.still){
   const n=700,pos=new Float32Array(n*3);for(let i=0;i<n;i++){pos[i*3]=(rnd()-.5)*44;pos[i*3+1]=rnd()*16;pos[i*3+2]=(rnd()-.5)*44}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3))
   const dot=document.createElement('canvas');dot.width=dot.height=32;const dg=dot.getContext('2d')!,rg=dg.createRadialGradient(16,16,0,16,16,15);rg.addColorStop(0,'rgba(255,255,255,1)');rg.addColorStop(1,'rgba(255,255,255,0)');dg.fillStyle=rg;dg.fillRect(0,0,32,32)
   this.snow=new THREE.Points(geo,new THREE.PointsMaterial({map:new THREE.CanvasTexture(dot),color:0xffffff,size:.16,transparent:true,depthWrite:false}));s.add(this.snow)
  }
 }

 private animal(id:string){
  const a=ANIMAL[id]??ANIMAL.cat,g=new THREE.Group()
  const body=this.mesh(new THREE.SphereGeometry(.28,20,14),a.body);body.scale.set(1,.9,1.05);body.position.y=.27;g.add(body)
  if(a.belly){const b=this.mesh(new THREE.SphereGeometry(.18,16,12),a.belly,{ink:false});b.scale.set(1,.95,.5);b.position.set(0,.26,.2);g.add(b)}
  const head=this.mesh(new THREE.SphereGeometry(.4,24,16),a.head);head.scale.set(1.06,.94,1);head.position.set(0,.78,.06);g.add(head)
  if(a.belly&&a.extra!=='frog'){const muzzle=this.mesh(new THREE.SphereGeometry(.15,14,10),a.belly,{ink:false});muzzle.scale.set(1.25,.8,.6);muzzle.position.set(0,.66,.38);g.add(muzzle)}
  this.face(g,.82,.41,.15,.06)
  const nose=this.mesh(new THREE.SphereGeometry(.04,8,6),0x6a3a3a,{shadow:false});nose.scale.set(1.3,.9,1);nose.position.set(0,.7,.47);g.add(nose)
  if(a.ears==='cat')for(const ex of [-.16,.16]){const ear=this.mesh(new THREE.ConeGeometry(.1,.2,4),a.head);ear.position.set(ex*1.3,1.13,.02);ear.rotation.z=-ex*.9;ear.scale.set(1.2,1.1,1);g.add(ear)}
  if(a.ears==='bunny')for(const ex of [-.1,.1]){const ear=this.mesh(new THREE.CapsuleGeometry(.06,.36,4,8),a.head);ear.position.set(ex*1.2,1.36,0);ear.rotation.z=-ex*1.3;ear.scale.set(1.15,1.1,1);g.add(ear)}
  if(a.ears==='owl')for(const ex of [-.16,.16]){const ear=this.mesh(new THREE.ConeGeometry(.07,.16,4),a.body);ear.position.set(ex*1.3,1.15,.04);g.add(ear)}
  if(a.ears==='round')for(const ex of [-.18,.18]){const ear=this.mesh(new THREE.SphereGeometry(.07,8,6),a.body);ear.position.set(ex*1.4,1.1,.02);g.add(ear)}
  if(a.extra==='tail'||a.extra==='fluff'){const t=this.mesh(new THREE.CapsuleGeometry(a.extra==='fluff'?.1:.05,.4,4,8),a.body);t.position.set(0,.45,-.42);t.rotation.x=-.9;g.add(t)
   if(a.extra==='fluff'){const tip=this.mesh(new THREE.SphereGeometry(.1,10,8),0xffffff);tip.position.set(0,.62,-.6);g.add(tip)}}
  if(a.extra==='shell'){const sh=this.mesh(new THREE.SphereGeometry(.42,18,10,0,Math.PI*2,0,Math.PI/2),0x6f9e5a,{flat:true});sh.position.y=.3;sh.scale.set(1,.75,1.15);g.add(sh)}
  if(a.extra==='spikes')for(let i=0;i<10;i++){const sp=this.mesh(new THREE.ConeGeometry(.07,.22,5),0x6e4c34);const ang=i/10*Math.PI*1.4-.2;sp.position.set(Math.cos(ang*2)*.22,.45+Math.sin(i)*.06,-.12-Math.abs(Math.sin(ang))*.18);sp.rotation.x=-1.1;g.add(sp)}
  if(a.extra==='frog')for(const ex of [-.14,.14]){const bump=this.mesh(new THREE.SphereGeometry(.09,10,8),a.head);bump.position.set(ex*1.2,1.1,.12);g.add(bump)}
  for(const fx of [-.15,.15])for(const fz of [-.18,.18]){const foot=this.mesh(new THREE.SphereGeometry(.07,8,6),a.body);foot.scale.y=.6;foot.position.set(fx,.04,fz);g.add(foot)}
  g.scale.setScalar(1.05);return g
 }
 private duck(){
  const g=new THREE.Group()
  const body=this.mesh(new THREE.SphereGeometry(.3,20,14),0xfaf7f0);body.scale.set(1,.85,1.2);body.position.y=.28;g.add(body)
  const tail=this.mesh(new THREE.ConeGeometry(.12,.25,8),0xfaf7f0);tail.rotation.x=-1.9;tail.position.set(0,.42,-.45);g.add(tail)
  const head=this.mesh(new THREE.SphereGeometry(.36,22,14),0x3c9a6a);head.position.set(0,.8,.14);g.add(head)
  const collar=this.mesh(new THREE.TorusGeometry(.17,.04,6,16),0xffffff);collar.rotation.x=Math.PI/2;collar.position.set(0,.5,.16);g.add(collar)
  const beak=this.mesh(new THREE.CapsuleGeometry(.07,.12,4,8),0xffa53c);beak.rotation.x=Math.PI/2;beak.scale.set(1.5,1,.9);beak.position.set(0,.7,.5);g.add(beak)
  this.face(g,.86,.44,.14,.055)
  for(const fx of [-.13,.13]){const f=this.mesh(new THREE.SphereGeometry(.08,8,6),0xffa53c);f.scale.set(1,.4,1.4);f.position.set(fx,.03,.08);g.add(f)}
  g.scale.setScalar(1.05);return g
 }
 private nameTag(name:string){
  const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d')!
  g.font='800 30px system-ui, sans-serif';const w=Math.min(240,g.measureText(name).width+40)
  g.fillStyle='rgba(255,252,244,.95)';g.beginPath();g.roundRect((256-w)/2,10,w,44,22);g.fill();g.fillStyle='#5a4636';g.textAlign='center';g.textBaseline='middle';g.fillText(name,128,33)
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.38),bend(new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false})));m.renderOrder=2;this.scene.add(m);return m
 }

 private open(p:Vec,margin=0){
  if(!inside(p,SHORE)||inside(p,PLATEAU))return false
  return this.obstacles.every(o=>Math.hypot(p.x-o.x,p.z-o.z)>o.r+margin)
 }
 /** The sky as a painting: a soft gradient with puffy outlined clouds (and stars at night), cropped to cover the view. */
 private paintSky(phase:Phase){
  const sky=SKY[phase],S=1024,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d')!
  const grad=g.createLinearGradient(0,0,0,S);grad.addColorStop(0,sky.top);grad.addColorStop(.32,sky.low);grad.addColorStop(1,sky.low);g.fillStyle=grad;g.fillRect(0,0,S,S)
  const night=phase==='night',dusk=phase==='evening'
  if(night){let v=7;const r=()=>{v=(v*16807)%2147483647;return v/2147483647};g.fillStyle='#fff8d8';for(let i=0;i<90;i++){const x=r()*S,y=r()*S*.3,z=.8+r()*1.8;g.globalAlpha=.4+r()*.6;g.beginPath();g.arc(x,y,z,0,7);g.fill()}g.globalAlpha=1}
  const fill=night?'#5a63a8':dusk?'#ffe1cf':'#ffffff',shade=night?'#4a5294':dusk?'#f4bfa8':'#dcecff',line=night?'#3a4180':dusk?'#d98f86':'#a9c8ef'
  const puffs=[[0,0,52],[58,8,40],[-56,10,38],[24,-30,40],[-22,-24,34],[96,22,26],[-92,24,24]]
  const cloud=(cx:number,cy:number,k:number)=>{for(const dx of [-S,0,S]){const at=(f:(x:number,y:number,r:number)=>void)=>{for(const [x,y,r] of puffs)f(cx+dx+x*k,cy+y*k,r*k)}
   g.fillStyle=line;at((x,y,r)=>{g.beginPath();g.arc(x,y,r+4,0,7);g.fill()})
   g.fillStyle=shade;at((x,y,r)=>{g.beginPath();g.arc(x,y,r,0,7);g.fill()})
   g.fillStyle=fill;at((x,y,r)=>{g.beginPath();g.arc(x-r*.12,y-r*.2,r*.82,0,7);g.fill()})}}
  for(const [x,y,k] of [[120,70,.8],[470,150,1],[820,60,.7],[300,250,.6],[700,230,.75],[960,190,.55]] as const)cloud(x,y,k)
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.userData.x=0;return t
 }
 private resize(){
  const el=this.o.canvas.parentElement??this.o.canvas,w=el.clientWidth||1,h=el.clientHeight||1
  this.renderer.setSize(w,h,false);this.camera.aspect=w/h
  this.camera.fov=w/h<.8?44:32;this.camera.updateProjectionMatrix()
  // Cover the view with the square sky painting, keeping its top (where the clouds are)
  const a=w/h;if(a<1){this.sky.repeat.set(a,1);this.sky.userData.x=(1-a)/2;this.sky.offset.set((1-a)/2,0)}else{this.sky.repeat.set(1,1/a);this.sky.userData.x=0;this.sky.offset.set(0,1-1/a)}
 }

 private tick=(now:number)=>{
  if(this.stopped)return
  this.raf=requestAnimationFrame(this.tick)
  if(document.hidden){this.last=now;return}
  const dt=Math.min(.1,this.last?(now-this.last)/1000:0),first=!this.last;this.last=now
  const k=this.kono,still=this.o.still
  // KONO walks where the stick points, turning to face the way it goes, with a little hop in its step
  const len=Math.hypot(this.steer.x,this.steer.y)
  if(len>.15){
   const sx=this.steer.x/Math.max(1,len),sz=this.steer.y/Math.max(1,len),step=4*dt
   const tryAt=(p:Vec)=>this.open(p)&&(k.at=p,true)
   void(tryAt({x:k.at.x+sx*step,z:k.at.z+sz*step})||tryAt({x:k.at.x+sx*step,z:k.at.z})||tryAt({x:k.at.x,z:k.at.z+sz*step}))
   const want=Math.atan2(sx,sz);let d=want-k.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));k.yaw+=still?d:d*Math.min(1,dt*12)
   k.step+=dt*10
  }else k.step=0
  const hop=still||!k.step?0:Math.abs(Math.sin(k.step))*.12
  k.group.position.set(k.at.x,hop,k.at.z);k.group.rotation.y=k.yaw
  k.body.scale.set(1+hop*.4,1-hop*.5,1+hop*.4)
  // Friends amble about, stop now and then, and turn to whoever's talking to them
  let near:Walker|null=null,nearD=1.9
  // Walking kicks up little puffs of dust (or snow)
  if(k.step&&!still&&now-this.puffAt>170){this.puffAt=now
   const p=this.puffs.find(f=>f.life>=1)??(()=>{const o=new THREE.Mesh(new THREE.IcosahedronGeometry(.12,1),bend(new THREE.MeshBasicMaterial({color:this.o.winter?0xffffff:0xfff4dc,transparent:true,depthWrite:false})));this.scene.add(o);const f={o,life:1};this.puffs.push(f);return f})()
   p.life=0;p.o.position.set(k.at.x-Math.sin(k.yaw)*.3+(Math.random()-.5)*.2,.08,k.at.z-Math.cos(k.yaw)*.3)}
  for(const p of this.puffs){if(p.life>=1){p.o.visible=false;continue}p.life=Math.min(1,p.life+dt*2.4);p.o.visible=true;p.o.scale.setScalar(.6+p.life*1.2);p.o.position.y+=dt*.25;(p.o.material as THREE.MeshBasicMaterial).opacity=.75*(1-p.life)}
  for(const h of this.hearts){h.life+=dt;h.o.position.y+=dt*.5;h.o.scale.setScalar(Math.min(1,h.life*5));(h.o.material as THREE.MeshBasicMaterial).opacity=Math.max(0,1-Math.max(0,h.life-1)*1.5);h.o.quaternion.copy(this.camera.quaternion)}
  this.hearts=this.hearts.filter(h=>{if(h.life<2){return true}this.scene.remove(h.o);h.o.geometry.dispose();(h.o.material as THREE.Material).dispose();return false})
  // A tree between the camera and KONO turns see-through, so KONO is never lost behind it
  for(const w of this.sway){const o=w.o,dz=o.position.z-k.at.z,hide=o.position.y<.1&&dz>-.2&&dz<4&&Math.abs(o.position.x-k.at.x)<1.5
   if(hide!==!!w.faded){w.faded=hide;o.traverse(c=>{const m=c as THREE.Mesh;if(!m.isMesh)return
    const mat=m.material as THREE.Material;if(mat.side===THREE.BackSide){m.visible=!hide;return}
    if(hide){m.userData.solid=mat;m.material=this.fadedOf(mat as THREE.MeshToonMaterial)}else if(m.userData.solid)m.material=m.userData.solid as THREE.Material})}}
  // Trees wobble when shaken; fruit falls and bounces; picked-up things pop into the pocket
  for(const t of this.trees){const e=(now-t.shake)/1000;if(t.shake&&e<.7&&!still)t.o.rotation.z+=Math.sin(e*40)*.06*(1-e/.7)}
  for(const it of this.items){
   if(it.gone){const e=(now-it.gone)/250;it.o.scale.setScalar(Math.max(0,1+e*.6-e*e*1.6));it.o.position.y=it.y+e*.5;if(e>1)it.o.visible=false;continue}
   if(it.y>.02||it.vy){it.vy-=dt*14;it.y+=it.vy*dt;if(it.y<=.02){it.y=.02;it.vy=Math.abs(it.vy)>1.2?-it.vy*.35:0}it.o.position.y=it.y}
  }
  this.items=this.items.filter(it=>it.o.visible)
  let thing:{tree?:Tree;item?:Pickup}|null=null,thingD=Infinity
  for(const it of this.items){if(it.gone)continue;const d=Math.hypot(it.x-k.at.x,it.z-k.at.z);if(d<.95&&d<thingD){thingD=d;thing={item:it}}}
  if(!thing)for(const t of this.trees){if(!t.fruit.length)continue;const d=Math.hypot(t.x-k.at.x,t.z-k.at.z)-t.r;if(d<1&&d<thingD){thingD=d;thing={tree:t}}}
  for(const w of this.walkers){
   if(now>w.talkUntil){
    const dx=w.to.x-w.at.x,dz=w.to.z-w.at.z,d=Math.hypot(dx,dz)
    if(d<.05){w.step=0;w.rest-=dt;if(w.rest<=0){for(let i=0;i<12;i++){const a=Math.random()*Math.PI*2,r=Math.random()*(R-3),p={x:Math.cos(a)*r,z:Math.sin(a)*r};if(this.open(p,.4)&&Math.hypot(p.x-w.at.x,p.z-w.at.z)<6){w.to=p;break}}w.rest=2+Math.random()*4}}
    else if(!still){const st=Math.min(d,1.2*dt),p={x:w.at.x+dx/d*st,z:w.at.z+dz/d*st};if(this.open(p)){w.at=p;w.body.rotation.y=Math.atan2(dx,dz);w.step+=dt*9}else w.to={...w.at}}
   }
   w.body.position.set(w.at.x,still?0:Math.abs(Math.sin(w.step))*.08,w.at.z)
   w.tag.position.set(w.at.x,1.82,w.at.z)
   const d=Math.hypot(w.at.x-k.at.x,w.at.z-k.at.z);if(d<nearD){nearD=d;near=w}
  }
  const pick=(n:string)=>n==='shell'?'Pick up the shell':'Pick up the '+n
  // A friend right beside KONO comes first; otherwise the nearest thing to pick up or shake
  const useThing=thing&&(!near||nearD>1.1)
  const label=useThing?(thing!.item?pick(thing!.item.kind):'Shake the tree'):near?'Talk to '+near.name:null
  this.nearThing=useThing?thing:null
  if(label!==this.nearLabel){this.nearLabel=label;this.nearId=near?.id??null;this.o.onNear(label)}
  // The camera follows KONO from above and behind; the world bends away from where it looks
  const want=new THREE.Vector3(k.at.x*.82,0,k.at.z*.8+.6)
  if(still||first)this.focus.copy(want);else this.focus.lerp(want,1-Math.pow(.02,dt))
  const narrow=this.camera.aspect<.8
  this.camera.position.set(this.focus.x,narrow?15:11.5,this.focus.z+(narrow?15:14.5))
  this.camera.lookAt(this.focus.x,.4,this.focus.z-(narrow?5.5:1.6))
  bendUniform.value.set(this.focus.x,this.focus.z,CURVE)
  this.water.uniforms.uTime.value=now/1000
  // Blinks, swaying trees, drifting clouds, butterflies and fireflies
  for(const b of this.blinkers){const left=b.next-now,shut=left<0&&left>-130;for(const e of b.eyes)e.scale.y=(e.userData.sy as number)*(shut?.12:1);if(left<=-130)b.next=now+2200+Math.random()*3800}
  if(!still){
   const t=now/1000
   for(const w of this.sway)w.o.rotation.z=Math.sin(t*.9+w.p)*.022
   this.sky.offset.x=(this.sky.userData.x as number)+t*.0025
   for(const f of this.flutter){const a=t*.5+f.p;f.o.position.set(f.c.x+Math.cos(a)*f.r,f.y+.5+Math.sin(t*2.3+f.p)*.18,f.c.z+Math.sin(a*1.3)*f.r);f.o.rotation.y=-a;const flap=Math.sin(t*16+f.p)*.9;f.wings[0].rotation.z=flap;f.wings[1].rotation.z=-flap}
   for(const w of this.walkers)if(!w.step)w.body.scale.set(1.05,1.05+Math.sin(t*2.2+w.rest)*.018,1.05)
   if(!k.step)k.body.scale.set(1,1+Math.sin(t*2)*.02,1)
   if(this.fireflies){const p=this.fireflies.geometry.attributes.position as THREE.BufferAttribute,a=p.array as Float32Array,base=this.fireflies.geometry.userData.base as Float32Array
    for(let i=0;i<a.length;i+=3){a[i]=base[i]+Math.sin(t*.7+i)*.5;a[i+1]=base[i+1]+Math.sin(t*1.3+i*.7)*.25;a[i+2]=base[i+2]+Math.cos(t*.6+i*1.3)*.5}
    p.needsUpdate=true;(this.fireflies.material as THREE.PointsMaterial).opacity=.75+Math.sin(t*3)*.25}
  }
  if(this.snow){const p=this.snow.geometry.attributes.position as THREE.BufferAttribute,a=p.array as Float32Array
   for(let i=0;i<a.length;i+=3){a[i+1]-=dt*(1.1+(i%7)*.08);a[i]+=Math.sin(now/900+i)*dt*.2;if(a[i+1]<-.4){a[i+1]=14+Math.random()*2;a[i]=this.focus.x+(Math.random()-.5)*44;a[i+2]=this.focus.z+(Math.random()-.5)*44}}
   p.needsUpdate=true}
  this.renderer.render(this.scene,this.camera)
 }
}
