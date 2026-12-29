/** Life on KONO's 3D island (components/world3d): the vegetable garden, fish and bugs KONO has met,
 * things it has dug up and cooked, and what has been built out of doors.
 *
 * Kept with the account (store/isle), and on this device for each plan ('kono-isle:<plan>') so it opens at once and
 * works offline; components/world3d/useIsle keeps the two together. In keeping with KONO's promises, nothing wilts,
 * breaks or runs out for being away, and none of it costs or earns coins. */
import {BESTS,readIsle,type Isle,type IslePost} from './isle'
export {leavePresent as leave} from './isle'


// ── The garden ──────────────────────────────────────────────────────────────────────────────────
/** A crop is ready after `need` growths. A growth is a watering (once a day) or a thing finished in the planner. */
export type FlowerId='bell-red'|'bell-yellow'|'bell-blue'|'bell-white'|'bell-orange'|'bell-green'|'bell-purple'|'bell-pink'|'bell-sky'|'bell-starlit'
export type CropId='radish'|'carrot'|'strawberry'|'tomato'|'blueberry'|'corn'|'sunflower'|'pumpkin'|'moonmelon'|FlowerId
export type Crop={id:CropId;name:string;many:string;need:number;gives:number;note:string;/** Puffbells: they grow in the flower bed */color?:number;/** The two colours that make it */from?:[FlowerId,FlowerId]}
export const CROPS:Crop[]=[
 {id:'radish',name:'radish',many:'radishes',need:2,gives:3,note:'Quick and crunchy'},
 {id:'carrot',name:'carrot',many:'carrots',need:2,gives:3,note:'Waves before you pull'},
 {id:'strawberry',name:'strawberry',many:'strawberries',need:3,gives:4,note:'A friend’s favorite'},
 {id:'tomato',name:'tomato',many:'tomatoes',need:3,gives:3,note:'Climbs its little stake'},
 {id:'blueberry',name:'blueberry',many:'blueberries',need:3,gives:5,note:'One for KONO, one for you'},
 {id:'corn',name:'corn cob',many:'corn',need:4,gives:3,note:'Rustles when it’s happy'},
 {id:'sunflower',name:'sunflower',many:'sunflowers',need:4,gives:2,note:'Turns to look at you'},
 {id:'pumpkin',name:'pumpkin',many:'pumpkins',need:5,gives:1,note:'Slow, round and proud'},
 {id:'moonmelon',name:'moonmelon',many:'moonmelons',need:7,gives:1,note:'Glows after dark'},
 {id:'bell-red',name:'red puffbell',many:'red puffbells',need:2,gives:2,note:'Rings when nobody is looking',color:0xf0605a},
 {id:'bell-yellow',name:'yellow puffbell',many:'yellow puffbells',need:2,gives:2,note:'Always faces breakfast',color:0xffd152},
 {id:'bell-blue',name:'blue puffbell',many:'blue puffbells',need:2,gives:2,note:'Smells like after the rain',color:0x5b8fe0},
 {id:'bell-white',name:'white puffbell',many:'white puffbells',need:2,gives:2,note:'Soft as a yawn',color:0xfffaf0},
 {id:'bell-orange',name:'orange puffbell',many:'orange puffbells',need:3,gives:2,note:'Red and yellow got talking',color:0xf7944a,from:['bell-red','bell-yellow']},
 {id:'bell-green',name:'green puffbell',many:'green puffbells',need:3,gives:2,note:'Hides in plain sight',color:0x8ccf6a,from:['bell-yellow','bell-blue']},
 {id:'bell-purple',name:'purple puffbell',many:'purple puffbells',need:3,gives:2,note:'Thinks it is royalty',color:0xa57be0,from:['bell-red','bell-blue']},
 {id:'bell-pink',name:'pink puffbell',many:'pink puffbells',need:3,gives:2,note:'Red, but shy',color:0xf9a3bd,from:['bell-red','bell-white']},
 {id:'bell-sky',name:'sky-blue puffbell',many:'sky-blue puffbells',need:3,gives:2,note:'A little bit of up there',color:0xa9d8f5,from:['bell-blue','bell-white']},
 {id:'bell-starlit',name:'starlit puffbell',many:'starlit puffbells',need:3,gives:2,note:'Twinkles after dark',color:0x6a5bc9,from:['bell-purple','bell-sky']},
]
/** Six beds for vegetables, then six for flowers. */
export const VEG=6,PLOTS=12
export const isFlower=(c:Crop)=>c.color!==undefined
export const GARDEN={x:-4.7,z:6.85},FLOWERBED={x:-3.1,z:-.5}
/** Where each bed is on the island: three across, two deep. */
export const plotAt=(i:number)=>{const g=i<VEG?GARDEN:FLOWERBED,k=i%VEG;return {x:g.x+(k%3-1)*1.08,z:g.z+(k<3?-.52:.52)}}
/** The beds right beside this one, in the same garden. */
export const besides=(i:number)=>{const a=plotAt(i);return Array.from({length:PLOTS},(_,j)=>j).filter(j=>{const b=plotAt(j);return j!==i&&(j<VEG)===(i<VEG)&&Math.hypot(a.x-b.x,a.z-b.z)<1.1})}
/** The colour two different flowers make between them, if they do. */
export const blend=(a:string,b:string)=>CROPS.find(c=>c.from&&(c.from[0]===a&&c.from[1]===b||c.from[0]===b&&c.from[1]===a))
/** `base` is how many things had been finished in the planner when it was planted; `watered` the days it was watered. */
export type Plot={crop:CropId;base:number;watered:string[]}

