/** KONO Trails (components/KonoTrails): a side-view world KONO runs, jumps and climbs through. Three trails
 * joined by portals; on each, a friend with a quest and little grumps made of schoolwork worries (ink
 * smudges, crumpled paper, sleepy clouds). KONO tosses stars until a grump cheers up and pops into
 * treasures. Nobody is hurt: out of pep, KONO just has a tea break and carries on. Rules only, no drawing,
 * so they can be tested. Distances are world units (KONO is about 54 tall); y grows downward; time is seconds. */
export type TrailId='meadow'|'blossom'|'starry'
export type GrumpKind='smudge'|'crumple'|'doze'
export type Plat={x:number;y:number;w:number}
export type Rope={x:number;top:number;bottom:number}
export type Portal={x:number;y:number;to:TrailId;tx:number}
export type Decor={img:string;x:number;y:number;h:number}
export type Trail={id:TrailId;name:string;w:number;plats:Plat[];ropes:Rope[];portals:Portal[];decor:Decor[]
 friend:{id:string;name:string;x:number};grumps:{kind:GrumpKind;plat:number}[]
 quest:{kind:GrumpKind;n:number;ask:string;thanks:string}}

export const WORLD_H=760,GROUND=680
/** Per grump: pep (how many hearts of grumpiness), the bump it gives, trail points, how fast it wanders. */
export const GRUMPS:Record<GrumpKind,{name:string;plural:string;pep:number;bump:number;xp:number;speed:number;w:number;h:number}>={
 smudge:{name:'Smudge',plural:'Smudges',pep:24,bump:8,xp:5,speed:38,w:46,h:38},
 crumple:{name:'Crumple',plural:'Crumples',pep:46,bump:12,xp:9,speed:55,w:48,h:44},
 doze:{name:'Doze',plural:'Dozes',pep:80,bump:15,xp:15,speed:30,w:60,h:42},
}
// Every trail's first platform is its ground.
export const TRAILS:Trail[]=[
 {id:'meadow',name:'Sunny Meadow',w:2300,
  plats:[{x:0,y:GROUND,w:2300},{x:330,y:585,w:260},{x:640,y:495,w:300},{x:360,y:400,w:230},{x:1010,y:585,w:240},{x:1240,y:400,w:330},{x:1640,y:580,w:280},{x:1700,y:330,w:320}],
  ropes:[{x:1300,top:400,bottom:GROUND},{x:1890,top:330,bottom:580},{x:560,top:400,bottom:585}],
  portals:[{x:2210,y:GROUND,to:'blossom',tx:150}],
  decor:[{img:'cottage',x:130,y:GROUND,h:190},{img:'tree-round',x:560,y:GROUND,h:190},{img:'flower-grass',x:400,y:GROUND,h:42},{img:'mailbox',x:290,y:GROUND,h:86},{img:'flower-grass-b',x:760,y:GROUND,h:44},{img:'tree-round',x:980,y:GROUND,h:160},{img:'bench',x:1150,y:GROUND,h:66},{img:'grass-tall',x:1480,y:GROUND,h:54},{img:'tree-round',x:1560,y:GROUND,h:200},{img:'flower-grass',x:1830,y:GROUND,h:42},{img:'lantern',x:2060,y:GROUND,h:120},{img:'sign',x:2120,y:GROUND,h:84},{img:'flower-grass-b',x:700,y:495,h:38},{img:'grass-tall',x:1420,y:400,h:44},{img:'flower-grass',x:1800,y:330,h:40}],
  friend:{id:'bunny',name:'Clover',x:235},
  grumps:[{kind:'smudge',plat:0},{kind:'smudge',plat:0},{kind:'smudge',plat:0},{kind:'smudge',plat:2},{kind:'smudge',plat:4},{kind:'smudge',plat:5},{kind:'crumple',plat:7}],
  quest:{kind:'smudge',n:5,ask:'Those little ink Smudges are so grumpy today. Could you cheer up 5 of them with your stars?',thanks:'The meadow is all smiles again. Thank you, KONO!'}},
 {id:'blossom',name:'Blossom Woods',w:2500,
  plats:[{x:0,y:GROUND,w:2500},{x:260,y:580,w:240},{x:540,y:480,w:250},{x:830,y:380,w:280},{x:1180,y:500,w:240},{x:1180,y:270,w:380},{x:1640,y:585,w:260},{x:1900,y:470,w:260},{x:1640,y:360,w:220}],
  ropes:[{x:1010,top:380,bottom:GROUND},{x:1370,top:270,bottom:500},{x:2100,top:470,bottom:GROUND}],
  portals:[{x:90,y:GROUND,to:'meadow',tx:2130},{x:2400,y:GROUND,to:'starry',tx:150}],
  decor:[{img:'tree-cherry',x:300,y:GROUND,h:230},{img:'sign',x:170,y:GROUND,h:84},{img:'lantern',x:470,y:GROUND,h:124},{img:'grass-edge',x:640,y:GROUND,h:48},{img:'tree-cherry',x:880,y:GROUND,h:210},{img:'flower-grass-b',x:1080,y:GROUND,h:44},{img:'bench',x:1240,y:GROUND,h:66},{img:'tree-cherry',x:1500,y:GROUND,h:240},{img:'lantern',x:1790,y:GROUND,h:124},{img:'grass-tall',x:1960,y:GROUND,h:50},{img:'tree-cherry',x:2230,y:GROUND,h:220},{img:'flower-grass',x:920,y:380,h:40},{img:'tree-cherry',x:1470,y:270,h:150},{img:'flower-grass-b',x:1700,y:360,h:40}],
  friend:{id:'fox',name:'Ember',x:400},
  grumps:[{kind:'smudge',plat:0},{kind:'crumple',plat:0},{kind:'crumple',plat:0},{kind:'crumple',plat:3},{kind:'crumple',plat:5},{kind:'smudge',plat:2},{kind:'crumple',plat:7},{kind:'doze',plat:5}],
  quest:{kind:'crumple',n:6,ask:'Somebody keeps crumpling up their homework, and the Crumples feel awful. Can you cheer up 6 of them?',thanks:'All smoothed out! You have a gift, KONO.'}},
 {id:'starry',name:'Starry Hollow',w:2300,
  plats:[{x:0,y:GROUND,w:2300},{x:300,y:570,w:280},{x:650,y:470,w:220},{x:330,y:370,w:260},{x:930,y:570,w:300},{x:980,y:330,w:320},{x:1390,y:470,w:260},{x:1720,y:570,w:240},{x:1720,y:350,w:340}],
  ropes:[{x:380,top:370,bottom:570},{x:1160,top:330,bottom:570},{x:1880,top:350,bottom:570}],
  portals:[{x:90,y:GROUND,to:'blossom',tx:2320}],
  decor:[{img:'sign',x:170,y:GROUND,h:84},{img:'lantern',x:320,y:GROUND,h:124},{img:'tree-round',x:560,y:GROUND,h:210},{img:'grass-tall',x:760,y:GROUND,h:50},{img:'lantern',x:900,y:GROUND,h:124},{img:'tree-cherry',x:1120,y:GROUND,h:220},{img:'bench',x:1350,y:GROUND,h:66},{img:'tree-round',x:1560,y:GROUND,h:190},{img:'lantern',x:1700,y:GROUND,h:124},{img:'cottage',x:2110,y:GROUND,h:190},{img:'lantern',x:1240,y:330,h:100},{img:'lantern',x:1990,y:350,h:100}],
  friend:{id:'owl',name:'Hoot',x:430},
  grumps:[{kind:'crumple',plat:0},{kind:'doze',plat:0},{kind:'doze',plat:0},{kind:'doze',plat:5},{kind:'doze',plat:8},{kind:'crumple',plat:4},{kind:'crumple',plat:6},{kind:'smudge',plat:3}],
  quest:{kind:'doze',n:6,ask:'The Dozes stayed up far too late and now they drift about, grumbling. Would you cheer up 6 of them?',thanks:'Hoo-ray! Sweet dreams for everyone tonight.'}},
]
export const trailOf=(id:TrailId)=>TRAILS.find(t=>t.id===id)??TRAILS[0]

