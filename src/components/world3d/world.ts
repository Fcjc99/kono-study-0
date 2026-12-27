import * as THREE from 'three'

/** KONO's island as a little 3D diorama (World3D). The land, cliffs, beach, rocks and sea are modelled; KONO,
 * its friends and the island's pieces are the approved 2D art standing up in it as cut-outs, each with a soft
 * shadow. The world curves away from the middle of the view like a rolled-up map, so the horizon drops off
 * and near things feel close. Light, sky and the art's own variants follow the time of day; in winter the
 * island is snowy and it snows. Everything here is drawn by code; nothing is stored. */

export type Phase='morning'|'afternoon'|'evening'|'night'
export type WorldFriend={id:string;name:string;lines:string[]}
export type WorldOptions={
 canvas:HTMLCanvasElement;phase:Phase;winter:boolean;still:boolean;friends:WorldFriend[]
 /** KONO's art for a pose name (in its own colour). */
 konoSrc:(pose:string)=>string
 onNear:(label:string|null)=>void
 onSay:(who:string,line:string)=>void
}
type Vec={x:number;z:number}
type Obstacle={x:number;z:number;r:number}
type Walker={id:string;name:string;lines:string[];at:Vec;to:Vec;rest:number;right:boolean;mesh:THREE.Mesh;shadow:THREE.Mesh;tag:THREE.Mesh;talkUntil:number}

const R=11,BEACH=1.6,CURVE=0.0062
const islandR=(a:number,r=R)=>r*(1+.07*Math.sin(3*a+.6)+.045*Math.sin(5*a+2.1)+.025*Math.sin(9*a+.3))
const ring=(r:number,n=72,f=islandR)=>Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2,rr=f(a,r);return {x:Math.cos(a)*rr,z:Math.sin(a)*rr}})
const PLATEAU_C={x:-0.5,z:-6.2},plateauR=(a:number)=>4.3*(1+.08*Math.sin(2*a+1)+.05*Math.sin(4*a+.4))
const PLATEAU=Array.from({length:40},(_,i)=>{const a=i/40*Math.PI*2,r=plateauR(a);return {x:PLATEAU_C.x+Math.cos(a)*r*1.35,z:PLATEAU_C.z+Math.sin(a)*r*.62}})
const PLATEAU_TOP=1.35
const inside=(p:Vec,poly:Vec[])=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)hit=!hit}return hit}
const SHORE=ring(R-1.05)

const SKY:Record<Phase,{top:string;low:string;sun:number;sunI:number;hemi:number;tint:number;fog:string}>={
 morning:{top:'#86bff5',low:'#ffe3c8',sun:0xfff0d6,sunI:2.3,hemi:1.05,tint:0xffffff,fog:'#f6dccb'},
 afternoon:{top:'#5fa9f2',low:'#cfe9ff',sun:0xffffff,sunI:2.6,hemi:1.15,tint:0xffffff,fog:'#cfe5f7'},
 evening:{top:'#4b4f9c',low:'#ffb27a',sun:0xffa765,sunI:1.6,hemi:.8,tint:0xffe2cc,fog:'#e7a989'},
 night:{top:'#0b1030',low:'#28306a',sun:0x9fb2ff,sunI:.55,hemi:.42,tint:0x98a6da,fog:'#1d2350'},
}
const artPhase=(p:Phase)=>p
const stripPhase=(p:Phase)=>p==='night'?'night':'afternoon'

/** Bends a material's vertices down with distance (front to back) from the point the camera looks at. */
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
function toonRamp(){const t=new THREE.DataTexture(new Uint8Array([90,170,255]),3,1,THREE.RedFormat);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t}

export class World{
 private renderer:THREE.WebGLRenderer
 private scene=new THREE.Scene()
 private camera=new THREE.PerspectiveCamera(32,1,.1,220)
 private loader=new THREE.TextureLoader()
 private raf=0
 private last=0
 private kono!:{mesh:THREE.Mesh;shadow:THREE.Mesh;at:Vec;face:'down'|'up'|'left'|'right';frame:number;tex:Record<string,THREE.Texture>}
 private focus=new THREE.Vector3()
 private steer={x:0,y:0}
 private walkers:Walker[]=[]
 private obstacles:Obstacle[]=[]
 private tinted:THREE.MeshBasicMaterial[]=[]
 private water!:THREE.ShaderMaterial
 private snow:THREE.Points|null=null
 private nearLabel:string|null=null
 private nearId:string|null=null
 private o:WorldOptions
 private ro:ResizeObserver
 private stopped=false