// ── Fish ────────────────────────────────────────────────────────────────────────────────────────
export type FishShape='slim'|'round'|'flat'|'long'|'jelly'|'crab'|'horse'
export type Fish={id:string;name:string;where:'sea'|'pond'|/** Met by diving for it */'deep';when?:'day'|'night';season?:'warm'|'cold';rare?:boolean;cm:[number,number];shape:FishShape;colors:[number,number,number];says:string}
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
 {id:'cushion-ray',name:'Cushion ray',where:'deep',cm:[40,95],shape:'flat',colors:[0xc79be0,0xf6ebff,0x8f63b5],says:'Extremely comfortable. Would rather you didn’t check.'},
 {id:'brass-crab',name:'Brass crab',where:'deep',cm:[9,20],shape:'crab',colors:[0xe0a63c,0xfff0c4,0xa9701f],says:'Polishes itself every other tide.'},
 {id:'hiccup-puff',name:'Hiccup puff',where:'deep',cm:[12,26],shape:'round',colors:[0x7fd0c0,0xf3fff9,0x3f9a8c],says:'Every bubble you see is one of its.'},
 {id:'bookmark-eel',name:'Bookmark eel',where:'deep',cm:[70,140],shape:'long',colors:[0x5f86d8,0xe6eeff,0xf2c14e],says:'Knows exactly where it left off.'},
 {id:'doily-jelly',name:'Doily jelly',where:'deep',when:'day',cm:[15,34],shape:'jelly',colors:[0xffc3d4,0xffffff,0xf08aa4],says:'Best seen under a teacup.'},
 {id:'star-horse',name:'Starlit seahorse',where:'deep',when:'night',cm:[6,13],shape:'horse',colors:[0x5a5fc0,0xfff0a8,0xffd152],says:'Steers by its own light.'},
 {id:'icicle-jelly',name:'Icicle jelly',where:'deep',season:'cold',cm:[14,30],shape:'jelly',colors:[0xcfeaff,0xffffff,0x8fbfe8],says:'Tinkles, if you hold your breath and listen.'},
 {id:'old-anchor',name:'Old Anchor',where:'deep',rare:true,cm:[120,190],shape:'flat',colors:[0x4d6f86,0xc9d8df,0x2f4a5c],says:'A passing ship once tied up to it by mistake.'},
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
 {id:'carrot-cake',name:'Carrot cake',uses:{carrot:3},says:'Technically a vegetable. KONO checked.'},{id:'blueberry-muffins',name:'Blueberry muffins',uses:{blueberry:4},says:'Best while they’re still too hot.'},{id:'corn-chowder',name:'Corn chowder',uses:{corn:2,carrot:1},says:'A blanket you can eat.'},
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
 |'sprinkler'|'toadstool'|'chimes'|'bird-bath'|'telescope'|'hammock'|'flower-cart'|'tent'|'lighthouse'|'gazebo'|'fairy-lights'|'fountain'|'carousel'
export type Buildable={id:BuildId;name:string;wood:number;stone:number;stardust?:number;/** The island level it wants first */level?:number;/** How much room it needs (0: walk over it) */r:number}
export const BUILDS:Buildable[]=[
 {id:'stepping-stone',name:'Stepping stones',wood:0,stone:1,r:0},{id:'fence',name:'Picket fence',wood:1,stone:0,r:.45},{id:'flower-box',name:'Flower box',wood:2,stone:0,r:.45},
 {id:'signpost',name:'Signpost',wood:2,stone:0,r:.3},{id:'lantern',name:'Stone lantern',wood:0,stone:3,r:.35},{id:'birdhouse',name:'Birdhouse',wood:3,stone:0,r:.3},
 {id:'bench',name:'Log bench',wood:3,stone:0,r:.6},{id:'beehive',name:'Beehive',wood:4,stone:1,r:.45},{id:'arch',name:'Rose arch',wood:5,stone:0,r:0},
 {id:'swing',name:'Rope swing',wood:6,stone:0,r:.8},{id:'well',name:'Wishing well',wood:4,stone:6,r:.75},{id:'windmill',name:'Little windmill',wood:8,stone:5,r:.8},{id:'star-lamp',name:'Star lamp',wood:2,stone:2,stardust:3,r:.35},
 {id:'sprinkler',name:'Sprinkler',wood:1,stone:2,r:.25},{id:'toadstool',name:'Toadstool seat',wood:1,stone:1,r:.35},{id:'chimes',name:'Chime stones',wood:3,stone:1,r:.5},
 {id:'bird-bath',name:'Bird bath',wood:0,stone:4,r:.4},{id:'telescope',name:'Telescope',wood:3,stone:2,r:.4},{id:'hammock',name:'Hammock',wood:5,stone:0,r:.75},
 {id:'flower-cart',name:'Flower cart',wood:6,stone:0,r:.65},{id:'tent',name:'Little tent',wood:6,stone:1,r:.85},{id:'lighthouse',name:'Little lighthouse',wood:3,stone:9,r:.65},{id:'gazebo',name:'Garden gazebo',wood:10,stone:4,r:0},
 {id:'fairy-lights',name:'Fairy lights',wood:4,stone:0,stardust:1,level:2,r:0},{id:'fountain',name:'Fountain',wood:0,stone:8,stardust:2,level:3,r:.85},{id:'carousel',name:'Carousel',wood:12,stone:4,stardust:5,level:5,r:1.15},
]
export const BUILT_MAX=60
export type Built={id:string;item:BuildId;x:number;z:number;turn:number}

