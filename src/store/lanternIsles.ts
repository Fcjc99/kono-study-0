import type {CareEvent} from './konoCare'
import {foundCounts,type Find} from './konoFinds'
import {LANDS,landFind,lookEvent,lookEventId,type LandId} from './konoWorld'

/** The Lantern Isles (KONO › Explore): KONO sails from its island to a beach, a forest and a snow village,
 * walks about, sketches the animals it meets, picks things up, and brings the old lanterns back to life.
 *
 * What's saved: only firsts, as 'find' entries in KONO's care log with fixed ids ('isle-…'), so two devices
 * agree and the log stays small: a sketch per animal, a page per part of the story, arriving at an isle and
 * lighting its lantern (about 45 in all). What KONO is carrying is kept on the device. Buried treasures are
 * the lands' finds (store/konoWorld). Nothing is ever lost or missed for good by staying away. */
export type IsleId=LandId
export type Point={x:number;y:number}
export type Material='wood'|'shell'|'fern'|'mushroom'|'pinecone'|'ice'
export const MATERIAL_NAMES:Record<Material,[string,string]>={wood:['driftwood','driftwood'],shell:['shell','shells'],fern:['sprig','sprigs'],mushroom:['mushroom','mushrooms'],pinecone:['pinecone','pinecones'],ice:['ice crystal','ice crystals']}
/** `see`: the names of things to poke at in the painting; `reach`: how far from it KONO stands. */
export type Curio={id:string;at:Point;name:string;lines:[string,string]}
export type Isle={
 id:IsleId;name:string;map:Point;hello:string
 /** Open ground, as corners going round (shares of the picture). */
 ground:Point[]
 land:Point[];water:Point[];picks:Point[];digs:Point[]
 lantern:Point;stall:Point;keeper:{id:string;name:string;at:Point;lines:string[];thanks:string}
 materials:[Material,Material];needs:{first:number;second:number;sketches:number;sparks:number}
 curios:Curio[];pages:[string,string,string,string]
 after:string
}
const p=(x:number,y:number):Point=>({x,y})
/** Something to play with on each isle: a sandcastle, a springy mushroom, a frozen pond */
export const TOYS:Record<IsleId,Point>={beach:p(.7,.59),forest:p(.44,.68),snow:p(.6,.79)}
export const HARBOR=p(.5,.88)
export const ISLES:Isle[]=[
 {id:'beach',name:'Sandy Cove',map:p(.17,.43),hello:'Warm sand, slow waves',
  ground:[p(.13,.46),p(.21,.4),p(.3,.3),p(.36,.25),p(.6,.28),p(.71,.41),p(.86,.44),p(.85,.6),p(.76,.72),p(.62,.73),p(.42,.66),p(.28,.56)],
  land:[p(.36,.3),p(.55,.33),p(.61,.46),p(.74,.63),p(.4,.56),p(.24,.44),p(.56,.66)],water:[p(.05,.54),p(.23,.71),p(.4,.8),p(.53,.93)],
  picks:[p(.3,.42),p(.6,.33),p(.65,.38),p(.72,.5),p(.82,.52),p(.66,.66),p(.5,.6),p(.36,.5),p(.2,.47),p(.52,.46)],digs:[p(.42,.42),p(.62,.56),p(.77,.57),p(.31,.36)],
  lantern:p(.49,.33),stall:p(.77,.4),
  keeper:{id:'otter',name:'Pip',at:p(.7,.4),lines:['Bring me what the tide leaves and I’ll trade you something nice.','I nap with a pebble in my pocket. Best pebble in the sea.','The lantern went out before I was born. My gran still talks about it.','If you want to sketch someone, go slow. Nobody likes being hurried.'],thanks:'I can see my gran’s old rock from here now. She’d have swum a lap for you.'},
  materials:['wood','shell'],needs:{first:4,second:3,sketches:3,sparks:1},
  curios:[
   {id:'palm',at:p(.17,.2),name:'the tall palm',lines:['It leans toward the sea. It has been leaning for a hundred years and hasn’t fallen in yet.','Something rustles up top. A coconut thinks about it, then stays put.']},
   {id:'log',at:p(.26,.345),name:'the driftwood log',lines:['Someone carved a tiny W into the end of this log.','It’s smooth as a pebble. It must have floated a very long way.']},
   {id:'rocks',at:p(.42,.17),name:'the mossy cliff',lines:['Cool air comes out of a crack in the rock. KONO says hello into it. The rock says hello back.','Little ferns are growing where nobody planted them.']},
   {id:'logs',at:p(.8,.68),name:'the stacked logs',lines:['Firewood, tied with a neat old knot. Somebody meant to come back for it.','A line of ants is carrying a crumb twice their size.']},
   {id:'flower',at:p(.93,.45),name:'the red flowers',lines:['The hibiscus opens in the morning and closes at night. Good hours.','It smells like fruit and sunshine.']},
  ],
  pages:['Day 1. The tide left me here with a box of matches and one good boot. I’ve decided to stay.',
   'The otter says boats pass each other in the dark out there and never know it. What a lonely thing. I’m going to build a lantern.',
   'It’s lit! By supper two boats had stopped to ask what it was for. “For finding each other,” I said. I didn’t know that until I said it.',
   'There’s a wood to the north where nobody goes, because nobody can see the way. I’m packing the matches.'],
  after:'The light runs out across the water. To the north, the fog lifts off a wood you couldn’t see before.'},
 {id:'forest',name:'Mossy Glade',map:p(.5,.19),hello:'Old trees, soft steps',
  ground:[p(.13,.55),p(.19,.42),p(.29,.32),p(.42,.26),p(.62,.29),p(.72,.38),p(.84,.42),p(.82,.54),p(.78,.66),p(.8,.76),p(.66,.86),p(.42,.88),p(.28,.76),p(.2,.66)],
  land:[p(.32,.36),p(.5,.32),p(.6,.49),p(.76,.58),p(.68,.76),p(.48,.8),p(.3,.68),p(.2,.52)],water:[],
  picks:[p(.26,.42),p(.5,.46),p(.56,.36),p(.74,.46),p(.72,.66),p(.6,.8),p(.4,.78),p(.26,.62),p(.46,.56),p(.6,.6)],digs:[p(.36,.52),p(.54,.68),p(.66,.55),p(.36,.62)],
  lantern:p(.4,.4),stall:p(.79,.37),
  keeper:{id:'beaver',name:'Bracken',at:p(.7,.39),lines:['Mind the sprigs. Actually, no, pick the sprigs. That’s how you pay me.','I’ve been building one shelf for eleven years. It’s going to be a very good shelf.','Come back after sundown. There’s a whole second forest that only wakes up then.','The old lamplighter and I argued about where to put that lantern. I was right.'],thanks:'Folk are coming back. I may need a second shelf.'},
  materials:['fern','mushroom'],needs:{first:5,second:4,sketches:4,sparks:3},
  curios:[
   {id:'oak',at:p(.15,.17),name:'the oldest oak',lines:['It would take six KONOs to hug this tree. KONO tries anyway.','A woodpecker knocks twice. KONO knocks back.']},
   {id:'boulder',at:p(.39,.12),name:'the mossy boulder',lines:['Under the moss there’s a drawing of a small round someone holding a match.','The moss is soft enough to nap on. KONO makes a note.']},
   {id:'stump',at:p(.96,.52),name:'the old stump',lines:['KONO counts the rings and loses count at eighty.','A perfect chair, if you’re about this big.']},
   {id:'toadstools',at:p(.94,.71),name:'the orange toadstools',lines:['They grow in a line, like they’re queueing for something.','Look, don’t nibble. Bracken was very clear about that.']},
   {id:'bush',at:p(.88,.88),name:'the rustling bush',lines:['Rustle. KONO rustles back. A long, polite silence.','Two bright eyes, then nothing at all.']},
  ],
  pages:['The trees here are so old they’ve forgotten how to be in a hurry. I’m trying to learn it from them.',
   'The beaver and I disagree about where the lantern should go. He’s right, but I’m waiting a day before I tell him.',
   'Lit. The deer came first, and then everyone. We didn’t do anything. We just sat where we could see each other’s faces.',
   'From the tallest oak you can see a white mountain without one light on it. Somebody up there must be cold.'],
  after:'Every leaf turns gold for a moment. Far to the east, the fog slides off a white mountain.'},
 {id:'snow',name:'Snowcap Village',map:p(.86,.4),hello:'Quiet snow, warm windows',
  ground:[p(.15,.56),p(.28,.5),p(.48,.36),p(.66,.37),p(.8,.55),p(.84,.7),p(.8,.86),p(.68,.93),p(.44,.93),p(.36,.8),p(.24,.7)],
  land:[p(.34,.54),p(.5,.42),p(.69,.47),p(.76,.6),p(.76,.8),p(.58,.86),p(.44,.72),p(.35,.68)],water:[],
  picks:[p(.3,.58),p(.44,.48),p(.5,.5),p(.7,.54),p(.8,.7),p(.7,.84),p(.54,.9),p(.42,.8),p(.5,.62),p(.62,.7)],digs:[p(.4,.6),p(.56,.54),p(.68,.66),p(.52,.76)],
  lantern:p(.6,.45),stall:p(.17,.5),
  keeper:{id:'penguin',name:'Flurry',at:p(.27,.53),lines:['Welcome! You look warm. Are you made of blankets?','I sell chairs. I have never sat in one. Is it nice?','Follow the small footprints. The big ones are only me.','On a clear night the whole village used to shine. I’d like to see that.'],thanks:'Look at us! Every window, every icicle. I’ve decided to sit in one of my chairs.'},
  materials:['pinecone','ice'],needs:{first:5,second:5,sketches:5,sparks:5},
  curios:[
   {id:'pine',at:p(.36,.24),name:'the snowy pine',lines:['Fwump. KONO is now a small hill of snow with a face.','One golden needle, right in the middle of all that green.']},
   {id:'houses',at:p(.77,.24),name:'the warm windows',lines:['Someone inside is making soup. Someone else is singing, badly and happily.','A curtain moves. A mitten waves.']},
   {id:'fence',at:p(.67,.32),name:'the old fence',lines:['Every post wears a hat of snow. KONO straightens one.','The view goes on until it turns into sky.']},
   {id:'ledge',at:p(.15,.72),name:'the snowy ledge',lines:['There are scratch marks here: one line for every day somebody waited. The last one is a smile.','Icicles. KONO plays them like bells.']},
   {id:'berries',at:p(.8,.88),name:'the winter berries',lines:['The birds leave the reddest one for last.','They crunch like tiny drums in the frost.']},
  ],
  pages:['Cold fingers, so short words. Village kind. Soup good. Staying.',
   'The penguins asked why I don’t go home. I said I’ve been building it. They thought about that for a long time. Penguins do.',
   'Three lanterns! On a clear night you can stand on the middle island and see all of them at once, like the end of a good sentence.',
   'I’m old now, and lanterns need looking after. I’m leaving the matches where some small, round, kind sort of creature will find them.'],
  after:'All three lanterns are burning. From the middle island, you can see every one of them.'},
]
export const LAST_PAGE='To whoever lit them again: I saw it. All three, from a long way off. I was never worried, but I was so glad. The middle island was always yours. Wren, lamplighter'
export const isleOf=(id:IsleId)=>ISLES.find(i=>i.id===id)!

