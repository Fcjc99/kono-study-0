import * as THREE from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {HouseItem} from '../../store/konoCare'
import {clampSpot,FURNITURE,type Furniture} from '../../store/konoFurniture'
import {batch} from './batch'
import {Gait} from './gait'
import {furnitureFigure} from './furniture'
import {blade,surface,tone} from './paint'
import {bend,bendUniform,Studio,type KonoFigure,type Vec} from './studio'
import type {Moment,Phase} from './world'

/** KONO's house from the inside, in 3D: the same round room as the pictures in public/garden/house, in the style
 * KONO's house is in, with its furniture where it was put. A piece's place is kept exactly as the flat house
 * keeps it (store/konoCare HouseItem: x and y as shares of the picture), so both always match. */
export type RoomLook='classic'|'mint'|'christmas'
export type RoomOptions={
 phase:Phase;style:RoomLook;look:string|null;outfit:string|null;still:boolean;calm:boolean;house:HouseItem[]
 onNear:(label:string|null,ready:boolean)=>void
 onSay:(who:string,line:string)=>void
 onMoment:(what:Moment)=>void
 onLeave:()=>void
 /** Decorating: a piece was picked (or none), and a piece was put somewhere else */
 onPick:(id:string|null)=>void
 onMove:(id:string,x:number,y:number)=>void
}
type Piece={id:string;f:Furniture;item:HouseItem;o:THREE.Group;at:Vec;r:number;scale:number;wall:boolean}
type Todo={kind:'use';p:Piece}|{kind:'leave'}

// The floor is an oval, A to each side and B front and back; the picture is SPAN across
const A=4.15,B=3.6,SPAN=8.6,DEEP=9.7,MID=.64,GAP=.17,TALL=2.75
const byId=new Map(FURNITURE.map(f=>[f.id,f]))
const wallHeight=(a:number)=>{const c=Math.min(1,Math.max(0,(Math.cos(a)+.35)/.6));return .42+(TALL-.42)*c*c*(3-2*c)}
/** On the wall at angle `a` from the middle of the back, `out` in from it. */
const onWall=(a:number,y:number,out=0)=>new THREE.Vector3(Math.sin(a)*(A-out),y,-Math.cos(a)*(B-out))
const floorOf=(x:number,y:number,r:number)=>{let X=(x-.5)*SPAN,Z=(y-MID)*DEEP;const q=Math.hypot(X/(A-r),Z/(B-r));if(q>1){X/=q;Z/=q}return {x:X,z:Z}}
const wallOf=(x:number,y:number)=>({a:Math.asin(Math.max(-.93,Math.min(.93,(x-.5)*SPAN/A))),h:2.2-(Math.min(.34,Math.max(.12,y))-.12)/.22*1.15})
const DO:Record<string,string>={'potted-plant':'Water the ','snack-fridge':'Raid the ','music-player':'Dance to the ','toy-chest':'Play with the ','cocoa-hutch':'Pour cocoa at the '}
const invite=(f:Furniture)=>(DO[f.id]??(f.use!.pose==='sleep'?'Nap on the ':f.use!.on?'Sit on the ':f.use!.pose==='read'?'Read at the ':'Warm up by the '))+f.name.toLowerCase()

export class Room extends Studio{
 private renderer:THREE.WebGLRenderer
 private o:RoomOptions
 private camera=new THREE.PerspectiveCamera(32,1,.1,120)
 private kono:KonoFigure
 private book=new THREE.Group()
 private shell=new THREE.Group()
 private pieces:Piece[]=[]
 private extra:{x:number;z:number;r:number}[]=[]
 private lamps:THREE.PointLight[]=[]
 private steer={x:0,y:0}
 private goal:{at:Vec;want:string|null;left:number;side:number}|null=null
 private todo:Todo|null=null
 private label:string|null=''
 private using:{p:Piece;since:number;next:number}|null=null
 private joy=0
 private gait=new Gait()
 /** Just in at the door: once KONO has walked in, it turns round and waves */
 private hello=true
 private focus=new THREE.Vector3(0,0,.6)
 private far=30
 private zoom=1
 private decorating=false
 private picked:string|null=null
 private ring:THREE.Mesh
 private hold:{id:string;dx:number;dz:number;moved:boolean;x:number;y:number}|null=null
 private ray=new THREE.Raycaster()
 private dark:boolean