// ── Presents between family ─────────────────────────────────────────────────────────
export const openPost=(l:IslandLife):IslandLife=>!l.post?.length?l:{...l,post:undefined,basket:l.post.reduce((k,p)=>add(k,p.item,p.n),l.basket)}

// ── Special days ───────────────────────────────────────────────────────────────────────
export type DayId='derby'|'bugs'|'lanterns'|'harvest'|'fireworks'
export type IslandDay={id:DayId;name:string;says:string;/** Only once it's dark */dark?:boolean}
const DAYS:Record<DayId,IslandDay>={
 derby:{id:'derby',name:'Fishing afternoon',says:'Everyone’s fishing today! See how long a line of fish KONO can meet before the sand runs out.'},
 bugs:{id:'bugs',name:'Flutter day',says:'The air is full of wings today. There are far more bugs about than usual.'},
 lanterns:{id:'lanterns',name:'Lantern night',says:'Tonight everyone lets a paper lantern go over the sea. Go down to the jetty when it’s dark.',dark:true},
 harvest:{id:'harvest',name:'Harvest picnic',says:'A big shared picnic! The first thing KONO cooks today leaves some stardust on the plates.'},
 fireworks:{id:'fireworks',name:'New Year’s fireworks',says:'Out with the old, in with the sparkly. Look up when it’s dark!',dark:true},
}
/** What's on, if anything. They come round every month (New Year aside), so one missed is never one lost. */
export function dayOn(d:Date):IslandDay|null{
 const m=d.getMonth(),n=d.getDate(),w=d.getDay(),nth=Math.ceil(n/7)
 if(m===11&&n===31||m===0&&n===1)return DAYS.fireworks
 if(w===6)return nth===1?DAYS.derby:nth===2&&m>=3&&m<=8?DAYS.bugs:nth===2?DAYS.derby:nth===3?DAYS.lanterns:nth===4?DAYS.harvest:null
 return m===10&&w===4&&nth===4?DAYS.harvest:null
}
/** The next one after today, and how many days away. */
export function nextDay(d:Date):{day:IslandDay;inDays:number}{for(let i=1;;i++){const day=dayOn(new Date(d.getFullYear(),d.getMonth(),d.getDate()+i));if(day)return {day,inDays:i}}}
export const DERBY_SECONDS=120,DERBY_PRIZE=60,ROPE_PRIZE=10,RUN_PRIZE=15,GLIMMERS=15,SNEAK_PRIZE=6

// ── The beach and the sky ──────────────────────────────────────────────────────────────
/** A bottle washes up every day, and a present drifts over on a balloon. */
const BOTTLES=['Dear whoever finds this: the sea is very big, isn’t it? That’s all. Bye!','If you’re reading this, it worked! We threw it off a boat called Pudding.','Today I was brave. I’m telling you because the sea is good at secrets.','Is it raining where you are? Here it rained upwards. Twice.','This bottle was full of soup. You’re welcome.','A map used to be in here. The treasure is having a nice day.','To my friend on the other side: I waved. Did you see?','P.S. I forgot the letter. This is just the P.S.']
export const bottleFor=(today:string)=>{let h=7;for(const c of today)h=(h*31+c.charCodeAt(0))>>>0;return {text:BOTTLES[h%BOTTLES.length],item:(['stardust','wood','stone','bell-white','stardust'] as const)[(h>>>5)%5],n:1}}
export const balloonFor=(today:string)=>{let h=11;for(const c of today)h=(h*33+c.charCodeAt(0))>>>0;return ([{item:'wood',n:4},{item:'stone',n:3},{item:'blueberry',n:3},{item:'strawberry',n:3},{item:'stardust',n:1}] as const)[(h>>>4)%5]}
export const receive=(l:IslandLife,source:string,item:string,n:number,today:string):IslandLife=>gatheredFrom(l,today).has(source)?l:(q=>({...q,basket:add(q.basket,item,n)}))(doneToday(l,source,today))

