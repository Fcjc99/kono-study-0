/** Life on KONO's 3D island (components/world3d): the vegetable garden, fish and bugs KONO has met,
 * things it has dug up and cooked, and what has been built out of doors.
 *
 * Kept on this device only, one entry for each plan ('kono-isle:<plan>'), apart from the account's data: nothing
 * there changes, and losing this entry only empties the 3D island's garden. In keeping with KONO's promises, nothing
 * wilts, breaks or runs out for being away, and none of it costs or earns coins. */

// ── The garden ──────────────────────────────────────────────────────────────────────────────────
/** A crop is ready after `need` growths. A growth is a watering (once a day) or a thing finished in the planner. */
export type CropId='radish'|'strawberry'|'tomato'|'sunflower'|'pumpkin'|'moonmelon'
export type Crop={id:CropId;name:string;many:string;need:number;gives:number;note:string}
export const CROPS:Crop[]=[
 {id:'radish',name:'radish',many:'radishes',need:2,gives:3,note:'Quick and crunchy'},
 {id:'strawberry',name:'strawberry',many:'strawberries',need:3,gives:4,note:'A friend’s favorite'},
 {id:'tomato',name:'tomato',many:'tomatoes',need:3,gives:3,note:'Climbs its little stake'},
 {id:'sunflower',name:'sunflower',many:'sunflowers',need:4,gives:2,note:'Turns to look at you'},
 {id:'pumpkin',name:'pumpkin',many:'pumpkins',need:5,gives:1,note:'Slow, round and proud'},
 {id:'moonmelon',name:'moonmelon',many:'moonmelons',need:7,gives:1,note:'Glows after dark'},
]
export const PLOTS=6
/** `base` is how many things had been finished in the planner when it was planted; `watered` the days it was watered. */
export type Plot={crop:CropId;base:number;watered:string[]}

// ── Fish ────────────────────────────────────────────────────────────────────────────────────────
export type FishShape='slim'|'round'|'flat'|'long'|'jelly'|'crab'|'horse'
export type Fish={id:string;name:string;where:'sea'|'pond';when?:'day'|'night';season?:'warm'|'cold';rare?:boolean;cm:[number,number];shape:FishShape;colors:[number,number,number];says:string}
export const FISH:Fish[]=[
 {id:'butterbean',name:'Butterbean',where:'sea',cm:[6,13],shape:'slim',colors:[0xf7cf62,0xfff3cf,0xe9964a],says:'Travels in a very small crowd.'},
 {id:'pinstripe',name:'Pinstripe',where:'sea',cm:[18,34],shape:'slim',colors:[0x5f9fd4,0xf3f7ff,0x35517f],says:'Always looks ready for a meeting.'},
 {id:'puddinghead',name:'Puddinghead',where:'sea',cm:[14,28],shape:'round',colors:[0xf2b27a,0xfff4e2,0xc9774a],says:'Puffs up when it’s praised.'},
 {id:'pancake-sole',name:'Pancake sole',where:'sea',cm:[22,46],shape:'flat',colors:[0xd9a56a,0xf6e0bd,0xa8703f],says:'Has not got up today. May not.'},
 {id:'ribbonfish',name:'Ribbon eel',where:'sea',cm:[60,118],shape:'long',colors:[0xf08aa4,0xffe2ea,0xc4527a],says:'Forgets where it ends.'},
 {id:'teacup-horse',name:'Teacup seahorse',where:'sea',when:'day',cm:[4,9],shape:'horse',colors:[0xf4a259,0xffe0b8,0xd9713f],says:'Bows before it leaves.'},
 {id:'button-crab',name:'Button crab',where:'sea',cm:[5,11],shape:'crab',colors:[0xe2604c,0xffd9c4,0xb8443a],says:'Walked here. Sideways.'},
 {id:'night-light',name:'Night-light jelly',where:'sea',when:'night',cm:[12,30],shape:'jelly',colors:[0xb9a6ff,0xf0eaff,0x8f7be0],says:'Leaves itself on, just in case.'},
 {id:'wishfish',name:'Wishfish',where:'sea',when:'night',rare:true,cm:[20,38],shape:'slim',colors:[0x3d4c9a,0xffe28a,0xffd152],says:'Nobody sees it twice in one night.'},
 {id:'frostfin',name:'Frostfin',where:'sea',season:'cold',cm:[24,41],shape:'slim',colors:[0xbfdcf4,0xffffff,0x7fa9d8],says:'Wears its own scarf.'},
 {id:'lilypad-carp',name:'Lilypad carp',where:'pond',cm:[20,44],shape:'round',colors:[0x8fb551,0xf1f3cf,0x5f8a3c],says:'Thinks it is a leaf. Let it.'},
 {id:'peach-koi',name:'Peach koi',where:'pond',cm:[25,52],shape:'slim',colors:[0xf7a57c,0xfff6ee,0xe2574c],says:'Comes when it hears biscuits.'},
 {id:'glass-shrimp',name:'Glass shrimp',where:'pond',cm:[2,5],shape:'crab',colors:[0xcfe9e6,0xffffff,0x8fc4bf],says:'You can see what it’s thinking.'},
 {id:'old-mossback',name:'Old Mossback',where:'pond',rare:true,cm:[58,93],shape:'round',colors:[0x5d7f5a,0xd9d9a8,0x3d5c40],says:'Older than the pond. Won’t say how.'},
]
export const canMeet=(where:Fish['where'],night:boolean,winter:boolean)=>FISH.filter(f=>f.where===where&&(!f.when||(f.when==='night')===night)&&(!f.season||(f.season==='cold')===winter))
/** Who bites: rare fish seldom do; one KONO hasn't met is a little more likely. `roll` and `size` are 0–1. */
export function biteOf(where:Fish['where'],night:boolean,winter:boolean,met:Record<string,Caught>,roll:number,size:number):{fish:Fish;cm:number}{
 const pool=canMeet(where,night,winter),weight=(f:Fish)=>(f.rare?1:5)*(met[f.id]?1:1.6),total=pool.reduce((a,f)=>a+weight(f),0);let at=roll*total,fish=pool[pool.length-1]
 for(const f of pool){at-=weight(f);if(at<0){fish=f;break}}
 // Most are middling; a few are whoppers
 return {fish,cm:Math.round(fish.cm[0]+(fish.cm[1]-fish.cm[0])*Math.pow(size,1.4))}
}