/* ── Trail level (kept on this device, apart from KONO's own Lv. which only grows from real life) ────────── */
export type Save={xp:number;at:TrailId;day:string;done:TrailId[]}
export const QUEST_XP=40
/** Points from level `lv` to the next. */
export const levelNeed=(lv:number)=>20+lv*15
export function trailLevel(xp:number):{lv:number;have:number;need:number}{
 let lv=1,left=Math.max(0,Math.floor(xp))
 while(left>=levelNeed(lv)){left-=levelNeed(lv);lv++}
 return {lv,have:left,need:levelNeed(lv)}
}
export const maxPep=(lv:number)=>50+lv*8
export const starPower=(lv:number)=>9+lv*2
/** What this device kept; anything odd starts fresh, and quests can be done again each day. */
export function readSave(raw:string|null,today:string):Save{
 let s:Partial<Save>={}
 try{const v:unknown=JSON.parse(raw||'{}');if(v&&typeof v==='object')s=v as Partial<Save>}catch{/* starts fresh */}
 const known=(id:unknown):id is TrailId=>TRAILS.some(t=>t.id===id)
 return {xp:Number.isFinite(s.xp)?Math.max(0,s.xp as number):0,at:known(s.at)?s.at:'meadow',day:today,done:s.day===today&&Array.isArray(s.done)?s.done.filter(known):[]}
}