// ── The museum ─────────────────────────────────────────────────────────────────────────
/** Something nobody has met yet and where to look, for the curator to mention. */
export function hintFor(l:IslandLife,roll:number):string{
 const fish=FISH.filter(f=>!l.fish[f.id]).map(f=>'There’s an empty place in the '+(f.where==='pond'?'pond tank':'sea tank')+'. I’d try '+(f.where==='sea'?'the jetty':f.where==='deep'?'a dive, out where the bubbles come up':'the pond')+(f.when==='night'?' after dark':'')+(f.season==='cold'?' in winter':f.season==='warm'?' when it’s warm':'')+(f.rare?', and be very patient':'')+'.')
 const bugs=BUGS.filter(b=>!l.found['bug:'+b.id]).map(b=>'I’ve kept a leaf warm for somebody small who’s about '+(b.when==='night'?'at night':'in the daytime')+(b.season==='cold'?', in winter':b.season==='warm'?', when it’s warm':'')+'.')
 const finds=RELICS.some(r=>!l.found['relic:'+r.id])?['Some of my shelves are bare. Dig where the ground sparkles, would you?']:[]
 const all=[...fish,...bugs,...finds];return all.length?all[Math.min(all.length-1,Math.floor(roll*all.length))]:'Every place is full. I come in early, just to look at it. Thank you.'
}

// ── Travellers ─────────────────────────────────────────────────────────────────────────
/** Somebody passing through, most days: a different one each time, with a small thing they'd be glad of. `fetch`: five
 * of something have blown about the island; `trade`: two of a crop for something of theirs; `dance`: just that. */
export type TravellerId='fluffle'|'pinch'|'dawdle'|'pip'
export type Traveller={id:TravellerId;name:string;does:'fetch'|'trade'|'dance';thing?:string;ask:string;thanks:string;bye:string;gives:{item:string;n:number};about:string}
export const FETCH=5
export const TRAVELLERS:readonly Traveller[]=[
 {id:'fluffle',name:'Fluffle',does:'fetch',thing:'puffs of wool',ask:'Oh, bother. I sneezed, and five bits of me blew away. Would you catch them? They’re very light.',thanks:'All here! I feel much warmer. And rounder. Thank you.',bye:'I’m drying out before I float on. Lovely spot.',gives:{item:'stardust',n:2},about:'Half sheep, half cloud. Rains when it’s ticklish.'},
 {id:'pinch',name:'Pinch',does:'fetch',thing:'letters',ask:'Special delivery! Well, it was. The wind took five letters straight out of my teapot. Could you help me find them?',thanks:'Five! Not one wet corner. You’d make a fine post crab.',bye:'Next stop, the Lantern Isles. After this cup of tea.',gives:{item:'stardust',n:2},about:'Carries the sea post, and lives in the teapot it goes in.'},
 {id:'dawdle',name:'Dawdle',does:'trade',ask:'Welcome to my shop! It’s on my back. I’m after two $, and I’d swap you some stardust for them.',thanks:'Oh, those are beauties. Here’s your stardust. Mind, it tickles.',bye:'Closed for lunch. It’s a long lunch. I’m a snail.',gives:{item:'stardust',n:2},about:'Has been on the way to market since spring.'},
 {id:'pip',name:'Pip',does:'dance',ask:'I’ve one tune and nobody to play it to! Will you dance? It’s only a short one.',thanks:'Bravo! That’s the best anyone has ever danced to it. You’re also the first.',bye:'Resting my bow. I’ll hum it to you as you go.',gives:{item:'stardust',n:1},about:'A cricket with a fiddle and one very good tune.'},
]
const dayNumber=(today:string)=>{let h=11;for(const c of today)h=(h*33+c.charCodeAt(0))>>>0;return h}
/** Who's here today, where they've set down (0 to 2), and what Dawdle is after. One day in five, nobody. */
export function travellerFor(today:string):{who:Traveller;camp:number;want:Crop}|null{
 const h=dayNumber(today),veg=CROPS.filter(c=>!isFlower(c)).slice(0,5);if(h%5===4)return null
 return {who:TRAVELLERS[h%5],camp:h%3,want:veg[Math.floor(h/5)%veg.length]}
}
/** Helped: the thank-you, once that day, and the traveller remembered. A swap needs the two things asked for. */
export function helpTraveller(l:IslandLife,today:string):IslandLife{
 const t=travellerFor(today);if(!t||gatheredFrom(l,today).has('guest'))return l
 let next=l;if(t.who.does==='trade'){if((l.basket[t.want.id]??0)<2)return l;next={...l,basket:add(l.basket,t.want.id,-2)}}
 next=receive(next,'guest',t.who.gives.item,t.who.gives.n,today);return {...next,found:{...next.found,['guest:'+t.who.id]:(next.found['guest:'+t.who.id]??0)+1}}
}