// ── Small flying and crawling things ────────────────────────────────────────────────────────────
export type BugKind='flutter'|'beetle'|'glow'|'hum'
export type Bug={id:string;name:string;kind:BugKind;when:'day'|'night';season?:'warm'|'cold';colors:[number,number];says:string}
export const BUGS:Bug[]=[
 {id:'marmalade',name:'Marmalade flutter',kind:'flutter',when:'day',season:'warm',colors:[0xf59a3c,0x7a4130],says:'Smells faintly of toast.'},
 {id:'bluebell',name:'Bluebell wing',kind:'flutter',when:'day',season:'warm',colors:[0x7fa8e8,0x35517f],says:'Only lands on things it likes.'},
 {id:'polka',name:'Polka beetle',kind:'beetle',when:'day',season:'warm',colors:[0xe2574c,0x3a2a2e],says:'Counts its own spots. Often.'},
 {id:'humbug',name:'Humbug',kind:'hum',when:'day',season:'warm',colors:[0xffd25e,0x5a3a2a],says:'Humming a tune you nearly know.'},
 {id:'acorn-beetle',name:'Acorn beetle',kind:'beetle',when:'day',colors:[0xa9682f,0x6b4632],says:'Will not admit it isn’t an acorn.'},
 {id:'frost-flutter',name:'Frost flutter',kind:'flutter',when:'day',season:'cold',colors:[0xcfe6ff,0x7f9fd0],says:'Leaves a snowflake where it sat.'},
 {id:'velvet-moth',name:'Velvet moth',kind:'flutter',when:'night',colors:[0x9a7fb8,0x4a3a5e],says:'Is mostly here for the lanterns.'},
 {id:'lamplighter',name:'Lamplighter',kind:'glow',when:'night',season:'warm',colors:[0xffe46a,0x5a4a3a],says:'Blinks twice for hello.'},
 {id:'moon-beetle',name:'Moon beetle',kind:'beetle',when:'night',colors:[0x8f9ad8,0x2f3568],says:'Polishes itself every evening.'},
 {id:'snow-moth',name:'Snow moth',kind:'flutter',when:'night',season:'cold',colors:[0xf4f7ff,0xaebadf],says:'You only see it when it moves.'},
]
export const bugsOut=(night:boolean,winter:boolean)=>BUGS.filter(b=>(b.when==='night')===night&&(!b.season||(b.season==='cold')===winter))

