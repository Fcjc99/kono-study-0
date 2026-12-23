import {WORLD_H,type GrumpKind,type Trail,type TrailId} from '../store/trails'

/** KONO Trails' drawn-in-code art: the ground and hills, and the grumps, all in chunky pixels like KONO's
 * friends. Each is painted once, small, onto its own canvas and then drawn enlarged without smoothing. */
export const PX=3 // world units per art pixel
export type Look={sky:[string,string,string];far:string;near:string;grass:string;blade:string;edge:string;dirt:string;fleck:string;night:boolean;glow:string}
export const LOOKS:Record<TrailId,Look>={
 meadow:{sky:['#6fc3f2','#a9def7','#fdf3d3'],far:'#a5d8c0',near:'#86c98c',grass:'#74c250',blade:'#a4e06c',edge:'#3f7c36',dirt:'#b98050',fleck:'#a06a40',night:false,glow:'#fff6c9'},
 blossom:{sky:['#f7b2c4','#fbd3d3','#fff1dc'],far:'#e3b3cb',near:'#cf93b4',grass:'#8cc270',blade:'#f7bed0',edge:'#4c7a4a',dirt:'#a9766a',fleck:'#925f56',night:false,glow:'#fff3ea'},
 starry:{sky:['#131a45','#2c3372','#6c5698'],far:'#2b3a6b',near:'#22305a',grass:'#3f7d80',blade:'#6fc0ae',edge:'#1c3c4c',dirt:'#46406e',fleck:'#383259',night:true,glow:'#cfd8ff'},
}
const canvas=(w:number,h:number)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c}
// The same little pattern every time, so the ground never shimmers.
const noise=(x:number,y:number)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)}

/** A trail's ground and floating platforms, whole, at one pixel per PX units. */
export function terrain(t:Trail):HTMLCanvasElement{
 const c=canvas(t.w/PX,WORLD_H/PX),g=c.getContext('2d'),k=LOOKS[t.id]
 if(!g)return c
 const dot=(x:number,y:number,color:string)=>{g.fillStyle=color;g.fillRect(x,y,1,1)}
 for(const [i,p] of t.plats.entries()){
  const x0=Math.round(p.x/PX),w=Math.round(p.w/PX),y0=Math.round(p.y/PX),deep=i===0?c.height-y0:11
  for(let x=0;x<w;x++){
   // Floating platforms round off underneath, a little uneven.
   const side=Math.min(x,w-1-x),d=i===0?deep:Math.min(deep,3+Math.floor(Math.sqrt(side)*2.1+noise(x0+x,i)*1.4))
   const turf=4+(noise(x0+x,7)>.55?1:0)
   for(let y=0;y<d;y++){
    const last=i>0&&(y===d-1||side===0)
    dot(x0+x,y0+y,last?k.edge:y===0?k.blade:y<turf?k.grass:y===turf?k.edge:noise(x0+x,y0+y)>.93||(noise((x0+x)>>2,(y0+y)>>1)>.86)?k.fleck:k.dirt)
   }
   if(noise(x0+x,3)>.72)dot(x0+x,y0-1,k.blade)
   if(noise(x0+x,5)>.965){dot(x0+x,y0-2,k.night?'#cfd8ff':noise(x,9)>.5?'#fff':'#ffd84a');dot(x0+x,y0-1,k.grass)}
  }
 }
 // Ropes: a twisted cord with a knot at the bottom.
 for(const r of t.ropes){
  const x=Math.round(r.x/PX),a=Math.round(r.top/PX)-2,b=Math.round((r.bottom-16)/PX)
  for(let y=a;y<b;y++){dot(x-1,y,y%4<2?'#e2b878':'#b98645');dot(x,y,y%4<2?'#b98645':'#e2b878');dot(x-2,y,'#6b4423');dot(x+1,y,'#6b4423')}
  g.fillStyle='#6b4423';g.fillRect(x-3,b-1,5,4);g.fillStyle='#e2b878';g.fillRect(x-2,b,3,2)
 }
 return c
}
/** Rolling hills that repeat sideways (a parallax layer). */
export function hills(color:string,seed:number,rise:number):HTMLCanvasElement{
 const w=320,h=110,c=canvas(w,h),g=c.getContext('2d');if(!g)return c
 g.fillStyle=color
 for(let x=0;x<w;x++){
  const a=x/w*Math.PI*2,y=h-rise-Math.sin(a*2+seed)*13-Math.sin(a*5+seed*2)*5-Math.abs(Math.sin(a*8+seed))*4
  g.fillRect(x,Math.round(y),1,h)
 }
 return c
}

/** A grump, `glad` once it's been cheered up. Finer pixels than the ground (GPX), to match KONO's friends:
 * a Smudge is a splat of ink with drops flying off it, a Crumple a balled-up page of lined homework, a Doze a
 * cloud that's been up too late, in a nightcap. */