// ── The study tree ─────────────────────────────────────────────────────────────────────
/** Each thing finished in the planner today grows a star on the study tree, up to this many a day. */
export const STUDY_STARS=5
export const starsPicked=(l:IslandLife,today:string)=>[...gatheredFrom(l,today)].filter(k=>/^study-\d$/.test(k)).length
/** Picks the next one, if there is one: a bit of stardust each. */
export function pickStar(l:IslandLife,finishedToday:number,today:string):IslandLife{const n=starsPicked(l,today);return n<Math.min(STUDY_STARS,finishedToday)?receive(l,'study-'+n,'stardust',1,today):l}

// ── Friendship ─────────────────────────────────────────────────────────────────────────
/** What brings friends closer, a little every day: a chat, a present, a game, a favor. */
const CLOSER={hi:1,gift:2,play:2,favor:3}
/** Points for each heart, one to five */
export const HEARTS=[0,4,10,20,35]
export const heartsOf=(l:IslandLife,friend:string)=>HEARTS.filter(n=>(l.found['pal:'+friend]??0)>=n).length
/** Closer to a friend, each way once a day; a new heart comes with a present of stardust. */
export function befriend(l:IslandLife,friend:string,how:keyof typeof CLOSER,today:string):IslandLife{
 const key=how==='favor'?'':how+'-'+friend+'-pal';if(key&&gatheredFrom(l,today).has(key))return l
 const at=key?doneToday(l,key,today):l,next={...at,found:{...at.found,['pal:'+friend]:(at.found['pal:'+friend]??0)+CLOSER[how]}};return heartsOf(next,friend)>heartsOf(l,friend)?wish(next):next
}

// ── The stamp book ─────────────────────────────────────────────────────────────────────
/** Something to be working towards, always: everything there is to do here counts for a stamp, three times over. */
export const TIERS=[1,2,3] as const
export type Stamp={id:string;name:string;pic:string;/** 'fish met': what's being counted */of:string;at:[number,number,number];have:(l:IslandLife)=>number}
const met=(p:string)=>(l:IslandLife)=>Object.keys(l.found).filter(k=>k.startsWith(p)&&l.found[k]>0).length,top=(k:string)=>(l:IslandLife)=>l.found[k]??0,total=(p:string)=>(l:IslandLife)=>Object.entries(l.found).reduce((a,[k,n])=>a+(k.startsWith(p)?n:0),0)
export const STAMPS:readonly Stamp[]=[
 {id:'fish',name:'Something fishy',pic:'fish',of:'kinds of fish met',at:[3,8,14],have:l=>FISH.filter(f=>f.where!=='deep'&&l.fish[f.id]).length},
 {id:'deep',name:'Deep breath',pic:'bubbles',of:'creatures met diving',at:[1,4,7],have:l=>FISH.filter(f=>f.where==='deep'&&l.fish[f.id]).length},
 {id:'bugs',name:'Small company',pic:'bug',of:'kinds of bugs met',at:[2,5,10],have:met('bug:')},
 {id:'finds',name:'Finders keepers',pic:'dig',of:'things dug up',at:[2,6,12],have:met('relic:')},
 {id:'cook',name:'Bon appétit',pic:'pot',of:'dishes cooked',at:[1,4,8],have:met('dish:')},
 {id:'wild',name:'Shy neighbors',pic:'heart',of:'wild friends met',at:[1,4,10],have:met('wild:')},
 {id:'glims',name:'Little lights',pic:'glim',of:'glimmers found',at:[3,8,15],have:l=>glimmers(l).length},
 {id:'guests',name:'Kind host',pic:'friend',of:'travellers helped',at:[1,5,15],have:total('guest:')},
 {id:'builds',name:'Home maker',pic:'wood',of:'things standing on the island',at:[3,10,25],have:l=>l.built.length},
 {id:'blooms',name:'Color theory',pic:'sunflower',of:'puffbell colors grown',at:[1,2,4],have:met('bloom:')},
 {id:'pals',name:'Good company',pic:'heart',of:'hearts with friends',at:[2,8,18],have:l=>Object.keys(l.found).filter(k=>k.startsWith('pal:')).reduce((a,k)=>a+heartsOf(l,k.slice(4)),0)},
 {id:'run',name:'Quick feet',pic:'star',of:'sparkles in one run',at:[8,15,25],have:top('run')},
 {id:'sneak',name:'What bun?',pic:'bun',of:'buns in one sneak',at:[2,6,10],have:top('sneak')},
 {id:'rope',name:'Skip to it',pic:'rope',of:'jumps in a row',at:[5,15,40],have:top('rope')},
]
export type StampState={stamp:Stamp;/** How many have been collected; whether the next one is waiting to be */got:number;ready:boolean;have:number;next:number|null}
export const stampStates=(l:IslandLife):StampState[]=>STAMPS.map(stamp=>{const got=TIERS.filter(t=>l.found['stamp:'+stamp.id+':'+t]).length,have=stamp.have(l),next=got<3?stamp.at[got]:null;return {stamp,got,have,next,ready:next!==null&&have>=next}})
export const stampsReady=(l:IslandLife)=>stampStates(l).filter(s=>s.ready).length
/** Into the book it goes, with a little stardust. */
export function collect(l:IslandLife,id:string):IslandLife{const s=stampStates(l).find(q=>q.stamp.id===id);return s?.ready?wish({...l,found:{...l.found,['stamp:'+id+':'+(s.got+1)]:1}}):l}
export const stampCount=(l:IslandLife)=>stampStates(l).reduce((a,s)=>a+s.got,0)
export const PER_LEVEL=4,LEVELS=['Quiet cove','Friendly shore','Cozy hamlet','Merry garden','Charming village','Lively harbor','Storybook isle','Festival island','Starlit haven','Dream of an island']
export const islandLevel=(l:IslandLife)=>Math.min(LEVELS.length,1+Math.floor(stampCount(l)/PER_LEVEL))