// ── Things buried in the ground ─────────────────────────────────────────────────────────────────
export type Relic={id:string;name:string;says:string}
/** Three sparkling patches a day (`dig-0` to `dig-2` in `gathered`). */
export const DIGS=3
export const RELICS:Relic[]=[
 {id:'teacup',name:'Chipped teacup',says:'Someone small had tea here once.'},{id:'button',name:'Brass button',says:'From a very smart coat.'},{id:'bell',name:'Tiny bell',says:'Still rings, if you listen closely.'},
 {id:'key',name:'Old key',says:'It fits nothing. Yet.'},{id:'marble',name:'Glass marble',says:'There’s a whole sky inside.'},{id:'swirl',name:'Stone swirl',says:'A shell so old it turned to stone.'},
 {id:'spoon',name:'Bent spoon',says:'For digging, or for soup.'},{id:'horse',name:'Wooden horse',says:'Missing one ear. Doesn’t mind.'},{id:'map',name:'Star map',says:'One star is circled in pencil.'},
 {id:'snail',name:'Clockwork snail',says:'Winds down slowly. Very slowly.'},{id:'egg',name:'Painted egg',says:'Far too pretty to open.'},{id:'music-box',name:'Music box',says:'Plays four notes, then thinks.'},
]
/** What's in the ground: something new to KONO first, while there is any. */
export function digUp(l:IslandLife,roll:number):Relic{const fresh=RELICS.filter(r=>!l.found['relic:'+r.id]),from=fresh.length?fresh:RELICS;return from[Math.min(from.length-1,Math.floor(roll*from.length))]}

// ── Cooking ─────────────────────────────────────────────────────────────────────────────────────
export type Dish={id:string;name:string;uses:Partial<Record<CropId,number>>;says:string}
export const DISHES:Dish[]=[
 {id:'radish-toast',name:'Radish toast',uses:{radish:2},says:'Crunch. Crunch. Crunch.'},{id:'berry-shortcake',name:'Berry shortcake',uses:{strawberry:3},says:'There were four slices. There are now none.'},
 {id:'tomato-soup',name:'Tomato soup',uses:{tomato:2},says:'Warm all the way down to the feet.'},{id:'sunny-salad',name:'Sunny salad',uses:{sunflower:1,radish:1,tomato:1},says:'Tastes like the middle of the day.'},
 {id:'pumpkin-pie',name:'Pumpkin pie',uses:{pumpkin:1},says:'KONO saved you the biggest piece.'},{id:'harvest-stew',name:'Harvest stew',uses:{pumpkin:1,tomato:1,radish:1},says:'Everything the garden had to say, in one pot.'},
 {id:'moon-sorbet',name:'Moonmelon sorbet',uses:{moonmelon:1,strawberry:1},says:'It glows a little. So does KONO.'},
]
export const canCook=(l:IslandLife,d:Dish)=>Object.entries(d.uses).every(([k,n])=>(l.basket[k]??0)>=n)
export const cook=(l:IslandLife,d:Dish):IslandLife=>!canCook(l,d)?l:note(Object.entries(d.uses).reduce((a,[k,n])=>take(a,k,n),l),'dish:'+d.id)

// ── Letters ─────────────────────────────────────────────────────────────────────────────────────
/** One a day, from whoever is about, with something useful tucked in. */
const LETTERS=['I walked past your house and it looked happy. So I felt happy.','Did you know you hum when you’re thinking? Please don’t stop.','I found these and thought of you. That’s the whole letter.','You did something hard this week. I noticed.','Today’s forecast: a bit of sky, then more sky.','If you’re tired, that counts as weather. Stay in.','I tried to draw you a map to my house but it’s mostly doodles.','Save me a seat by the water?']
export const letterFor=(today:string,from:string)=>{let h=0;for(const c of today+from)h=(h*31+c.charCodeAt(0))>>>0;return {text:LETTERS[h%LETTERS.length],item:(h>>>4)%2?'wood' as const:'stone' as const,n:2}}