/* ── The world as it runs ───────────────────────────────────────────────────────────────────────────────── */
export type Input={left:boolean;right:boolean;up:boolean;down:boolean;jump:boolean;star:boolean}
export const NO_INPUT:Input={left:false,right:false,up:false,down:false,jump:false,star:false}
export type Hero={x:number;y:number;vx:number;vy:number;face:1|-1;on:number|null;rope:number|null;pep:number;safe:number;tossed:number;tea:number;through:number|null}
export type Grump={kind:GrumpKind;plat:number;x:number;y:number;dir:1|-1;pep:number;turn:number;hit:number;push:number;gone:number}
export type Star={x:number;y:number;vx:number;life:number}
export type Drop={x:number;y:number;vy:number;floor:number;what:string;age:number}
export type Event=
 |{type:'jump'|'toss'|'portal'|'tea'|'rested'}
 |{type:'hit';x:number;y:number;n:number;crit:boolean}
 |{type:'bump';x:number;y:number;n:number}
 |{type:'cheer';x:number;y:number;kind:GrumpKind;xp:number}
 |{type:'pick';x:number;y:number;what:string}
 |{type:'level';lv:number}
 |{type:'talk';text:string;done:boolean}
 |{type:'quest';got:number;n:number}
export type World={at:TrailId;hero:Hero;grumps:Grump[];stars:Star[];drops:Drop[];xp:number;score:number
 /** Today's quests: how many cheered so far (missing: not asked yet), and which are finished. */
 quests:Partial<Record<TrailId,number>>;done:TrailId[];held:Input}

const RUN=235,JUMP=640,GRAVITY=1750,CLIMB=165,TOSS=.34,REACH=.42,TEA=2.6,BACK=9
export const TREASURES=['acorn','clover','blossom','leaf','feather','star']
type Rng=()=>number

const newGrump=(t:Trail,g:{kind:GrumpKind;plat:number},rng:Rng):Grump=>{
 const p=t.plats[g.plat],from=g.plat===0?520:p.x+40,to=g.plat===0?p.w-260:p.x+p.w-40
 return {kind:g.kind,plat:g.plat,x:from+rng()*(to-from),y:p.y,dir:rng()<.5?-1:1,pep:GRUMPS[g.kind].pep,turn:1+rng()*3,hit:0,push:0,gone:0}
}
const newHero=(x:number,lv:number):Hero=>({x,y:GROUND,vx:0,vy:0,face:1,on:0,rope:null,pep:maxPep(lv),safe:1,tossed:0,tea:0,through:null})
export function newWorld(save:Save,rng:Rng=Math.random):World{
 const t=trailOf(save.at)
 return {at:t.id,hero:newHero(t.portals.length>1||t.id!=='meadow'?200:180,trailLevel(save.xp).lv),grumps:t.grumps.map(g=>newGrump(t,g,rng)),stars:[],drops:[],xp:save.xp,score:0,quests:{},done:[...save.done],held:{...NO_INPUT}}
}
export const saveOf=(w:World,today:string):Save=>({xp:w.xp,at:w.at,day:today,done:w.done})