// ── Wild friends ───────────────────────────────────────────────────────────────────────
/** Shy creatures that move in when they like what's been built: every piece they want, close together. Each has a
 * small thing for KONO once a day; `water` is beds watered. */
export type WildId='mossbun'|'twiglet'|'pebblo'|'dripple'|'honeypuff'|'gustling'|'blushwing'|'sporeling'|'dozebat'|'twinklemouse'
export type Wild={id:WildId;name:string;wants:Partial<Record<BuildId,number>>;when?:'night';gives:{item:string;n:number}|{water:number};says:string}
export const WILD:Wild[]=[
 {id:'mossbun',name:'Mossbun',wants:{'flower-box':1,fence:2},gives:{water:2},says:'A bit of lawn that hopped off to see the world.'},
 {id:'twiglet',name:'Twiglet',wants:{birdhouse:1,signpost:1},gives:{item:'wood',n:3},says:'Collects sticks. Is mostly sticks.'},
 {id:'pebblo',name:'Pebblo',wants:{lantern:1,'stepping-stone':2},gives:{item:'stone',n:2},says:'Been here since Tuesday. Or since the ice age.'},
 {id:'dripple',name:'Dripple',wants:{well:1,'bird-bath':1},gives:{water:3},says:'Half puddle, half good intentions.'},
 {id:'honeypuff',name:'Honeypuff',wants:{beehive:1,'flower-box':2},gives:{item:'blueberry',n:2},says:'Always a little bit sticky.'},
 {id:'gustling',name:'Gustling',wants:{windmill:1,signpost:1},gives:{item:'wood',n:4},says:'The breeze, on its day off.'},
 {id:'blushwing',name:'Blushwing',wants:{arch:1,bench:1},gives:{item:'bell-white',n:1},says:'Sings very quietly, then hides.'},
 {id:'sporeling',name:'Sporeling',wants:{toadstool:3},gives:{item:'carrot',n:2},says:'Was a hat once. Prefers this.'},
 {id:'dozebat',name:'Dozebat',wants:{hammock:1,tent:1},when:'night',gives:{item:'stone',n:3},says:'Hangs the right way up. It’s comfier.'},
 {id:'twinklemouse',name:'Twinklemouse',wants:{'star-lamp':1,telescope:1},when:'night',gives:{item:'stardust',n:1},says:'Keeps a star behind each ear.'},
]
/** How close together counts as together. */
export const NOOK=3
/** Who has moved in, and where: beside the middle of what drew them. */
export function wildHere(built:Built[],night:boolean):{wild:Wild;x:number;z:number}[]{
 return WILD.flatMap(w=>{
  if(w.when==='night'&&!night)return []
  const [lead]=Object.keys(w.wants)
  for(const a of built){
   if(a.item!==lead)continue
   const got=Object.entries(w.wants).map(([k,n])=>built.filter(b=>b.item===k&&Math.hypot(b.x-a.x,b.z-a.z)<=NOOK).sort((p,q)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(q.x-a.x,q.z-a.z)).slice(0,n))
   if(got.every((g,i)=>g.length===Object.values(w.wants)[i])){const all=got.flat();return [{wild:w,x:all.reduce((t,b)=>t+b.x,0)/all.length,z:all.reduce((t,b)=>t+b.z,0)/all.length}]}
  }
  return []
 })
}
/** Saying hello: the first time each day it has something for KONO. */
export function hello(l:IslandLife,w:Wild,finished:number,today:string):IslandLife{
 if(gatheredFrom(l,today).has('wild-'+w.id))return l
 let n=note(doneToday(l,'wild-'+w.id,today),'wild:'+w.id)
 if('item' in w.gives)return {...n,basket:add(n.basket,w.gives.item,w.gives.n)}
 let left=w.gives.water;for(let i=0;i<PLOTS&&left;i++){const q=water(n,i,finished,today);if(q!==n){n=q;left--}}
 return n
}
/** Sprinklers water the beds around them, once a day like anyone. */
export const SPRAY=2.4
export const sprinkle=(l:IslandLife,finished:number,today:string):IslandLife=>l.plots.reduce((a,_,i)=>{const p=plotAt(i);return l.built.some(b=>b.item==='sprinkler'&&Math.hypot(b.x-p.x,b.z-p.z)<=SPRAY)?water(a,i,finished,today):a},l)