 constructor(renderer:THREE.WebGLRenderer,o:RoomOptions){
  super();this.renderer=renderer;this.o=o;this.dark=o.phase==='evening'||o.phase==='night'
  const night=o.phase==='night',s=this.scene
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')!,q=g.createRadialGradient(128,110,20,128,128,190);q.addColorStop(0,night?'#4a4a86':this.dark?'#c98a72':'#fdeccb');q.addColorStop(1,night?'#1c1d44':this.dark?'#5a3a55':'#e9bf8c');g.fillStyle=q;g.fillRect(0,0,256,256)
  const bg=new THREE.CanvasTexture(c);bg.colorSpace=THREE.SRGBColorSpace;s.background=bg
  s.add(new THREE.HemisphereLight(night?0xb9c4ff:0xfff3df,night?0x6a5a7a:0xd9ab7a,night?1.05:this.dark?1.25:1.7))
  const sun=new THREE.DirectionalLight(night?0xaebcff:o.phase==='evening'?0xffd2ac:0xfff2d8,night?.7:this.dark?1.35:2);sun.position.set(-4,11,7);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:1,far:26});sun.shadow.bias=-.001;sun.shadow.normalBias=.04;sun.shadow.radius=2.500;s.add(sun)
  s.add(this.shell);this.buildShell()
  this.kono=this.buildKono(o.look,o.outfit,this.dark);this.kono.at={x:0,z:B-.12};this.kono.yaw=Math.PI;if(o.still)this.kono.at.z=1.5;else this.goal={at:{x:0,z:1.45},want:null,left:3,side:1}
  this.gait.onStep=(foot,pace)=>{if(pace>.75&&foot)this.puff(new THREE.Vector3(this.kono.at.x,this.kono.y+.06,this.kono.at.z),0xfff4dc)}
  {const was=this.inkW;this.inkW=.014;for(const sx of [-1,1]){const page=this.mesh(new RoundedBoxGeometry(.25,.3,.035,2,.012),0x4f7d4a);page.position.set(sx*.115,0,0);page.rotation.y=sx*.4;this.book.add(page);const leaf=this.mesh(new THREE.BoxGeometry(.21,.26,.02),0xfff6e2,{ink:false,shadow:false});leaf.position.set(sx*.11,0,-.022);leaf.rotation.y=sx*.4;this.book.add(leaf)}this.inkW=was;this.book.position.set(0,.34,.66);this.book.rotation.x=.5;this.book.visible=false;this.kono.body.add(this.book)}
  this.ring=new THREE.Mesh(new THREE.RingGeometry(.9,1.04,48).rotateX(-Math.PI/2),bend(new THREE.MeshBasicMaterial({color:0xffb52e,transparent:true,opacity:.95,depthWrite:false,side:THREE.DoubleSide})));this.ring.renderOrder=2;this.ring.visible=false;s.add(this.ring)
  this.sync(o.house)
 }

 // ── The room ─────────────────────────────────────────────────────────────────────────────────
 private buildShell(){
  const {style,phase}=this.o,sh=this.shell,xmas=style==='christmas',mint=style==='mint',day=!this.dark
  this.clearShell()
  const wood=mint?0x8fa878:xmas?0xa9663a:0xc58646,plank=mint?0xe0b478:xmas?0xb8734a:0xdb9c56,wall=mint?0xf5edd3:xmas?0xecd2ae:0xf6e2bb,add=(m:THREE.Object3D,p?:THREE.Vector3)=>{if(p)m.position.copy(p);sh.add(m);return m}
  // Floorboards
  const floor=new THREE.CircleGeometry(1,72).rotateX(-Math.PI/2).scale(A+.1,1,B+.1),fuv=floor.attributes.uv,fp=floor.attributes.position;for(let i=0;i<fuv.count;i++)fuv.setXY(i,fp.getX(i)*.115+.5,fp.getZ(i)*.115+.5)
  const boards=this.mesh(floor,plank,{map:this.floorboards(plank),ink:false});boards.castShadow=false;add(boards)
  // The wall: high at the back, sweeping down to a low rim in front, open at the door
  const N=96,span=Math.PI*2-GAP*2,angle=(i:number)=>-Math.PI+GAP+i/N*span
  const strip=(points:(a:number)=>[THREE.Vector3,THREE.Vector3],flip:boolean)=>{const v:number[]=[],t:number[]=[],idx:number[]=[];for(let i=0;i<=N;i++){const a=angle(i),[p,r]=points(a);v.push(p.x,p.y,p.z,r.x,r.y,r.z);t.push(a*1.15,p.y*.32,a*1.15,r.y*.32);if(i<N){const k=i*2;idx.push(...(flip?[k,k+2,k+1,k+1,k+2,k+3]:[k,k+1,k+2,k+1,k+3,k+2]))}}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(t,2));g.setIndex(idx);g.computeVertexNormals();return g}
  const inner=this.mesh(strip(a=>[onWall(a,0),onWall(a,wallHeight(a))],true),wall,mint?{map:this.leafPaper(wall),ink:false}:{paint:'plaster',ink:false});inner.castShadow=false;add(inner)
  const outer=this.mesh(strip(a=>[onWall(a,-.7,-.26),onWall(a,wallHeight(a),-.26)],false),0xcdb391,{paint:'stone',ink:false});outer.castShadow=false;add(outer)
  const rail=(y:(a:number)=>number,r:number,out:number,col:number)=>{const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length:49},(_,i)=>{const a=-Math.PI+GAP+i/48*span;return onWall(a,y(a),out)})),130,r,8);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*9,uv.getY(i)*.35);add(this.mesh(g,col,{paint:'wood',ink:.026}))}
  rail(a=>wallHeight(a)+.02,.17,-.12,wood);rail(()=>.09,.075,.03,wood)
  for(const a of [0,.56,1.12,1.66,2.2,Math.PI-GAP])for(const sx of a?[-1,1]:[1]){const h=wallHeight(a)+.32,p=this.mesh(new RoundedBoxGeometry(.3,h+.5,.3,2,.05),wood,{paint:'wood',ink:.028});p.rotation.y=-a*sx;add(p,onWall(a*sx,h/2-.25,-.06));const cap=this.mesh(new RoundedBoxGeometry(.42,.2,.42,2,.06),tone(wood,.12).getHex(),{paint:'wood',ink:.028});cap.rotation.y=-a*sx;add(cap,onWall(a*sx,h,-.06))}
  // A few stones showing through the plaster
  if(!mint)for(const [a,y,w] of [[-.95,.35,.34],[-.86,.62,.28],[-1.02,.62,.22],[.3,.32,.36],[.4,.58,.26],[1.4,.34,.34],[1.33,.6,.24]] as const){const m=this.mesh(new RoundedBoxGeometry(w,.22,.07,2,.035),0xcbb08c,{paint:'plaster',ink:.014});m.rotation.y=-a;add(m,onWall(a,y,.01))}
  // The round window, with the weather outside, and its light on the floor
  {const w=new THREE.Group(),a=-.28,put=(m:THREE.Mesh,z:number)=>{m.position.z=z;w.add(m)};put(this.mesh(new THREE.TorusGeometry(.62,.1,10,40),wood,{paint:'wood',ink:.024}),.05);const pane=new THREE.Mesh(new THREE.CircleGeometry(.6,40),bend(new THREE.MeshBasicMaterial({map:this.view()})));put(pane,.03)
   for(const r of [0,Math.PI/2]){const b=this.mesh(new RoundedBoxGeometry(1.2,.07,.07,2,.02),wood,{paint:'wood',ink:.016});b.rotation.z=r;put(b,.07)}w.rotation.y=-a;add(w,onWall(a,1.55,.03))
   if(xmas){const ring=new THREE.Group();const l1:THREE.BufferGeometry[]=[],l2:THREE.BufferGeometry[]=[];for(let i=0;i<70;i++){const q=i*2.4,rr=.74+((i*7)%5)*.012;(i%2?l1:l2).push(blade(new THREE.Vector3(Math.cos(q)*rr,Math.sin(q)*rr,.12),new THREE.Vector3(Math.cos(q+1.2+i%3*.5),Math.sin(q+1.2+i%3*.5),.5),new THREE.Vector3(0,.5,1),.24,.045))}this.clump(l1,0x4f7d45,.012,ring);this.clump(l2,0x6b9a52,.012,ring);for(let i=0;i<12;i++){const q=i/12*Math.PI*2,b=this.mesh(new THREE.SphereGeometry(.045,10,8),i%2?0xd9443a:0xffd36a,{ink:.01,glow:i%2?0:.7,shadow:false});b.position.set(Math.cos(q)*.74,Math.sin(q)*.74,.22);ring.add(b)}ring.rotation.y=-a;add(ring,onWall(a,1.55,.03))}
   if(day)for(const ix of [0,1])for(const iz of [0,1]){const x=-1.75+ix*.62+iz*.3,z=-1.75+iz*.66,pl=new THREE.BufferGeometry();pl.setAttribute('position',new THREE.Float32BufferAttribute([x,.012,z,x+.52,.012,z,x+.8,.012,z+.56,x+.28,.012,z+.56],3));pl.setIndex([0,2,1,0,3,2]);const m=new THREE.Mesh(pl,bend(new THREE.MeshBasicMaterial({color:0xfff0b4,transparent:true,opacity:.42,depthWrite:false})));sh.add(m)}}
  // Lanterns either side
  for(const l of this.lamps.splice(0))this.scene.remove(l)
  for(const a of [-1.1+.27,1.1-.27]){const l=new THREE.Group(),bit=(g:THREE.BufferGeometry,c:number,y:number,o={})=>{const m=this.mesh(g,c,{ink:.016,...o});m.position.y=y;l.add(m)};bit(new THREE.CylinderGeometry(.1,.1,.24,6),0xffd98a,0,{glow:day?.5:1,shadow:false});bit(new THREE.ConeGeometry(.16,.13,6),0x6b4632,.18);bit(new THREE.CylinderGeometry(.13,.1,.05,6),0x6b4632,-.14);const arm=this.mesh(new THREE.BoxGeometry(.04,.04,.24),0x6b4632,{ink:.012});arm.position.set(0,.27,-.1);l.add(arm);l.rotation.y=-a;add(l,onWall(a,1.65,.24))
   if(!day){const p=new THREE.PointLight(0xffc27a,phase==='night'?1.7:1.2,6,1.4);p.position.copy(onWall(a,1.7,.75));this.scene.add(p);this.lamps.push(p)}}
  // Doormat at the way out
  {const mat=this.mesh(new RoundedBoxGeometry(1.25,.05,.62,2,.02),mint?0x7d9a68:xmas?0xb8443a:0xc97a4a,{paint:'thatch',ink:.02});add(mat,new THREE.Vector3(0,.02,B-.1))}
  this.extra=[]
  if(xmas){
   // Garlands between the posts, and the tree with its presents in the corner
   for(const a of [-.84,-.28,.28,.84]){const g=furnitureFigure('evergreen-garland',this.kit,true);g.scale.setScalar(1.12);g.rotation.y=-a;add(g,onWall(a,2.42,.1))}
   const t=new THREE.Group(),tp={x:(.83-.5)*SPAN,z:(.42-MID)*DEEP},green=0x5c9a5e,lists=[-.24,0,.24].map(()=>[] as THREE.BufferGeometry[])
   const pot=this.mesh(new THREE.CylinderGeometry(.24,.18,.3,14),0x9a5f38,{paint:'wood',ink:.02});pot.position.y=.15;t.add(pot)
   for(const [r,h,y] of [[.72,.85,.72],[.55,.75,1.18],[.36,.65,1.62]] as const){const cone=this.mesh(new THREE.ConeGeometry(r*.86,h*.96,14),tone(green,-.22).getHex(),{paint:'leaf',ink:.02});cone.position.y=y;t.add(cone);for(let row=0;row<3;row++){const f=.42+row*.28,rr=r*.86*f,n=Math.round(rr*24)+4;for(let i=0;i<n;i++){const q=(i+(row%2)*.5)/n*Math.PI*2,o=new THREE.Vector3(Math.cos(q),0,Math.sin(q));lists[row===2?0:i%2+1].push(blade(new THREE.Vector3(o.x*rr,y+h*.48-h*.96*f,o.z*rr),o.clone().setY(-.85),o.clone().setY(.75),.24,.075))}}}
   lists.forEach((l,i)=>this.clump(l,tone(green,[-.24,0,.24][i]).getHex(),i===2?false:.014,t))
   for(let i=0;i<13;i++){const [r,y]=[[.68,.5],[.5,1],[.32,1.48]][i%3],q=i*2.4,b=this.mesh(new THREE.SphereGeometry(.065,12,8),[0xd9443a,0xffd36a,0xfff4e0][i%3],{ink:.012,glow:i%3===1?.8:0});b.position.set(Math.cos(q)*r,y,Math.sin(q)*r);t.add(b)}
   const star=new THREE.Shape();for(let i=0;i<10;i++){const q=i/10*Math.PI*2+Math.PI/2,r=i%2?.09:.2;if(i)star.lineTo(Math.cos(q)*r,Math.sin(q)*r);else star.moveTo(Math.cos(q)*r,Math.sin(q)*r)}const st=this.mesh(new THREE.ExtrudeGeometry(star,{depth:.05,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2}),0xffd15a,{glow:.5,ink:.016});st.position.set(0,2.06,-.02);t.add(st)
   for(const [x,z,k,col] of [[-.6,.45,.17,0xb8443a],[-.18,.72,.14,0x5f7d4a],[.42,.62,.18,0xe0a94a]] as const){const b=this.mesh(new RoundedBoxGeometry(k*2,k*1.7,k*2,2,.02),col,{ink:.016});b.position.set(x,k*.85,z);t.add(b);const rb=this.mesh(new THREE.BoxGeometry(k*2.05,k*1.74,k*.4),0xfff4e0,{ink:false});rb.position.copy(b.position);t.add(rb)}
   add(t,new THREE.Vector3(tp.x,0,tp.z));this.extra.push({...tp,r:.8})
  }
  batch(sh,new Set(),this.pool)
 }
 private clearShell(){for(const c of [...this.shell.children]){c.traverse(o=>{(o as THREE.Mesh).geometry?.dispose()});this.shell.remove(c)}}
 private floorboards(color:number){
  const S=1024,c=document.createElement('canvas');c.width=c.height=S;const g=c.getContext('2d')!,css=(by:number)=>'#'+tone(color,by).getHexString();let v=17;const r=()=>{v=(v*16807)%2147483647;return v/2147483647}
  const rows=13,h=S/rows;for(let y=0;y<rows;y++){let x=-r()*300;while(x<S){const w=240+r()*220;g.fillStyle=css((r()-.5)*.2);g.fillRect(x,y*h,w,h);for(let i=0;i<9;i++){const yy=y*h+r()*h;g.globalAlpha=.35;g.strokeStyle=css(r()<.45?.3:-.24);g.lineWidth=1.500+r()*3;g.beginPath();g.moveTo(x+8,yy);g.bezierCurveTo(x+w*.3,yy+(r()-.5)*9,x+w*.7,yy+(r()-.5)*9,x+w-8,yy);g.stroke()}g.globalAlpha=.75;g.strokeStyle=css(-.42);g.lineWidth=3.500;g.strokeRect(x,y*h,w,h);g.globalAlpha=.4;g.strokeStyle=css(.4);g.lineWidth=2;g.beginPath();g.moveTo(x+5,y*h+5);g.lineTo(x+w-5,y*h+5);g.stroke();g.globalAlpha=1;x+=w}}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t
 }
 private leafPaper(color:number){
  const base=surface('plaster',color),c=base.image as HTMLCanvasElement,g=c.getContext('2d')!
  for(let i=0;i<16;i++){const x=(i%4)*128+(Math.floor(i/4)%2?64:0)+20,y=Math.floor(i/4)*128+30;g.save();g.translate(x,y);g.rotate(((i*37)%7-3)*.09);g.strokeStyle='#9db488';g.fillStyle='#a9c094';g.lineWidth=4;g.lineCap='round';g.beginPath();g.moveTo(0,76);g.quadraticCurveTo(6,38,0,0);g.stroke();for(let k=0;k<4;k++)for(const sx of [-1,1]){g.save();g.translate(2,66-k*18);g.rotate(sx*.95);g.beginPath();g.ellipse(0,-13,6,13,0,0,7);g.fill();g.restore()}g.restore()}
  base.needsUpdate=true;return base
 }
 /** What's outside the window: hills and sky for the time of day, snow at Christmas. */
 private view(){
  const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d')!,p=this.o.phase,snow=this.o.style==='christmas',sky=g.createLinearGradient(0,0,0,200),[a,b]={morning:['#a9d6f5','#fdeed2'],afternoon:['#7cc4f2','#e4f5fb'],evening:['#7c72b8','#ffc39a'],night:['#1d2658','#4a5698']}[p]
  sky.addColorStop(0,a);sky.addColorStop(1,b);g.fillStyle=sky;g.fillRect(0,0,256,256);if(p==='night'){g.fillStyle='#fff6d0';for(let i=0;i<26;i++){g.beginPath();g.arc((i*73)%256,(i*41)%130,1.500+i%2,0,7);g.fill()}}else{g.fillStyle=p==='evening'?'#ffe2cc':'#ffffff';for(const [x,y,r] of [[60,70,18],[82,62,24],[106,72,17],[180,48,14],[198,44,18]] as const){g.beginPath();g.arc(x,y,r,0,7);g.fill()}}
  const hills=snow?(p==='night'?['#8e9bd0','#b6c0e8']:['#cfdcf0','#f4f7fd']):p==='night'?['#3c5a5e','#4f7458']:['#9cc48a','#b9d56a'];hills.forEach((h,i)=>{g.fillStyle=h;g.beginPath();g.ellipse(80+i*110,226+i*18,170,74,0,0,7);g.fill()})
  if(snow)for(const x of [50,92,196]){g.fillStyle=p==='night'?'#3f5a6e':'#7fa392';g.beginPath();g.moveTo(x,140);g.lineTo(x+20,196);g.lineTo(x-20,196);g.fill()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t
 }

 // ── Furniture ────────────────────────────────────────────────────────────────────────────────
 /** The house as it is saved now: pieces come, go and move to match. */
 sync(house:HouseItem[]){
  const keep=new Set(house.map(h=>h.id))
  for(const p of this.pieces)if(!keep.has(p.id)){this.scene.remove(p.o);p.o.traverse(o=>(o as THREE.Mesh).geometry?.dispose());if(this.using?.p===p)this.using=null}
  this.pieces=this.pieces.filter(p=>keep.has(p.id))
  for(const item of house){
   const f=byId.get(item.item);if(!f)continue
   let p=this.pieces.find(x=>x.id===item.id)
   if(!p){const fig=furnitureFigure(item.item,this.kit,this.dark);batch(fig,new Set(),this.pool);const size=new THREE.Box3().setFromObject(fig).getSize(new THREE.Vector3()),o=new THREE.Group();o.add(fig);o.userData={...fig.userData,id:item.id,wide:size.x,long:size.z};this.scene.add(o)
    p={id:item.id,f,item,o,at:{x:0,z:0},r:.4,scale:1,wall:!!f.wall};this.pieces.push(p)}
   if(this.using?.p===p&&(p.item.x!==item.x||p.item.y!==item.y))this.using=null
   p.item=item;this.stand(p,item.x,item.y)
  }
  this.lightUp()
 }
 private stand(p:Piece,x:number,y:number){
  const wide=p.o.userData.wide as number,long=p.o.userData.long as number;p.scale=p.f.width*SPAN*(p.item.size??1)/wide;p.o.scale.setScalar(p.scale)
  if(p.wall){const w=wallOf(x,y),q=onWall(w.a,w.h,.05);p.o.position.copy(q);p.o.rotation.y=-w.a;p.at={x:q.x,z:q.z};p.r=wide*p.scale/2;return}
  // Pieces stand clear of the wall, turned a little towards the room (Flip turns them the other way)
  p.r=Math.max(wide,long)*p.scale*.44;p.at=floorOf(x,y,p.f.rug?.5:Math.min(1.3,p.r*.92+.12));p.o.position.set(p.at.x,p.f.rug?.004:0,p.at.z);p.o.rotation.y=(p.item.flip?-1:1)*.32-p.at.x*.07
 }
 /** Up to three lamps and fires light the room after dark (more would be heavy on a phone). */
 private lightUp(){
  for(const l of this.lamps.splice(2))this.scene.remove(l)
  if(!this.dark)return
  for(const p of this.pieces.filter(q=>q.o.userData.lamp!==undefined).slice(0,3)){const l=new THREE.PointLight(p.o.userData.fire?0xff9a4a:0xffcf86,p.o.userData.fire?1.9:1.2,4.500,1.4);const f=new THREE.Vector3(0,(p.o.userData.lamp as number)*p.scale,p.o.userData.fire?.9:.2).applyAxisAngle(new THREE.Vector3(0,1,0),p.o.rotation.y);l.position.copy(p.o.position).add(f);this.scene.add(l);this.lamps.push(l)}
 }
 setStyle(style:RoomLook){if(style===this.o.style)return;this.o.style=style;this.buildShell();this.lightUp()}

 // ── Decorating ───────────────────────────────────────────────────────────────────────────────
 setDecorating(on:boolean){this.decorating=on;this.goal=null;this.hold=null;if(on){this.using=null;this.kono.at={x:0,z:B-.7};this.kono.yaw=0;this.hello=false;this.gait.stop();this.steer={x:0,y:0}}else this.select(null)}
 select(id:string|null){this.picked=id}
 private aim(u:number,v:number){this.camera.updateMatrixWorld();this.ray.setFromCamera(new THREE.Vector2(u*2-1,1-v*2),this.camera);return this.ray.ray}
 private floorAt(u:number,v:number){const r=this.aim(u,v),t=-r.origin.y/r.direction.y;return t>0?{x:r.origin.x+r.direction.x*t,z:r.origin.z+r.direction.z*t}:null}
 private wallAt(u:number,v:number){
  const {origin:o,direction:d}=this.aim(u,v),ox=o.x/A,oz=o.z/B,dx=d.x/A,dz=d.z/B,a=dx*dx+dz*dz,b=ox*dx+oz*dz,c=ox*ox+oz*oz-1,q=b*b-a*c;if(q<0)return null
  const t=(-b+Math.sqrt(q))/a,X=o.x+d.x*t;return {x:.5+X/SPAN,y:.12+(2.2-(o.y+d.y*t))/1.15*.22}
 }
 /** A finger down while decorating: picks the piece under it, ready to drag. */
 grab(u:number,v:number){
  this.aim(u,v);const hit=this.ray.intersectObjects(this.pieces.map(p=>p.o),true)[0];let o:THREE.Object3D|null=hit?.object??null;while(o&&!o.userData.id)o=o.parent
  const p=this.pieces.find(x=>x.id===o?.userData.id);this.picked=p?.id??null;this.o.onPick(this.picked);if(!p)return false
  const f=p.wall?null:this.floorAt(u,v),w=p.wall?this.wallAt(u,v):null
  this.hold={id:p.id,dx:f?p.at.x-f.x:w?p.item.x-w.x:0,dz:f?p.at.z-f.z:w?p.item.y-w.y:0,moved:false,x:p.item.x,y:p.item.y};return true
 }
 drag(u:number,v:number){
  const h=this.hold,p=h&&this.pieces.find(x=>x.id===h.id);if(!h||!p)return
  let at:{x:number;y:number}|null=null
  if(p.wall){const w=this.wallAt(u,v);if(w)at={x:w.x+h.dx,y:Math.min(.34,w.y+h.dz)}}
  else{const f=this.floorAt(u,v);if(f)at={x:.5+(f.x+h.dx)/SPAN,y:MID+(f.z+h.dz)/DEEP}}
  if(!at)return
  Object.assign(h,clampSpot(p.f,at.x,at.y));h.moved=true;this.stand(p,h.x,h.y)
 }
 drop(){const h=this.hold;this.hold=null;if(h?.moved){this.o.onMove(h.id,h.x,h.y);this.lightUp()}}

 // ── Walking about ────────────────────────────────────────────────────────────────────────────
 setSteer(x:number,y:number){this.steer={x,y};if(x||y)this.goal=null}
 zoomBy(f:number){this.zoom=Math.min(1.5,Math.max(.6,this.zoom*f))}
 tap(u:number,v:number){
  this.aim(u,v);const hit=this.ray.intersectObjects(this.pieces.filter(p=>p.f.use).map(p=>p.o),true)[0];let o:THREE.Object3D|null=hit?.object??null;while(o&&!o.userData.id)o=o.parent
  const p=this.pieces.find(x=>x.id===o?.userData.id),f=p?p.at:this.floorAt(u,v);if(!f)return
  const out=!p&&f.z>B-.7&&Math.abs(f.x)<1
  this.goal={at:out?{x:0,z:B-.2}:{...f},want:p?.id??(out?'leave':null),left:8,side:Math.random()<.5?-1:1}
 }
 private open(p:Vec){
  if(Math.abs(p.x)<.45&&p.z>0&&p.z<B+.05&&p.z>B-1)return true
  if(Math.hypot(p.x/(A-.62),p.z/(B-.6))>1)return false
  const now=this.kono.at
  for(const q of [...this.pieces.filter(x=>!x.wall&&!x.f.rug).map(x=>({...x.at,r:x.r})),...this.extra]){const d=Math.hypot(p.x-q.x,p.z-q.z),r=q.r*.8+.36;if(d<r&&d<=Math.hypot(now.x-q.x,now.z-q.z))return false}
  return true
 }
 act(){
  const t=this.todo,k=this.kono;if(!t)return
  this.hello=false;this.gait.stop()
  this.label='';this.goal=null
  if(t.kind==='leave'){this.o.onMoment('gift');this.o.onLeave();return}
  const p=t.p,u=p.f.use!,now=performance.now();this.using={p,since:now,next:now+600}
  if(u.on){k.at={...p.at};k.yaw=p.o.rotation.y}
  else{const side=(u.dx??0)?(p.item.flip?-1:1)*(p.r+.45):0,front=u.dx?.35:p.r*.75+.55,r=p.o.rotation.y;k.at={x:p.at.x+Math.cos(r)*side+Math.sin(r)*front,z:p.at.z-Math.sin(r)*side+Math.cos(r)*front};const q=Math.hypot(k.at.x/(A-.62),k.at.z/(B-.6));if(q>1){k.at.x/=q;k.at.z/=q}k.yaw=u.pose==='read'||u.pose==='tea'?r:Math.atan2(p.at.x-k.at.x,p.at.z-k.at.z)}
  if(u.pose==='excited'||u.pose==='happy')this.joy=now
  this.o.onMoment('gift');this.o.onSay('',u.line)
 }
 frame(now:number,dt:number,steps=1){
  for(let i=0;i<steps;i++)this.advance(now-(steps-1-i)*dt*1000,dt)
  bendUniform.value.set(0,0,0);this.renderer.render(this.scene,this.camera)
 }
 private advance(now:number,dt:number){
  const k=this.kono,still=this.o.still,go=this.goal;let pull=this.steer
  if(this.decorating)pull={x:0,y:0}
  else if(go){
   const dx=go.at.x-k.at.x,dz=go.at.z-k.at.z,d=Math.hypot(dx,dz),t=this.todo;go.left-=dt;pull={x:0,y:0}
   if(t&&(t.kind==='leave'?go.want==='leave':t.p.id===go.want))this.act()
   else if(d<.14||go.left<0)this.goal=null
   else{const way=Math.atan2(dx,dz),turn=[0,.5,1,1.5,2,2.500].map(a=>way+a*go.side).find(a=>this.open({x:k.at.x+Math.sin(a)*.16,z:k.at.z+Math.cos(a)*.16}));if(turn===undefined)this.goal=null;else{const m=Math.min(1,Math.max(.35,d/.5));pull={x:Math.sin(turn)*m,y:Math.cos(turn)*m}}}
  }
  const len=Math.hypot(pull.x,pull.y)
  if(len>.15){
   if(this.using){const u=this.using;this.using=null;if(u.p.f.use!.on){const r=u.p.o.rotation.y,out=u.p.r*.8+.42;k.at={x:u.p.at.x+Math.sin(r)*out,z:u.p.at.z+Math.cos(r)*out};const q=Math.hypot(k.at.x/(A-.62),k.at.z/(B-.6));if(q>1){k.at.x/=q;k.at.z/=q}}}
  }
  const gait=this.gait,asked=len>.15,top=Math.max(1,len)
  gait.push(dt,asked?pull.x/top:0,asked?pull.y/top:0,still,3.2)
  if(gait.speed>0){
   const x=gait.vx*dt,z=gait.vz*dt,tryAt=(p:Vec)=>this.open(p)&&(k.at=p,true)
   if(!(tryAt({x:k.at.x+x,z:k.at.z+z})||tryAt({x:k.at.x+x,z:k.at.z})||tryAt({x:k.at.x,z:k.at.z+z})))gait.stop()
  }
  if(asked)gait.face(k,Math.atan2(pull.x,pull.y),dt,still)
  if(this.hello&&!this.goal&&!asked){if(this.using||this.steer.x||this.steer.y)this.hello=false;else{gait.face(k,0,dt*.6,still);if(Math.abs(Math.sin(k.yaw/2))<.06){this.hello=false;gait.wave(now)}}}
  // What KONO is up to with a piece: resting on it, reading, a warm drink, a dance
  const u=this.using,use=u?.p.f.use,on=!!use?.on,asleep=use?.pose==='sleep',glad=(this.joy>0&&now-this.joy<900)||use?.pose==='excited'&&!still
  if(u&&now>u.next){u.next=now+(asleep?1500:2600);if(asleep&&!still)this.zed(k.at.x+.3,k.y+1.1,k.at.z);if(use?.pose==='excited')this.joy=now}
  this.blinkers[0].asleep=asleep
  const lift=u&&on?(u.p.o.userData.seat as number??.5)*u.p.scale-.02:0,jump=glad&&!still?Math.abs(Math.sin((now-this.joy)/900*Math.PI*2))*.3:0,read=use?.pose==='read'
  k.y+=(lift-k.y)*(still?1:Math.min(1,dt*12));this.book.visible=read
  gait.pose(k,{now,dt,still,calm:this.o.calm,ground:k.y,jump,glad,seated:on,asleep,holds:use?.pose==='tea'?'cup':read?'book':null})
  k.group.rotation.z=u&&on&&u.p.item.item==='quilt-rocker'&&!still?Math.sin(now/600)*.05:0
  this.tickPuffs(dt)
  this.tickBlinks(now,glad);this.tickFloats(dt,this.camera)
  // The button
  let todo:Todo|null=null,best=.62
  if(!this.decorating&&!u){if(k.at.z>B-.62&&Math.abs(k.at.x)<.7)todo={kind:'leave'};else for(const p of this.pieces){if(!p.f.use)continue;const d=Math.hypot(p.at.x-k.at.x,p.at.z-k.at.z)-p.r*.8-.36;if(d<best){best=d;todo={kind:'use',p}}}}
  this.todo=todo;const label=this.decorating?null:u?'Walk to get up':!todo?null:todo.kind==='leave'?'Go outside':invite(todo.p.f)
  if(label!==this.label){this.label=label;this.o.onNear(label,!!todo)}
  // The picked piece wears a ring
  const pick=this.decorating?this.pieces.find(p=>p.id===this.picked):undefined;this.ring.visible=!!pick
  if(pick){const beat=still?1:1+Math.sin(now/260)*.02,r=pick.r*(pick.wall?1.12:1.18)*beat;this.ring.scale.set(r,1,r);if(pick.wall){this.ring.position.copy(pick.o.position).add(new THREE.Vector3(0,0,.12).applyAxisAngle(new THREE.Vector3(0,1,0),pick.o.rotation.y));this.ring.rotation.set(Math.PI/2,0,-pick.o.rotation.y)}else{this.ring.position.set(pick.at.x,.03,pick.at.z);this.ring.rotation.set(0,0,0)}}
  // Walking, the camera stays near KONO; decorating, it takes in the whole room above the drawer
  const slim=this.camera.aspect<.8,ease=still?1:1-Math.pow(.015,dt),mid=this.camera.aspect<1.25
  const far=this.decorating?(slim?26:mid?22:20.500):(slim?23:mid?17:15.500)*this.zoom,want=this.decorating?new THREE.Vector3(0,.6,slim?3.4:mid?2.6:2.7):new THREE.Vector3(k.at.x*(slim?.5:.25),.7,k.at.z*.25+(slim?.4:-.25))
  this.far+=(far-this.far)*ease;this.focus.lerp(want,ease)
  this.camera.position.set(this.focus.x,this.focus.y+this.far*.72,this.focus.z+this.far*.694);this.camera.lookAt(this.focus)
 }
 resize(aspect:number){this.camera.aspect=aspect;this.camera.fov=aspect<.8?44:32;this.camera.updateProjectionMatrix()}
 /** For a photo: KONO looks out, without the ring. */
 pose(){const was=this.kono.yaw;if(!this.using)this.kono.yaw=0;this.ring.visible=false;this.kono.group.rotation.y=this.kono.yaw;this.renderer.render(this.scene,this.camera);this.kono.yaw=was}
 dispose(){this.clearAway(this.scene)}
}