export type Near={kind:'portal';portal:Portal}|{kind:'friend'}|null
/** What ↑ does where KONO stands: a portal to step through, or a friend to talk to. */
export function nearby(w:World):Near{
 const t=trailOf(w.at),h=w.hero
 if(h.on===null)return null
 const portal=t.portals.find(p=>Math.abs(p.x-h.x)<46&&Math.abs(p.y-h.y)<8)
 if(portal)return {kind:'portal',portal}
 return Math.abs(t.friend.x-h.x)<70&&h.y===GROUND?{kind:'friend'}:null
}
function gain(w:World,xp:number,out:Event[]){
 const was=trailLevel(w.xp).lv
 w.xp+=xp
 const lv=trailLevel(w.xp).lv
 if(lv>was){w.hero.pep=maxPep(lv);out.push({type:'level',lv})}
}
/** Talking to a trail's friend: they ask, say how it's going, or say thanks (which pays). */
export function talk(w:World,out:Event[]=[]):Event[]{
 const t=trailOf(w.at),q=t.quest,got=w.quests[t.id]
 if(w.done.includes(t.id))out.push({type:'talk',text:'What a lovely day for a walk. Come back tomorrow, I may need you again!',done:true})
 else if(got===undefined){w.quests[t.id]=0;out.push({type:'talk',text:q.ask,done:false})}
 else if(got<q.n)out.push({type:'talk',text:got+' of '+q.n+' '+GRUMPS[q.kind].plural+' cheered up so far. You’re doing great!',done:false})
 else{w.done.push(t.id);w.score+=15;out.push({type:'talk',text:q.thanks+' (+'+QUEST_XP+' EXP)',done:true});gain(w,QUEST_XP,out)}
 return out
}
function travel(w:World,p:Portal,rng:Rng){
 const t=trailOf(p.to)
 w.at=t.id;w.stars=[];w.drops=[];w.grumps=t.grumps.map(g=>newGrump(t,g,rng))
 Object.assign(w.hero,{x:p.tx,y:GROUND,vx:0,vy:0,on:0,rope:null,safe:1.2,through:null})
}