// ── Building ────────────────────────────────────────────────────────────────────────────────────
export type BuildId='stepping-stone'|'fence'|'flower-box'|'bench'|'lantern'|'signpost'|'birdhouse'|'arch'|'swing'|'beehive'|'well'|'windmill'|'star-lamp'
export type Buildable={id:BuildId;name:string;wood:number;stone:number;stardust?:number;/** How much room it needs (0: walk over it) */r:number}
export const BUILDS:Buildable[]=[
 {id:'stepping-stone',name:'Stepping stones',wood:0,stone:1,r:0},{id:'fence',name:'Picket fence',wood:1,stone:0,r:.45},{id:'flower-box',name:'Flower box',wood:2,stone:0,r:.45},
 {id:'signpost',name:'Signpost',wood:2,stone:0,r:.3},{id:'lantern',name:'Stone lantern',wood:0,stone:3,r:.35},{id:'birdhouse',name:'Birdhouse',wood:3,stone:0,r:.3},
 {id:'bench',name:'Log bench',wood:3,stone:0,r:.6},{id:'beehive',name:'Beehive',wood:4,stone:1,r:.45},{id:'arch',name:'Rose arch',wood:5,stone:0,r:0},
 {id:'swing',name:'Rope swing',wood:6,stone:0,r:.8},{id:'well',name:'Wishing well',wood:4,stone:6,r:.75},{id:'windmill',name:'Little windmill',wood:8,stone:5,r:.8},{id:'star-lamp',name:'Star lamp',wood:2,stone:2,stardust:3,r:.35},
]
export const BUILT_MAX=60
export type Built={id:string;item:BuildId;x:number;z:number;turn:number}

// ── All of it ───────────────────────────────────────────────────────────────────────────────────
export type Caught={n:number;best:number}
/** `basket` is what was picked (crops) and gathered (wood, stone); `gathered` which trees and rocks gave something `day`. */
/** `found` counts what KONO has caught, dug up and cooked, for the journal: 'bug:…', 'relic:…', 'dish:…'. */
export type IslandLife={v:1;plots:(Plot|null)[];basket:Record<string,number>;fish:Record<string,Caught>;found:Record<string,number>;built:Built[];day:string;gathered:string[]}
export const emptyLife=():IslandLife=>({v:1,plots:Array.from({length:PLOTS},()=>null),basket:{wood:3,stone:2},fish:{},found:{},built:[],day:'',gathered:[]})
const crop=(id:string)=>CROPS.find(c=>c.id===id)
export const cropOf=(p:Plot)=>crop(p.crop)!
/** How far along a plot is, and what it could do with. */
export function plotState(p:Plot|null,finished:number,today:string):{grown:number;need:number;ready:boolean;thirsty:boolean}|null{
 if(!p)return null
 const need=cropOf(p).need,grown=Math.min(need,p.watered.length+Math.max(0,finished-p.base))
 return {grown,need,ready:grown>=need,thirsty:grown<need&&!p.watered.includes(today)}
}
const withPlot=(l:IslandLife,i:number,p:Plot|null):IslandLife=>({...l,plots:l.plots.map((q,j)=>j===i?p:q)})
const add=(b:Record<string,number>,k:string,n:number)=>{const next={...b,[k]:(b[k]??0)+n};if(next[k]<=0)delete next[k];return next}
export const plant=(l:IslandLife,i:number,id:CropId,finished:number)=>l.plots[i]!==null||i<0||i>=PLOTS?l:withPlot(l,i,{crop:id,base:finished,watered:[]})
export const water=(l:IslandLife,i:number,finished:number,today:string)=>{const p=l.plots[i],s=plotState(p??null,finished,today);return p&&s?.thirsty?withPlot(l,i,{...p,watered:[...p.watered,today]}):l}
export const pick=(l:IslandLife,i:number,finished:number,today:string)=>{const p=l.plots[i],s=plotState(p??null,finished,today);return p&&s?.ready?{...withPlot(l,i,null),basket:add(l.basket,p.crop,cropOf(p).gives)}:l}
export const take=(l:IslandLife,item:string,n=1):IslandLife=>(l.basket[item]??0)>=n?{...l,basket:add(l.basket,item,-n)}:l
/** Each tree and each rock gives a little once a day. */
export const gatheredFrom=(l:IslandLife,today:string)=>new Set(l.day===today?l.gathered:[])
export function gather(l:IslandLife,source:string,item:'wood'|'stone',n:number,today:string):IslandLife{const done=gatheredFrom(l,today);return done.has(source)?l:{...l,day:today,gathered:[...done,source],basket:add(l.basket,item,n)}}
export const note=(l:IslandLife,id:string):IslandLife=>({...l,found:{...l.found,[id]:(l.found[id]??0)+1}})
/** Marks something as done for today (a dug patch, the letter). */
export const doneToday=(l:IslandLife,source:string,today:string):IslandLife=>{const d=gatheredFrom(l,today);return d.has(source)?l:{...l,day:today,gathered:[...d,source]}}
export const wish=(l:IslandLife):IslandLife=>({...l,basket:add(l.basket,'stardust',1)})
export const meet=(l:IslandLife,id:string,cm:number):IslandLife=>{const was=l.fish[id];return {...l,fish:{...l.fish,[id]:{n:(was?.n??0)+1,best:Math.max(was?.best??0,cm)}}}}
const pay=(k:Record<string,number>,b:Buildable,sign:number)=>add(add(add(k,'wood',sign*b.wood),'stone',sign*b.stone),'stardust',sign*(b.stardust??0))
export const canBuild=(l:IslandLife,b:Buildable)=>(l.basket.wood??0)>=b.wood&&(l.basket.stone??0)>=b.stone&&(l.basket.stardust??0)>=(b.stardust??0)&&l.built.length<BUILT_MAX
export function build(l:IslandLife,id:string,item:BuildId,x:number,z:number):IslandLife{const b=BUILDS.find(q=>q.id===item);return !b||!canBuild(l,b)?l:{...l,basket:pay(l.basket,b,-1),built:[...l.built,{id,item,x,z,turn:0}]}}
/** Taking something down gives back all it was made of. */
export function unbuild(l:IslandLife,id:string):IslandLife{const it=l.built.find(b=>b.id===id),b=it&&BUILDS.find(q=>q.id===it.item);return !b?l:{...l,basket:pay(l.basket,b,1),built:l.built.filter(q=>q.id!==id)}}
export const itemName=(id:string,n=1)=>{const c=crop(id);return c?(n===1?c.name:c.many):id}