export const GPX=2
const cache=new Map<string,HTMLCanvasElement>()
export function grumpArt(kind:GrumpKind,glad:boolean,hop:boolean):HTMLCanvasElement{
 const key=kind+glad+hop,had=cache.get(key);if(had)return had
 const W=34,H=30,c=canvas(W,H),g=c.getContext('2d')
 cache.set(key,c);if(!g)return c
 const sq=hop?1:0,cx=16.5,base=H-1
 const [line,body,light,shade]=kind==='smudge'?['#1d2147','#3a4590','#6573cc','#2b3470']:kind==='crumple'?['#6b5b52','#f7f1e2','#ffffff','#d8ccb6']:['#4a4a78','#cdd3ee','#f3f5ff','#a7aed6']
 const blob=(x:number,y:number,ox:number,oy:number,rx:number,ry:number)=>((x-ox)/rx)**2+((y-oy)/ry)**2<=1
 const angle=(x:number,y:number,oy:number)=>Math.atan2(y-oy,x-cx)
 const inside=(x:number,y:number)=>{
  if(y>base)return false
  if(kind==='smudge'){
   // Lobes all round, like ink dropped on a page, and a couple of loose drops.
   const oy=base-9+sq,r=9.3+2.1*Math.sin(angle(x,y,oy)*6+.7)+1.1*Math.sin(angle(x,y,oy)*11)
   return Math.hypot((x-cx)*(.86-sq*.03),y-oy)<=r||blob(x,y,4,base-19+sq*2,1.8,1.8)||blob(x,y,28.5,base-21+sq*3,2.4,2.4)||blob(x,y,31.5,base-3,1.6,1.6)
  }
  if(kind==='crumple'){const oy=base-11+sq,r=11+[0,-1.4,.5,-1,.8,-.6,.2,-1.6,.6,-.4,.9,-1.2][Math.floor((angle(x,y,oy)+Math.PI)/Math.PI*6)%12];return Math.hypot((x-cx)*.95,(y-oy)*(1+sq*.05))<=r}
  return blob(x,y,cx-9,base-6,6.6,6)||blob(x,y,cx-1.5,base-9+sq,8.5,8)||blob(x,y,cx+8.5,base-6.5,7.2,6.4)||(y>base-5&&y<base&&Math.abs(x-cx)<13)
 }
 const dot=(x:number,y:number,color:string)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),1,1)}
 const box=(x:number,y:number,w:number,h:number,color:string)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),w,h)}
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(inside(x,y)){
  const rim=!inside(x+1,y)||!inside(x-1,y)||!inside(x,y+1)||!inside(x,y-1)
  dot(x,y,rim?line:!inside(x-3,y-3)?light:!inside(x+3,y+3)?shade:body)
 }
 const ex=16,ey=base-(kind==='doze'?8:11)+sq
 if(kind==='crumple'){
  // Ruled blue lines and fold marks; a cheered-up page has been smoothed out.
  for(const [x,y,w] of [[-7,-5,5],[2,-6,6],[-8,5,6],[1,7,6]])box(ex+x,ey+y,w,1,'#8fbbe8')
  if(!glad)for(const [x,y] of [[-9,-1],[-8,-2],[-7,-3],[8,2],[7,3],[6,4],[3,-8],[4,-7],[-4,8],[-3,7]])dot(ex+x,ey+y,'#b5a68d')
 }
 if(kind==='doze'){
  // The nightcap, flopped to one side with a pompom.
  for(let k=0;k<7;k++)box(ex-4-k*.2+k*1.3,ey-8-k+sq,Math.max(2,11-k*1.5),1,k%4<2?'#7f8fe0':'#a9b6f5')
  box(ex-6,ey-7+sq,13,2,'#f3f5ff');box(ex-6,ey-5+sq,13,1,line);box(ex+6,ey-14+sq,3,3,'#ffd84a')
 }
 const face=kind==='smudge'?'#ffffff':line,cheek='#ff9ab0'
 if(glad){
  for(const x of [-6,3]){box(ex+x,ey,1,2,face);box(ex+x+1,ey-1,2,1,face);box(ex+x+3,ey,1,2,face)}
  box(ex-2,ey+3,5,1,face);box(ex-1,ey+4,3,1,'#ff7a94');box(ex-8,ey+3,2,1,cheek);box(ex+7,ey+3,2,1,cheek)
 }else if(kind==='doze'){
  // Heavy lids and a little yawn.
  for(const x of [-6,3]){box(ex+x,ey,4,1,face);box(ex+x+1,ey+1,2,1,face)}
  box(ex-1,ey+3,3,3,line);box(ex,ey+4,1,1,'#ff7a94')
 }else{
  // Round eyes under cross brows, and a wobbly pout.
  for(const x of [-6,3]){box(ex+x,ey,4,4,kind==='smudge'?'#fff':line);box(ex+x+(kind==='smudge'?1:0),ey+(kind==='smudge'?1:0),2,2,kind==='smudge'?line:'#fff')}
  const brow=kind==='smudge'?'#aab4f5':line
  box(ex-7,ey-3,2,1,brow);box(ex-5,ey-2,3,1,brow);box(ex+6,ey-3,2,1,brow);box(ex+3,ey-2,3,1,brow)
  box(ex-1,ey+6,3,1,face);dot(ex-2,ey+7,face);dot(ex+2,ey+7,face)
 }
 return c
}
/** Chunky words that pop out of things: +5 EXP, a star's cheer, LEVEL UP! */
export function popWord(g:CanvasRenderingContext2D,text:string,x:number,y:number,size:number,fill:[string,string],edge='#4a2618'){
 g.font=`900 ${size}px "Arial Rounded MT Bold","Nunito",system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round'
 g.lineWidth=size*.36;g.strokeStyle='#fff';g.strokeText(text,x,y)
 g.lineWidth=size*.22;g.strokeStyle=edge;g.strokeText(text,x,y)
 const f=g.createLinearGradient(0,y-size/2,0,y+size/2);f.addColorStop(.1,fill[0]);f.addColorStop(.9,fill[1])
 g.fillStyle=f;g.fillText(text,x,y)
}