/** Moves the world on by `dt` seconds (at most 1/30) with these keys held; says what happened. */
export function step(w:World,input:Input,dt:number,rng:Rng=Math.random):Event[]{
 const out:Event[]=[],t=trailOf(w.at),h=w.hero,was=w.held,lv=trailLevel(w.xp).lv
 const pressed=(k:keyof Input)=>input[k]&&!was[k]
 h.safe=Math.max(0,h.safe-dt);h.tossed=Math.max(0,h.tossed-dt)
 if(h.tea>0){
  // A tea break: a moment to sit down, then all better.
  h.tea-=dt;h.vx=0
  if(h.tea<=0){h.tea=0;h.pep=maxPep(lv);h.safe=2;out.push({type:'rested'})}
 }else{
  const dir=(input.right?1:0)-(input.left?1:0)
  if(dir)h.face=dir as 1|-1
  // ↑ at a portal or a friend; anywhere else on a rope, it climbs.
  if(pressed('up')){
   const near=nearby(w)
   if(near?.kind==='portal'){travel(w,near.portal,rng);w.held={...input};out.push({type:'portal'});return out}
   if(near?.kind==='friend')talk(w,out)
  }
  if(h.rope===null&&(input.up||input.down)){
   const i=t.ropes.findIndex(r=>Math.abs(r.x-h.x)<24&&(input.up?h.y>r.top+4&&h.y<=r.bottom+4:h.y>=r.top-4&&h.y<r.bottom-4))
   if(i>=0){h.rope=i;h.x=t.ropes[i].x;h.on=null;h.vx=h.vy=0}
  }
  if(h.rope!==null){
   const r=t.ropes[h.rope]
   h.y+=((input.down?1:0)-(input.up?1:0))*CLIMB*dt
   if(pressed('jump')&&dir){h.rope=null;h.vy=-JUMP*.6;h.vx=dir*RUN;out.push({type:'jump'})}
   else if(h.y<=r.top){h.y=r.top;h.rope=null;h.on=t.plats.findIndex(p=>p.y===r.top&&r.x>=p.x&&r.x<=p.x+p.w)}
   else if(h.y>=r.bottom){h.y=r.bottom;h.rope=null;h.on=t.plats.findIndex(p=>p.y===r.bottom&&r.x>=p.x&&r.x<=p.x+p.w)}
   if(h.on===-1)h.on=null
  }else{
   const pull=h.on===null?6:14
   h.vx+=(dir*RUN-h.vx)*Math.min(1,pull*dt)
   if(pressed('jump')&&h.on!==null){
    // ↓ and jump: down through a platform (never through the ground).
    if(input.down&&h.on!==0){h.through=h.on;h.on=null;h.vy=60}else{h.on=null;h.vy=-JUMP}
    out.push({type:'jump'})
   }
  }
  if(input.star&&h.tossed<=0&&h.rope===null){h.tossed=TOSS;w.stars.push({x:h.x+h.face*24,y:h.y-28,vx:h.face*620,life:REACH});out.push({type:'toss'})}
 }
 if(h.rope===null){
  h.x=Math.max(30,Math.min(t.w-30,h.x+h.vx*dt))
  if(h.on!==null){const p=t.plats[h.on];if(h.x<p.x-8||h.x>p.x+p.w+8)h.on=null}
  if(h.on===null){
   const y0=h.y
   h.vy=Math.min(900,h.vy+GRAVITY*dt);h.y+=h.vy*dt
   // Platforms only catch KONO from above.
   if(h.vy>0){
    const i=t.plats.findIndex((p,k)=>k!==h.through&&y0<=p.y+.01&&h.y>=p.y&&h.x>=p.x-8&&h.x<=p.x+p.w+8)
    if(i>=0){h.y=t.plats[i].y;h.vy=0;h.on=i;h.through=null}
   }
  }
 }
 for(const g of w.grumps){
  const k=GRUMPS[g.kind],p=t.plats[g.plat]
  if(g.gone>0){g.gone-=dt;if(g.gone<=0)Object.assign(g,newGrump(t,g,rng),{gone:0});continue}
  g.hit=Math.max(0,g.hit-dt);g.turn-=dt
  if(g.turn<=0){g.turn=1.5+rng()*3;if(rng()<.5)g.dir=-g.dir as 1|-1}
  g.x+=(g.hit>0?g.push:g.dir*k.speed)*dt
  const lo=p.x+24,hi=p.x+p.w-24
  if(g.x<lo){g.x=lo;g.dir=1}
  if(g.x>hi){g.x=hi;g.dir=-1}
  if(h.safe<=0&&h.tea<=0&&Math.abs(g.x-h.x)<(k.w+34)/2-6&&h.y>g.y-k.h+4&&h.y-46<g.y){
   h.pep=Math.max(0,h.pep-k.bump);h.safe=1.3;h.rope=null;h.vx=(h.x<g.x?-1:1)*300;h.vy=-260;h.on=null
   out.push({type:'bump',x:h.x,y:h.y-54,n:k.bump})
   if(h.pep===0){h.tea=TEA;h.vx=0;out.push({type:'tea'})}
  }
 }
 w.stars=w.stars.filter(s=>{
  s.x+=s.vx*dt;s.life-=dt
  const g=w.grumps.find(m=>m.gone<=0&&Math.abs(m.x-s.x)<GRUMPS[m.kind].w/2+8&&s.y>m.y-GRUMPS[m.kind].h-14&&s.y<m.y+6)
  if(!g)return s.life>0
  const k=GRUMPS[g.kind],crit=rng()<.15,n=Math.round(starPower(lv)*(.85+rng()*.3)*(crit?1.8:1))
  g.pep-=n;g.hit=.22;g.push=Math.sign(s.vx)*130;g.dir=(s.vx>0?-1:1)
  out.push({type:'hit',x:g.x,y:g.y-k.h,n,crit})
  if(g.pep<=0){
   g.gone=BACK;w.score+=k.xp/5
   w.drops.push({x:g.x,y:g.y-20,vy:-330,floor:g.y,what:TREASURES[Math.floor(rng()*TREASURES.length)%TREASURES.length],age:0})
   out.push({type:'cheer',x:g.x,y:g.y-k.h/2,kind:g.kind,xp:k.xp})
   const q=t.quest,got=w.quests[t.id]
   if(got!==undefined&&got<q.n&&q.kind===g.kind){w.quests[t.id]=got+1;out.push({type:'quest',got:got+1,n:q.n})}
   gain(w,k.xp,out)
  }
  return false
 })
 w.drops=w.drops.filter(d=>{
  d.age+=dt
  if(d.y<d.floor||d.vy<0){d.vy+=GRAVITY*.6*dt;d.y=Math.min(d.floor,d.y+d.vy*dt)}
  if(d.age>.5&&Math.abs(d.x-h.x)<40&&d.y>h.y-70&&d.y<h.y+30){w.score+=1;out.push({type:'pick',x:d.x,y:d.y,what:d.what});return false}
  return d.age<30
 })
 w.held={...input}
 return out
}