/** The animals KONO can sketch. `when`: out by day, in the evening, or any time; `months`: only around then
 * (they come back every year). `shy`: how often it looks up. Every note is true of the real animal. */
export type Critter={id:string;isle:IsleId;name:string;when:'day'|'evening'|'any';months?:[number,number];water?:boolean;fly?:boolean;shy:1|2|3;note:string}
export const CRITTERS:Critter[]=[
 {id:'crab',isle:'beach',name:'Shore crab',when:'any',shy:1,note:'Most crabs walk sideways because of the way their leg joints bend.'},
 {id:'lobster',isle:'beach',name:'Lobster',when:'any',water:true,shy:1,note:'Lobsters taste with their legs: tiny hairs on them pick up flavors.'},
 {id:'reef-fish',isle:'beach',name:'Reef fish',when:'day',water:true,shy:2,note:'Many reef fish wear one pattern when they’re young and a different one once they grow up.'},
 {id:'puffer',isle:'beach',name:'Pufferfish',when:'day',water:true,shy:2,note:'A scared pufferfish gulps water until it’s too round to swallow.'},
 {id:'flamingo',isle:'beach',name:'Flamingo',when:'day',months:[5,10],shy:2,note:'Flamingos hatch gray. Their food turns them pink.'},
 {id:'seal',isle:'beach',name:'Harbor seal',when:'day',months:[11,4],water:true,shy:1,note:'Seals can nap underwater and float up now and then for a breath.'},
 {id:'octopus',isle:'beach',name:'Octopus',when:'evening',water:true,shy:3,note:'An octopus has three hearts, and its blood is blue.'},
 {id:'jellyfish',isle:'beach',name:'Jellyfish',when:'evening',water:true,shy:1,note:'A jellyfish has no brain, no heart and no bones.'},
 {id:'ladybug',isle:'forest',name:'Ladybug',when:'day',shy:1,note:'A ladybug’s bright color is a warning to birds: I taste terrible.'},
 {id:'chipmunk',isle:'forest',name:'Chipmunk',when:'day',shy:3,note:'A chipmunk’s cheeks can stretch to about three times the size of its head.'},
 {id:'snail',isle:'forest',name:'Snail',when:'any',shy:1,note:'When it’s too dry, some land snails seal their shell and sleep for up to three years.'},
 {id:'caterpillar',isle:'forest',name:'Caterpillar',when:'day',months:[4,10],shy:1,note:'A caterpillar has thousands of muscles. You have about 600.'},
 {id:'deer',isle:'forest',name:'Deer',when:'any',shy:3,note:'Antlers fall off and grow back every year. They’re some of the fastest-growing bone there is.'},
 {id:'beetle',isle:'forest',name:'Jewel beetle',when:'day',shy:2,note:'About one in every four kinds of animal we know of is a beetle.'},
 {id:'badger',isle:'forest',name:'Badger',when:'evening',shy:2,note:'Badgers are tidy: they drag out their old bedding and bring in fresh.'},
 {id:'bat',isle:'forest',name:'Bat',when:'evening',fly:true,shy:2,note:'Bats are the only mammals that can truly fly. The others only glide.'},
 {id:'hare',isle:'snow',name:'Snowshoe hare',when:'any',shy:3,note:'Snowshoe hares are white in winter and brown in summer, to match the ground.'},
 {id:'cardinal',isle:'snow',name:'Cardinal',when:'day',shy:2,note:'Cardinals don’t fly south. They stay all winter, and both parents sing.'},
 {id:'reindeer',isle:'snow',name:'Reindeer',when:'any',shy:2,note:'A reindeer’s eyes change from gold in summer to blue in winter, to see in the dark.'},
 {id:'raven',isle:'snow',name:'Raven',when:'day',shy:3,note:'Ravens remember faces, and they remember who was unfair to them.'},
 {id:'goose',isle:'snow',name:'Goose',when:'day',shy:1,note:'Geese fly in a V so each one gets a lift from the bird in front.'},
 {id:'swan',isle:'snow',name:'Swan',when:'day',months:[11,3],shy:1,note:'Somebody once counted a swan’s feathers. There were more than 25,000.'},
 {id:'mouse',isle:'snow',name:'Mouse',when:'evening',shy:3,note:'Mice sing to each other in notes too high for people to hear.'},
 {id:'winter-moth',isle:'snow',name:'Winter moth',when:'evening',fly:true,shy:1,note:'Winter moths fly on nights cold enough to keep other insects still.'},
]
/** Its picture on cards and in the journal, drawn from the 3D figure (tools/draw_isle_pictures.cjs). */
export const picture=(name:string)=>'/garden/isles/3d/'+name+'.webp'
export const artSrc=(name:string)=>'/garden/isles/'+name+'.webp'
const hash=(text:string)=>{let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
/** The same shuffle on every device for the same words. */
const shuffled=<T,>(list:readonly T[],key:(x:T,i:number)=>string)=>list.map((x,i)=>[hash(key(x,i)),x] as const).sort((a,b)=>a[0]-b[0]).map(x=>x[1])

/** Evening animals come out from 5 PM, so nobody has to stay up for them. After 10 PM everyone's asleep. */
export type Hour='day'|'evening'|'late'
export const hourOf=(d:Date):Hour=>{const h=d.getHours();return h>=22||h<5?'late':h>=17||h<7?'evening':'day'}
export const inMonths=(c:Critter,month:number)=>!c.months||(c.months[0]<=c.months[1]?month>=c.months[0]&&month<=c.months[1]:month>=c.months[0]||month<=c.months[1])
export const OUT_AT_ONCE=3
export type Out={critter:Critter;at:Point;hops:Point[]}
/** Who's out on an isle right now: up to three, ones not in the journal first, the same all day (and evening). */
export function whoIsOut(isle:Isle,drawn:Set<string>,today:string,hour:Hour):Out[]{
 if(hour==='late')return []
 const month=Number(today.slice(5,7)),can=CRITTERS.filter(c=>c.isle===isle.id&&(c.when==='any'||c.when===hour)&&inMonths(c,month))
 const order=shuffled(can,c=>today+hour+c.id),pick=[...order.filter(c=>!drawn.has(c.id)),...order.filter(c=>drawn.has(c.id))].slice(0,OUT_AT_ONCE)
 const land=shuffled(isle.land,(_,i)=>today+hour+'l'+i),water=shuffled(isle.water,(_,i)=>today+hour+'w'+i)
 // Each animal has its own two or three places, so no two ever hop to the same one.
 let l=0,w=0
 return pick.map(critter=>{const from=critter.water?water:land,n=critter.water?1:2,k=critter.water?w:l,hops=from.slice(k,k+n);if(critter.water)w+=n;else l+=n;return {critter,at:hops[0]??from[0],hops:hops.length?hops:from.slice(0,1)}})
}
export const PICKS_A_DAY=6
/** Today's things to pick up: four of the isle's first kind, two of the second. */
export const picksToday=(isle:Isle,today:string)=>shuffled(isle.picks,(_,i)=>today+isle.id+'p'+i).slice(0,PICKS_A_DAY).map((at,i)=>({key:i,at,material:isle.materials[i%5===1||i%5===3?1:0]}))

// --- What's been done, read from the care log.
export const sketchId=(critter:string)=>'isle-sketch-'+critter,pageId=(isle:string,n:number)=>'isle-page-'+isle+'-'+n,arriveId=(isle:string)=>'isle-arrive-'+isle,litId=(isle:string)=>'isle-lit-'+isle
export const LAST_ID='isle-page-last'
const event=(id:string,item:string,now:Date):CareEvent=>({id,kind:'find',at:now.toISOString(),item})
export const sketchEvent=(c:Critter,now:Date)=>event(sketchId(c.id),'isle:'+c.id,now)
export const pageEvent=(isle:IsleId,n:number,now:Date)=>event(pageId(isle,n),'isle:page',now)
export const lastPageEvent=(now:Date)=>event(LAST_ID,'isle:page',now)
export const arriveEvent=(isle:IsleId,now:Date)=>event(arriveId(isle),'isle:arrive',now)
export const litEvent=(isle:IsleId,now:Date)=>event(litId(isle),'isle:lantern',now)
export type Progress={drawn:Map<string,string>;pages:Map<string,string>;arrived:Map<string,string>;lit:Set<IsleId>;last:boolean}
export function progress(log:CareEvent[]):Progress{
 const at=(prefix:string)=>new Map(log.filter(e=>e.id.startsWith(prefix)).map(e=>[e.id.slice(prefix.length),e.at]))
 const pages=at('isle-page-'),last=pages.delete('last')
 return {drawn:at('isle-sketch-'),pages,arrived:at('isle-arrive-'),lit:new Set(at('isle-lit-').keys()) as Set<IsleId>,last}
}
/** The beach is always open; each lantern clears the fog around the next isle. */
export const isOpen=(id:IsleId,lit:Set<IsleId>)=>{const i=ISLES.findIndex(x=>x.id===id);return i===0||lit.has(ISLES[i-1].id)}
const dayOf=(iso:string)=>{const d=new Date(iso);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
/** The page waiting on an isle today and the spot it's tucked behind: one a day, in order. */
export function pageToday(isle:Isle,done:Progress,today:string):{n:number;curio:string}|null{
 const n=isle.pages.findIndex((_,i)=>!done.pages.has(isle.id+'-'+(i+1)))
 if(n<0||[...done.pages].some(([k,at])=>k.startsWith(isle.id+'-')&&dayOf(at)===today))return null
 return {n:n+1,curio:isle.curios[hash(today+isle.id+'page')%isle.curios.length].id}
}
/** The spark: things really finished (to-dos and focus sessions) since KONO first came ashore. */
export function sparks(isle:Isle,done:Progress,tasks:{done:boolean;completedAt?:string}[],log:CareEvent[]):number{
 const since=Date.parse(done.arrived.get(isle.id)??'')
 if(!Number.isFinite(since))return 0
 const focus=log.filter(e=>e.kind==='find'&&!/^(land|milestone|errand|isle)-/.test(e.id)&&Date.parse(e.at)>since).length
 return tasks.filter(t=>t.done&&!!t.completedAt&&Date.parse(t.completedAt)>since).length+focus
}
export type Bag=Partial<Record<Material,number>>
export type Need={id:'first'|'second'|'sketches'|'sparks';label:string;have:number;of:number;material?:Material}
export function lanternNeeds(isle:Isle,done:Progress,bag:Bag,spark:number):Need[]{
 const [a,b]=isle.materials,n=isle.needs,drawn=CRITTERS.filter(c=>c.isle===isle.id&&done.drawn.has(c.id)).length
 return [
  {id:'first',label:MATERIAL_NAMES[a][1],have:Math.min(n.first,bag[a]??0),of:n.first,material:a},
  {id:'second',label:MATERIAL_NAMES[b][1],have:Math.min(n.second,bag[b]??0),of:n.second,material:b},
  {id:'sketches',label:'sketches from here',have:Math.min(n.sketches,drawn),of:n.sketches},
  {id:'sparks',label:n.sparks===1?'thing finished in your planner':'things finished in your planner',have:Math.min(n.sparks,spark),of:n.sparks},
 ]
}
export const ready=(needs:Need[])=>needs.every(n=>n.have>=n.of)
export function spend(bag:Bag,cost:Bag):Bag|null{
 const next={...bag}
 for(const [m,n] of Object.entries(cost) as [Material,number][]){if((next[m]??0)<n)return null;next[m]=(next[m]??0)-n}
 return next
}
/** What a piece of furniture costs in things picked up on its isle instead of coins. */
export const swapCost=(isle:Isle,price:number):Bag=>({[isle.materials[0]]:Math.max(2,Math.round(price/25)),[isle.materials[1]]:Math.max(1,Math.round(price/50))})
/** Something buried: only while this isle still has a treasure KONO hasn't found, once a day. */
export function buriedToday(isle:Isle,log:CareEvent[],today:string):{find:Find;at:Point}|null{
 const land=LANDS.find(l=>l.id===isle.id)!,found=foundCounts(log)
 if(log.some(e=>e.id===lookEventId(isle.id,today))||land.finds.every(id=>found.has(id)))return null
 const h=hash(today+isle.id+'dig');return {find:landFind(land,found,(h%997)/997),at:isle.digs[2+h%2]}
}
export {lookEvent}

/** One thing worth doing next, so there's always a way forward. */
export function nextUp(isle:Isle,done:Progress,needs:Need[],out:Out[],page:boolean):string{
 if(done.lit.has(isle.id)){
  const fresh=out.find(o=>!done.drawn.has(o.critter.id))
  return fresh?'Somebody new is about. Go and sketch them.':page?'A page of Wren’s diary is tucked behind something here.':'All looked after. Sail on, or just sit a while.'
 }
 if(ready(needs))return 'Everything’s ready. Go and light the lantern!'
 if(out.some(o=>!done.drawn.has(o.critter.id))&&needs[2].have<needs[2].of)return 'Walk up to an animal and draw it.'
 const m=needs.find(n=>n.material&&n.have<n.of)
 if(m)return 'The lantern needs '+(m.of-m.have)+' more '+m.label+'.'
 if(page)return 'A page of Wren’s diary is tucked behind something here.'
 if(needs[3].have<needs[3].of)return 'The lantern needs a spark: finish something in your planner.'
 return 'New animals come out in the evening, and again tomorrow.'
}
/** Where and when an animal not sketched yet can be found, for its blank page in the journal. */
export function clue(c:Critter):string[]{
 const m=['','Jan','Feb','Mar','Apr','May','June','July','Aug','Sept','Oct','Nov','Dec']
 return [(c.water?'In the water':c.fly?'In the air':'On land')+(c.when==='evening'?', after 5 PM':c.when==='day'?', by day':', any time'),...(c.months?[m[c.months[0]]+' to '+m[c.months[1]]]:[])]
}

// --- Walking.
const inside=(q:Point,g:Point[])=>{let hit=false;for(let i=0,j=g.length-1;i<g.length;j=i++)if((g[i].y>q.y)!==(g[j].y>q.y)&&q.x<(g[j].x-g[i].x)*(q.y-g[i].y)/(g[j].y-g[i].y)+g[i].x)hit=!hit;return hit}
/** The nearest place KONO can stand to `q`. */
export function standAt(isle:Isle,q:Point):Point{
 const g=isle.ground
 if(inside(q,g))return q
 let best=g[0],d=Infinity
 for(let i=0,j=g.length-1;i<g.length;j=i++){
  const a=g[j],b=g[i],dx=b.x-a.x,dy=b.y-a.y,t=Math.min(1,Math.max(0,((q.x-a.x)*dx+(q.y-a.y)*dy)/(dx*dx+dy*dy))),c={x:a.x+dx*t,y:a.y+dy*t},e=(c.x-q.x)**2+(c.y-q.y)**2
  if(e<d){d=e;best=c}
 }
 return best
}