 constructor(o:WorldOptions){
  this.o=o
  this.renderer=new THREE.WebGLRenderer({canvas:o.canvas,antialias:true,powerPreference:'high-performance'})
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75))
  this.renderer.outputColorSpace=THREE.SRGBColorSpace
  this.renderer.toneMapping=THREE.ACESFilmicToneMapping
  this.renderer.toneMappingExposure=1.05
  this.renderer.shadowMap.enabled=true
  this.renderer.shadowMap.type=THREE.PCFSoftShadowMap
  this.build()
  this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(o.canvas.parentElement??o.canvas)
  this.resize()
  this.raf=requestAnimationFrame(this.tick)
 }

 /** The stick or keys: x, y each -1…1 (y down the screen is towards the camera). */
 setSteer(x:number,y:number){this.steer={x,y}}
 /** The action button: talk to the friend in reach. */
 act(){
  const w=this.walkers.find(f=>f.id===this.nearId);if(!w)return
  w.right=this.kono.at.x>w.at.x;w.talkUntil=performance.now()+5000;w.to={...w.at}
  this.o.onSay(w.name,w.lines[Math.floor(Math.random()*w.lines.length)]??'Hello!')
 }

 dispose(){
  this.stopped=true;cancelAnimationFrame(this.raf);this.ro.disconnect()
  this.scene.traverse(obj=>{const m=obj as THREE.Mesh;m.geometry?.dispose?.();const mats=Array.isArray(m.material)?m.material:m.material?[m.material]:[];for(const mat of mats){for(const v of Object.values(mat))if(v instanceof THREE.Texture)v.dispose();mat.dispose()}})
  this.renderer.dispose()
 }

 private tex(src:string){const t=this.loader.load(src);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}

 private build(){
  const {phase,winter}=this.o,sky=SKY[phase],s=this.scene
  // Sky: a soft gradient, and fog of the horizon's colour so the far sea melts into it
  const c=document.createElement('canvas');c.width=2;c.height=256;const g=c.getContext('2d')!
  const grad=g.createLinearGradient(0,0,0,256);grad.addColorStop(0,sky.top);grad.addColorStop(.62,sky.low);grad.addColorStop(1,sky.low);g.fillStyle=grad;g.fillRect(0,0,2,256)
  const bg=new THREE.CanvasTexture(c);bg.colorSpace=THREE.SRGBColorSpace;s.background=bg
  s.fog=new THREE.Fog(sky.fog,34,78)
  // Light: sky and ground fill, and a sun (the moon at night) that casts soft shadows
  s.add(new THREE.HemisphereLight(winter?0xe8f0ff:0xdff0ff,winter?0x8a8fa8:0x6b8a4a,sky.hemi))
  const sun=new THREE.DirectionalLight(sky.sun,sky.sunI)
  sun.position.set(phase==='morning'?-14:phase==='evening'?16:6,22,12);sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:1,far:60});sun.shadow.bias=-.0008;sun.shadow.radius=4
  s.add(sun)
  const ramp=toonRamp()
  const rnd=(()=>{let v=7;return ()=>{v=(v*16807)%2147483647;return v/2147483647}})()
  const toon=(color:number)=>bend(new THREE.MeshToonMaterial({color,gradientMap:ramp}))
  // Painted surfaces: soft drifts and specks on the ground, rock layers down the cliffs
  const paint=(w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void,repeat:[number,number])=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d')!);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...repeat);t.anisotropy=4;return t}
  const ground=paint(512,512,g=>{
   g.fillStyle=winter?'#f3f6fc':'#8fd06b';g.fillRect(0,0,512,512)
   // Everything is drawn wrapped round the edges so the paint tiles without a seam
   const wrap=(x:number,y:number,r:number,f:(x:number,y:number)=>void)=>{for(const ox of [-512,0,512])for(const oy of [-512,0,512])if(x+ox+r>0&&x+ox-r<512&&y+oy+r>0&&y+oy-r<512)f(x+ox,y+oy)}
   for(let i=0;i<70;i++){const x=rnd()*512,y=rnd()*512,r=30+rnd()*80,c=winter?(rnd()<.5?'rgba(205,220,246,.22)':'rgba(255,255,255,.5)'):(rnd()<.5?'rgba(70,140,60,.16)':'rgba(190,230,120,.2)')
    wrap(x,y,r,(cx,cy)=>{const gr=g.createRadialGradient(cx,cy,0,cx,cy,r);gr.addColorStop(0,c);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(cx-r,cy-r,r*2,r*2)})}
   for(let i=0;i<700;i++){g.fillStyle=winter?(rnd()<.4?'rgba(180,198,232,.45)':'rgba(255,255,255,.95)'):(rnd()<.5?'rgba(60,120,50,.4)':'rgba(220,245,160,.45)');g.fillRect(rnd()*510,rnd()*510,2+rnd()*2,2)}
  },[.09,.09])
  const strata=paint(256,256,g=>{
   g.fillStyle='#b07f55';g.fillRect(0,0,256,256)
   // Rock layers: full-width bands (so the paint wraps round the cliff without a seam), a light ledge over each
   for(let y=8;y<256;y+=26+rnd()*20){const h=6+rnd()*8;g.fillStyle='rgba(96,60,34,.32)';g.fillRect(0,y,256,h);g.fillStyle='rgba(236,196,150,.34)';g.fillRect(0,y-2,256,2)}
  },[.18,1.1])
  const textured=(map:THREE.Texture)=>bend(new THREE.MeshToonMaterial({color:0xffffff,map,gradientMap:ramp}))
  // The land: an extruded island with a cliff all round, a sandy beach below it and a raised hill at the back
  const top=winter?0xf2f6fc:0x8ccf68,cliff=0xa9784f,sand=winter?0xe9e2d2:0xeed9a3
  const shape=(pts:Vec[])=>new THREE.Shape(pts.map(p=>new THREE.Vector2(p.x,-p.z)))
  const slab=(pts:Vec[],depth:number,y:number,topColor:number,side:number,bevel=.35)=>{
   const geo=new THREE.ExtrudeGeometry(shape(pts),{depth,bevelEnabled:true,bevelThickness:.25,bevelSize:bevel,bevelSegments:2,curveSegments:1})
   geo.rotateX(-Math.PI/2);const m=new THREE.Mesh(geo,[topColor===top?textured(ground):toon(topColor),side===cliff?textured(strata):toon(side)]);m.position.y=y-depth;m.receiveShadow=true;m.castShadow=true;s.add(m);return m
  }
  slab(ring(R+BEACH),.7,-.42,sand,0xcdb183,.6)
  slab(ring(R),2.2,0,top,cliff)
  slab(PLATEAU,1.4,PLATEAU_TOP,top,cliff,.3)
  // Rocks along the shore and the hill, faceted
  const rockMat=toon(winter?0xb9c0cc:0x9a9a92)
  for(let i=0;i<22;i++){const a=rnd()*Math.PI*2,r=islandR(a,R+BEACH*.55)
   const geo=new THREE.DodecahedronGeometry(.35+rnd()*.55,0),m=new THREE.Mesh(geo,rockMat)
   m.position.set(Math.cos(a)*r,-.35,Math.sin(a)*r);m.rotation.set(rnd()*3,rnd()*3,rnd()*3);m.scale.y=.7;m.castShadow=m.receiveShadow=true;s.add(m)}
  for(const [x,z,size] of [[-6.4,1.2,.7],[4.2,2.4,.5],[-2,6.8,.45],[7.4,-0.4,.6]] as const){const m=new THREE.Mesh(new THREE.DodecahedronGeometry(size,0),rockMat);m.position.set(x,size*.45,z);m.castShadow=m.receiveShadow=true;s.add(m);this.obstacles.push({x,z,r:size+.35})}
  // The sea
  this.water=new THREE.ShaderMaterial({
   uniforms:{uTime:{value:0},uBend:bendUniform,uDeep:{value:new THREE.Color(phase==='night'?0x0d2546:0x1a78a8)},uShallow:{value:new THREE.Color(phase==='night'?0x1f4f78:0x4fd0d8)},uFog:{value:new THREE.Color(sky.fog)},uR:{value:R+BEACH}},
   vertexShader:`uniform float uTime;uniform vec3 uBend;varying vec3 vW;
    void main(){vec4 wp=modelMatrix*vec4(position,1.);wp.y+=sin(wp.x*.35+uTime*.9)*.05+cos(wp.z*.4+uTime*.7)*.05;
     vW=wp.xyz;float dz=wp.z-uBend.y,dx=(wp.x-uBend.x)*.35;wp.y-=(dz*dz+dx*dx)*uBend.z;gl_Position=projectionMatrix*viewMatrix*wp;}`,
   fragmentShader:`uniform float uTime,uR;uniform vec3 uDeep,uShallow,uFog,uBend;varying vec3 vW;
    float isl(float a){return uR*(1.+.07*sin(3.*a+.6)+.045*sin(5.*a+2.1)+.025*sin(9.*a+.3));}
    void main(){float a=atan(vW.z,vW.x),d=length(vW.xz)-isl(a);
     vec3 col=mix(uShallow,uDeep,smoothstep(0.,7.,d));
     float foam=smoothstep(.9,0.,abs(d-.35-.25*sin(uTime*1.4+a*9.)))*.85;
     float sparkle=step(.992,fract(sin(dot(floor(vW.xz*vec2(6.,2.5)),vec2(12.9,78.2)))*43758.5+uTime*.12))*.3;
     col=mix(col,vec3(1.),clamp(foam+sparkle,0.,1.));
     float far=smoothstep(30.,72.,length(vW.xz-vec2(uBend.x,uBend.y)));gl_FragColor=vec4(mix(col,uFog,far),1.);
     #include <colorspace_fragment>
    }`,
  })
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(170,170,90,90),this.water);sea.rotation.x=-Math.PI/2;sea.position.y=-.55;s.add(sea)
  // The island's pieces, standing up as cut-outs
  const winterArt=(name:string)=>'/garden/registered-22.8.6/christmas/'+name+'/'+artPhase(phase)+'.webp'
  const put=(src:string,x:number,z:number,w:number,aspect:number,y=0,r=0)=>{this.billboard(src,w,w*aspect,x,y,z,true);if(r)this.obstacles.push({x,z,r})}
  put(winter?winterArt('workshop-cabin'):'/garden/objects/house/house-level-0.png',5.6,-3.3,winter?4.4:3.6,winter?636/640:1.5,0,1.8)
  put('/garden/objects/mailbox/mailbox-level-0.png',8.1,-1.3,1.5,1024/1536,0,.45)
  const round='/garden/strip/tree-round-'+stripPhase(phase)+'.webp',cherry='/garden/strip/tree-cherry-'+stripPhase(phase)+'.webp'
  for(const [src,x,z,w,y] of [[round,-7.6,-1.6,2.6,0],[round,-8.4,3.4,2.4,0],[cherry,8.6,3.6,2.6,0],[round,-3.4,-7.9,2.2,PLATEAU_TOP],[cherry,2.3,-7.6,2.4,PLATEAU_TOP],[round,-5.6,6.2,2.3,0],[cherry,6.2,6.9,2.2,0]] as const)put(src,x,z,w,176/156,y,y?0:.7)
  if(winter){put(winterArt('snowman'),-2.6,3.1,1.7,640/433,0,.55);put(winterArt('tree-outdoor'),-.4,-6.4,2.6,640/407,PLATEAU_TOP);put(winterArt('snowy-bench'),2.8,4.6,2.2,596/640,0,.8)}
  // KONO
  const names=['idle','walk-down-01','walk-down-02','walk-down-03','walk-up-01','walk-up-02','walk-up-03','walk-left-01','walk-left-02','walk-right-01','walk-right-02']
  const tex=Object.fromEntries(names.map(n=>[n,this.tex(this.o.konoSrc(n))]))
  const kmesh=this.billboard('',1.55,1.5,0,0,1.5,false,tex.idle)
  this.kono={mesh:kmesh,shadow:this.blob(.55),at:{x:0,z:1.5},face:'down',frame:0,tex}
  // Friends, wandering
  const spots=[{x:-4,z:-1},{x:3,z:1.5},{x:-1.5,z:4.5}]
  this.o.friends.forEach((f,i)=>{
   const at=spots[i%spots.length],mesh=this.billboard('/garden/friends/'+f.id+'.webp',1.2,1.05,at.x,0,at.z,false)
   this.walkers.push({...f,at:{...at},to:{...at},rest:1+i,right:false,mesh,shadow:this.blob(.42),tag:this.nameTag(f.name),talkUntil:0})
  })
  if(winter&&!this.o.still){
   const n=700,pos=new Float32Array(n*3);for(let i=0;i<n;i++){pos[i*3]=(rnd()-.5)*44;pos[i*3+1]=rnd()*16;pos[i*3+2]=(rnd()-.5)*44}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3))
   this.snow=new THREE.Points(geo,new THREE.PointsMaterial({color:0xffffff,size:.11,transparent:true,opacity:.9,depthWrite:false}));s.add(this.snow)
  }
  for(const m of this.tinted)m.color.setHex(sky.tint)
 }

 private billboard(src:string,w:number,h:number,x:number,y:number,z:number,shadow:boolean,map?:THREE.Texture){
  const geo=new THREE.PlaneGeometry(w,h);geo.translate(0,h/2,0)
  const mat=bend(new THREE.MeshBasicMaterial({map:map??this.tex(src),alphaTest:.45,side:THREE.DoubleSide}));this.tinted.push(mat)
  const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:mat.map,alphaTest:.45})
  m.castShadow=false;this.scene.add(m)
  if(shadow){const b=this.blob(w*.36);b.position.set(x,y+.02,z)}
  return m
 }
 private blob(r:number){
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d')!,grad=g.createRadialGradient(32,32,2,32,32,31);grad.addColorStop(0,'rgba(20,24,40,.42)');grad.addColorStop(1,'rgba(20,24,40,0)');g.fillStyle=grad;g.fillRect(0,0,64,64)
  const m=new THREE.Mesh(new THREE.PlaneGeometry(r*2,r*1.3),bend(new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false})))
  m.rotation.x=-Math.PI/2;m.position.y=.02;m.renderOrder=1;this.scene.add(m);return m
 }
 private nameTag(name:string){
  const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d')!
  g.font='700 30px system-ui, sans-serif';const w=Math.min(240,g.measureText(name).width+36)
  g.fillStyle='rgba(30,28,48,.78)';g.beginPath();g.roundRect((256-w)/2,10,w,44,22);g.fill();g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(name,128,33)
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1.6,.4),bend(new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false})));m.renderOrder=2;this.scene.add(m);return m
 }

 private open(p:Vec,margin=.0){
  if(!inside(p,SHORE)||inside(p,PLATEAU))return false
  return this.obstacles.every(o=>Math.hypot(p.x-o.x,p.z-o.z)>o.r+margin)
 }

 private resize(){
  const el=this.o.canvas.parentElement??this.o.canvas,w=el.clientWidth||1,h=el.clientHeight||1
  this.renderer.setSize(w,h,false);this.camera.aspect=w/h
  // A narrow (phone) view stands further back so the island still fits across
  this.camera.fov=w/h<.8?44:32;this.camera.updateProjectionMatrix()
 }

 private tick=(now:number)=>{
  if(this.stopped)return
  this.raf=requestAnimationFrame(this.tick)
  if(document.hidden){this.last=now;return}
  const dt=Math.min(.1,this.last?(now-this.last)/1000:0);this.last=now
  const k=this.kono,still=this.o.still
  // KONO walks where the stick points, sliding along edges
  const len=Math.hypot(this.steer.x,this.steer.y)
  if(len>.15){
   const sx=this.steer.x/Math.max(1,len),sz=this.steer.y/Math.max(1,len),step=4.2*dt
   const tryAt=(p:Vec)=>this.open(p)&&(k.at=p,true)
   void(tryAt({x:k.at.x+sx*step,z:k.at.z+sz*step})||tryAt({x:k.at.x+sx*step,z:k.at.z})||tryAt({x:k.at.x,z:k.at.z+sz*step}))
   k.face=Math.abs(sx)>Math.abs(sz)?(sx<0?'left':'right'):(sz<0?'up':'down')
   k.frame+=dt*7
   const frames=k.face==='left'||k.face==='right'?2:3,n=Math.floor(k.frame)%frames+1
   ;(k.mesh.material as THREE.MeshBasicMaterial).map=k.tex['walk-'+k.face+'-0'+n]
  }else (k.mesh.material as THREE.MeshBasicMaterial).map=k.tex.idle
  const bob=len>.15&&!still?Math.abs(Math.sin(now/110))*.08:0
  k.mesh.position.set(k.at.x,bob,k.at.z);k.shadow.position.set(k.at.x,.02,k.at.z+.05)
  // Friends amble between open spots, stop to chat, and face whoever's talking to them
  let near:Walker|null=null,nearD=1.9
  for(const w of this.walkers){
   if(now>w.talkUntil){
    const dx=w.to.x-w.at.x,dz=w.to.z-w.at.z,d=Math.hypot(dx,dz)
    if(d<.05){w.rest-=dt;if(w.rest<=0){for(let i=0;i<12;i++){const a=Math.random()*Math.PI*2,r=Math.random()*(R-3),p={x:Math.cos(a)*r,z:Math.sin(a)*r};if(this.open(p,.4)&&Math.hypot(p.x-w.at.x,p.z-w.at.z)<6){w.to=p;break}}w.rest=2+Math.random()*4}}
    else if(!still){const st=Math.min(d,1.3*dt),p={x:w.at.x+dx/d*st,z:w.at.z+dz/d*st};if(this.open(p))w.at=p;else w.to={...w.at};w.right=dx>0}
   }
   w.mesh.position.set(w.at.x,0,w.at.z);w.mesh.scale.x=w.right?-1:1
   w.shadow.position.set(w.at.x,.02,w.at.z+.04);w.tag.position.set(w.at.x,1.45,w.at.z)
   const d=Math.hypot(w.at.x-k.at.x,w.at.z-k.at.z);if(d<nearD){nearD=d;near=w}
  }
  const label=near?'Talk to '+near.name:null
  if(label!==this.nearLabel){this.nearLabel=label;this.nearId=near?.id??null;this.o.onNear(label)}
  // The camera follows KONO from above and behind; the world bends away from where it looks
  const want=new THREE.Vector3(k.at.x*.82,0,k.at.z*.8+.6)
  if(still||!this.last)this.focus.copy(want);else this.focus.lerp(want,1-Math.pow(.02,dt))
  const narrow=this.camera.aspect<.8
  // A tall phone view aims further ahead, so KONO stands low in the frame with the island in front of it
  this.camera.position.set(this.focus.x,narrow?15:12.5,this.focus.z+(narrow?15:15.5))
  this.camera.lookAt(this.focus.x,.4,this.focus.z-(narrow?5.5:1.2))
  bendUniform.value.set(this.focus.x,this.focus.z,CURVE)
  this.water.uniforms.uTime.value=now/1000
  if(this.snow){const p=this.snow.geometry.attributes.position as THREE.BufferAttribute,a=p.array as Float32Array
   for(let i=0;i<a.length;i+=3){a[i+1]-=dt*(1.1+(i%7)*.08);a[i]+=Math.sin(now/900+i)*dt*.2;if(a[i+1]<-.4){a[i+1]=14+Math.random()*2;a[i]=this.focus.x+(Math.random()-.5)*44;a[i+2]=this.focus.z+(Math.random()-.5)*44}}
   p.needsUpdate=true}
  this.renderer.render(this.scene,this.camera)
 }
}