// ── All of it ───────────────────────────────────────────────────────────────────────────────────
export type Caught={n:number;best:number}
/** `basket` is what was picked (crops) and gathered (wood, stone); `gathered` which trees and rocks gave something `day`. */
/** `found` counts what KONO has caught, dug up and cooked, grown and befriended, for the journal: 'bug:…', 'relic:…', 'dish:…', 'bloom:…', 'wild:…'. */
export type IslandLife={v:1;plots:(Plot|null)[];basket:Record<string,number>;fish:Record<string,Caught>;found:Record<string,number>;built:Built[];day:string;gathered:string[];post?:IslePost[]}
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
/** Flowers go in the flower bed, everything else in the vegetable garden; a mixed colour has to be found first. */
export const canPlant=(l:IslandLife,i:number,c:Crop)=>isFlower(c)===i>=VEG&&(!c.from||!!l.found['bloom:'+c.id])
export const plant=(l:IslandLife,i:number,id:CropId,finished:number)=>l.plots[i]!==null||i<0||i>=PLOTS||!canPlant(l,i,crop(id)!)?l:withPlot(l,i,{crop:id,base:finished,watered:[]})
export const water=(l:IslandLife,i:number,finished:number,today:string)=>{const p=l.plots[i],s=plotState(p??null,finished,today);return p&&s?.thirsty?withPlot(l,i,{...p,watered:[...p.watered,today]}):l}
/** The new colour picking this flower would turn up, from one growing right beside it. */
export const mixAt=(l:IslandLife,i:number)=>{const p=l.plots[i];return p?besides(i).map(j=>l.plots[j]&&blend(p.crop,l.plots[j].crop)).find(c=>!!c)||null:null}
export const pick=(l:IslandLife,i:number,finished:number,today:string):IslandLife=>{
 const p=l.plots[i],s=plotState(p??null,finished,today);if(!p||!s?.ready)return l
 const c=cropOf(p),mix=isFlower(c)?mixAt(l,i):null,out={...withPlot(l,i,null),basket:add(l.basket,p.crop,c.gives)}
 if(!isFlower(c))return out
 const seen=note(out,'bloom:'+c.id);return mix?note({...seen,basket:add(seen.basket,mix.id,1)},'bloom:'+mix.id):seen
}
export const take=(l:IslandLife,item:string,n=1):IslandLife=>(l.basket[item]??0)>=n?{...l,basket:add(l.basket,item,-n)}:l
/** Each tree and each rock gives a little once a day. */
export const gatheredFrom=(l:IslandLife,today:string)=>new Set(l.day===today?l.gathered:[])
export function gather(l:IslandLife,source:string,item:'wood'|'stone',n:number,today:string):IslandLife{const done=gatheredFrom(l,today);return done.has(source)?l:{...l,day:today,gathered:[...done,source],basket:add(l.basket,item,n)}}
export const note=(l:IslandLife,id:string):IslandLife=>({...l,found:{...l.found,[id]:(l.found[id]??0)+1}})
/** Marks something as done for today (a dug patch, the letter). */
export const doneToday=(l:IslandLife,source:string,today:string):IslandLife=>{const d=gatheredFrom(l,today);return d.has(source)?l:{...l,day:today,gathered:[...d,source]}}
/** A tune played back on the chime stones: the longest is kept, and five notes earns some stardust once a day. */
export const TUNE_PRIZE=5
export const playTune=(l:IslandLife,n:number,today:string):IslandLife=>{const kept=n>(l.found.tune??0)?{...l,found:{...l.found,tune:n}}:l;return n>=TUNE_PRIZE&&!gatheredFrom(l,today).has('tune')?wish(doneToday(kept,'tune',today)):kept}
/** A best kept, and a little stardust the first time each day it's at least `prize`. */
export const score=(l:IslandLife,k:'rope'|'derby'|'run'|'sneak',n:number,prize:number,today:string):IslandLife=>{const kept=n>(l.found[k]??0)?{...l,found:{...l.found,[k]:n}}:l;return n>=prize&&!gatheredFrom(l,today).has(k)?wish(doneToday(kept,k,today)):kept}
/** Which glimmers have been found (by their place in line), and finding one: every fifth brings stardust. */
export const glimmers=(l:IslandLife)=>Array.from({length:GLIMMERS},(_,i)=>i).filter(i=>l.found['glim:'+i])
export const glimpse=(l:IslandLife,i:number):IslandLife=>{if(l.found['glim:'+i]||i<0||i>=GLIMMERS)return l;const next={...l,found:{...l.found,['glim:'+i]:1}};return glimmers(next).length%5?next:wish(next)}
export const wish=(l:IslandLife):IslandLife=>({...l,basket:add(l.basket,'stardust',1)})
export const meet=(l:IslandLife,id:string,cm:number):IslandLife=>{const was=l.fish[id];return {...l,fish:{...l.fish,[id]:{n:(was?.n??0)+1,best:Math.max(was?.best??0,cm)}}}}
const pay=(k:Record<string,number>,b:Buildable,sign:number)=>add(add(add(k,'wood',sign*b.wood),'stone',sign*b.stone),'stardust',sign*(b.stardust??0))
export const canBuild=(l:IslandLife,b:Buildable)=>(b.level??1)<=islandLevel(l)&&(l.basket.wood??0)>=b.wood&&(l.basket.stone??0)>=b.stone&&(l.basket.stardust??0)>=(b.stardust??0)&&l.built.length<BUILT_MAX
export function build(l:IslandLife,id:string,item:BuildId,x:number,z:number):IslandLife{const b=BUILDS.find(q=>q.id===item);return !b||!canBuild(l,b)?l:{...l,basket:pay(l.basket,b,-1),built:[...l.built,{id,item,x,z,turn:0}]}}
/** Taking something down gives back all it was made of. */
export function unbuild(l:IslandLife,id:string):IslandLife{const it=l.built.find(b=>b.id===id),b=it&&BUILDS.find(q=>q.id===it.item);return !b?l:{...l,basket:pay(l.basket,b,1),built:l.built.filter(q=>q.id!==id)}}
/** 'an orange puffbell', 'a radish' */
export const aItem=(id:string)=>{const n=itemName(id);return (/^[aeiou]/.test(n)?'an ':'a ')+n}
export const itemName=(id:string,n=1)=>{const c=crop(id);return c?(n===1?c.name:c.many):id}