const KEY='kono-isle:'
/** Reads what was kept, dropping anything it doesn't know. */
export function readLife(raw:unknown):IslandLife{
 const o=(raw&&typeof raw==='object'?raw:{}) as Partial<IslandLife>,e=emptyLife(),count=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>0?Math.min(9999,Math.floor(n)):0,num=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)
 if(o.v!==1)return e
 const known=new Set<string>(['wood','stone','stardust',...CROPS.map(c=>c.id)])
 return {v:1,
  plots:e.plots.map((_,i)=>{const p=Array.isArray(o.plots)?o.plots[i]:null;return p&&crop(p.crop)&&num(p.base)&&Array.isArray(p.watered)?{crop:p.crop,base:p.base,watered:p.watered.filter(d=>typeof d==='string').slice(-20)}:null}),
  basket:Object.fromEntries(Object.entries(o.basket??{}).filter(([k,n])=>known.has(k)&&count(n)).map(([k,n])=>[k,count(n)])),
  fish:Object.fromEntries(Object.entries(o.fish??{}).filter(([k,c])=>FISH.some(f=>f.id===k)&&count(c?.n)).map(([k,c])=>[k,{n:count(c.n),best:count(c.best)}])),
  found:Object.fromEntries(Object.entries(o.found??{}).filter(([k,n])=>count(n)&&(BUGS.some(b=>'bug:'+b.id===k)||RELICS.some(r=>'relic:'+r.id===k)||DISHES.some(d=>'dish:'+d.id===k))).map(([k,n])=>[k,count(n)])),
  built:(Array.isArray(o.built)?o.built:[]).filter(b=>b&&typeof b.id==='string'&&BUILDS.some(q=>q.id===b.item)&&num(b.x)&&num(b.z)).slice(0,BUILT_MAX).map(b=>({id:b.id,item:b.item,x:b.x,z:b.z,turn:num(b.turn)?b.turn:0})),
  day:typeof o.day==='string'?o.day:'',gathered:Array.isArray(o.gathered)?o.gathered.filter(g=>typeof g==='string').slice(0,60):[]}
}
export function loadLife(plan:string):IslandLife{try{return readLife(JSON.parse(localStorage.getItem(KEY+plan)??'null'))}catch{return emptyLife()}}
export function saveLife(plan:string,l:IslandLife){try{localStorage.setItem(KEY+plan,JSON.stringify(l))}catch{/* a full or closed store: this visit still works */}}
