/** KONO's Snowball Fight (components/SnowballFight): a 45-second round. Snowmen pop up from behind six snow
 * forts (three far, three near); tap one to lob a snowball at it. A hit snowman is a point (two once you've
 * hit five in a row), a golden snowman is five, and the penguins are friends: hitting one costs three and
 * the streak. A throw that hits nothing ends the streak too. Everything is in 0–1 screen units and steps in
 * frames (60 a second), with a seeded random, so a round can be replayed in tests. */

export type Kind='snowman'|'gold'|'penguin'
export type Target={id:number;fort:number;kind:Kind;age:number;life:number;hit:number}
export type Ball={id:number;x:number;y:number;t:number}
export type Splat={x:number;y:number;t:number;text:string;good:boolean}
export type Round={t:number;length:number;forts:{x:number;y:number;scale:number}[];targets:Target[];balls:Ball[];splats:Splat[];score:number;streak:number;best:number;hits:number;throws:number;next:number;seed:number;ids:number;over:boolean}

export const FPS=60,ROUND_SECONDS=45,FLIGHT=20,RISE=10
/** Where KONO throws from (bottom middle). */
export const FROM={x:0.5,y:0.96}
export const FORTS=[{x:0.2,y:0.44,scale:0.72},{x:0.5,y:0.4,scale:0.72},{x:0.8,y:0.44,scale:0.72},{x:0.16,y:0.7,scale:1},{x:0.5,y:0.66,scale:1},{x:0.84,y:0.7,scale:1}]

const rnd=(r:Round)=>{r.seed=(Math.imul(r.seed,1664525)+1013904223)>>>0;return r.seed/4294967296}
export function newRound(seed=Date.now()>>>0):Round{
 return {t:0,length:ROUND_SECONDS*FPS,forts:FORTS,targets:[],balls:[],splats:[],score:0,streak:0,best:0,hits:0,throws:0,next:40,seed:seed>>>0||1,ids:0,over:false}
}
export const secondsLeft=(r:Round)=>Math.max(0,Math.ceil((r.length-r.t)/FPS))
/** How far up a target is, 0 (hidden) to 1 (all the way up): it rises, stays, then ducks. */
export function upness(x:Target){if(x.hit)return Math.max(0,1-x.hit/14);if(x.age<RISE)return x.age/RISE;if(x.age>x.life-RISE)return Math.max(0,(x.life-x.age)/RISE);return 1}
/** A target's centre on screen (its head when up). */
export function targetAt(r:Round,x:Target){const f=r.forts[x.fort];return {x:f.x,y:f.y+(0.075-0.205*upness(x))*f.scale,r:0.075*f.scale}}

/** Moves the round on by `n` frames: targets rise and duck, new ones pop up (faster as time runs out),
 * snowballs fly and land. */
export function step(r0:Round,n=1):Round{
 if(r0.over)return r0
 const r:Round={...r0,targets:r0.targets.map(x=>({...x})),balls:r0.balls.map(b=>({...b})),splats:r0.splats.map(s=>({...s}))}
 for(let k=0;k<n;k++){
  r.t++
  for(const x of r.targets){x.age++;if(x.hit)x.hit++}
  r.targets=r.targets.filter(x=>x.hit?x.hit<16:x.age<x.life)
  if(r.t>=r.next&&r.t<r.length-30){
   const free=r.forts.map((_,i)=>i).filter(i=>!r.targets.some(x=>x.fort===i))
   if(free.length){
    const fort=free[Math.floor(rnd(r)*free.length)],roll=rnd(r),late=r.t/r.length
    const kind:Kind=roll<0.07?'gold':roll<0.25?'penguin':'snowman'
    r.targets.push({id:++r.ids,fort,kind,age:0,life:Math.round((kind==='gold'?55:95-late*35)+rnd(r)*25),hit:0})
   }
   r.next=r.t+Math.round(Math.max(16,46-r.t/r.length*28)+rnd(r)*18)
  }
  for(const b of r.balls){b.t++;if(b.t===FLIGHT)land(r,b)}
  r.balls=r.balls.filter(b=>b.t<FLIGHT)
  for(const s of r.splats)s.t++
  r.splats=r.splats.filter(s=>s.t<45)
  if(r.t>=r.length&&!r.balls.length){r.over=true;break}
 }
 return r
}

function land(r:Round,b:Ball){
 // The target nearest where the ball lands that's up enough to hit (an easy-going radius for little fingers).
 let pick:Target|null=null,best=Infinity
 for(const x of r.targets){if(x.hit||upness(x)<0.45)continue;const c=targetAt(r,x),d=Math.hypot(c.x-b.x,(c.y-b.y)*1.2);if(d<c.r*1.9&&d<best){best=d;pick=x}}
 if(!pick){r.streak=0;r.splats.push({x:b.x,y:b.y,t:0,text:'',good:false});return}
 pick.hit=1;const c=targetAt(r,pick)
 if(pick.kind==='penguin'){r.score=Math.max(0,r.score-3);r.streak=0;r.splats.push({x:c.x,y:c.y,t:0,text:'Sorry, penguin! −3',good:false});return}
 r.hits++;r.streak++;r.best=Math.max(r.best,r.streak)
 const pts=pick.kind==='gold'?5:r.streak>=5?2:1
 r.score+=pts;r.splats.push({x:c.x,y:c.y,t:0,text:'+'+pts+(pick.kind==='gold'?' ✨':''),good:true})
}

/** Throws a snowball at (x, y). Up to three in the air at once. */
export function toss(r:Round,x:number,y:number):Round{
 if(r.over||r.t>=r.length||r.balls.length>=3)return r
 return {...r,ids:r.ids+1,throws:r.throws+1,balls:[...r.balls,{id:r.ids+1,x:Math.min(1,Math.max(0,x)),y:Math.min(1,Math.max(0,y)),t:0}]}
}
/** Where a ball is in the air: an arc from KONO's paws up and over to where it lands. */
export function ballAt(b:Ball){const k=b.t/FLIGHT;return {x:FROM.x+(b.x-FROM.x)*k,y:FROM.y+(b.y-FROM.y)*k-Math.sin(k*Math.PI)*0.18,size:1-k*0.45}}