const KEY='kono-isle:',AGREED='kono-isle-agreed:'
/** Reads what was kept, dropping anything it doesn't know. */
export function readLife(raw:unknown):IslandLife{
 const o=(raw&&typeof raw==='object'?raw:{}) as Partial<IslandLife>,e=emptyLife(),count=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>0?Math.min(9999,Math.floor(n)):0,num=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)
 if(o.v!==1)return e
 const known=new Set<string>(['wood','stone','stardust',...CROPS.map(c=>c.id)])
 return {v:1,
  plots:e.plots.map((_,i)=>{const p=Array.isArray(o.plots)?o.plots[i]:null;return p&&crop(p.crop)&&num(p.base)&&Array.isArray(p.watered)?{crop:p.crop,base:p.base,watered:p.watered.filter(d=>typeof d==='string').slice(-20)}:null}),
  basket:Object.fromEntries(Object.entries(o.basket??{}).filter(([k,n])=>known.has(k)&&count(n)).map(([k,n])=>[k,count(n)])),
  fish:Object.fromEntries(Object.entries(o.fish??{}).filter(([k,c])=>FISH.some(f=>f.id===k)&&count(c?.n)).map(([k,c])=>[k,{n:count(c.n),best:count(c.best)}])),
  found:Object.fromEntries(Object.entries(o.found??{}).filter(([k,n])=>count(n)&&(BUGS.some(b=>'bug:'+b.id===k)||RELICS.some(r=>'relic:'+r.id===k)||DISHES.some(d=>'dish:'+d.id===k)||BESTS.includes(k)||TRAVELLERS.some(t=>'guest:'+t.id===k)||/^pal:[a-z-]+$/.test(k)||STAMPS.some(s=>TIERS.some(t=>k==='stamp:'+s.id+':'+t))||/^glim:\d+$/.test(k)||WILD.some(w=>'wild:'+w.id===k)||CROPS.some(c=>'bloom:'+c.id===k))).map(([k,n])=>[k,count(n)])),
  built:(Array.isArray(o.built)?o.built:[]).filter(b=>b&&typeof b.id==='string'&&BUILDS.some(q=>q.id===b.item)&&num(b.x)&&num(b.z)).slice(0,BUILT_MAX*2).map(b=>({id:b.id,item:b.item,x:b.x,z:b.z,turn:num(b.turn)?b.turn:0})),
  day:typeof o.day==='string'?o.day:'',gathered:Array.isArray(o.gathered)?o.gathered.filter(g=>typeof g==='string').slice(0,100):[],
  ...(o.post?.length?{post:o.post.filter(p=>known.has(p.item)&&count(p.n))}:{})}
}
export function loadLife(plan:string):IslandLife{try{return readLife(JSON.parse(localStorage.getItem(KEY+plan)??'null'))}catch{return emptyLife()}}
/** What this device and the account last agreed the island was (nothing yet: it has never been with the account). */
export function loadAgreed(plan:string):Isle|undefined{try{return readIsle(JSON.parse(localStorage.getItem(AGREED+plan)??'null'))}catch{return undefined}}
export function saveAgreed(plan:string,l:Isle|undefined){try{if(l)localStorage.setItem(AGREED+plan,JSON.stringify(l));else localStorage.removeItem(AGREED+plan)}catch{/* as below */}}
export function saveLife(plan:string,l:IslandLife){try{localStorage.setItem(KEY+plan,JSON.stringify(l))}catch{/* a full or closed store: this visit still works */}}
