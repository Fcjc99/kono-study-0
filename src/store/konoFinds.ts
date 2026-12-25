import type {CareEvent} from './konoCare'
import {inSeasonWindow,SEASON_WINDOWS,type SeasonId} from './seasonWindows'

/** KONO's finds (Decorate › Finds): while a focus session runs KONO reads beside you, and when the timer
 * runs out KONO shares something it found. Longer sessions find rarer things; each find can then go on
 * the island like a sticker. Saved as a 'find' entry in the care log (kept for good). Art is made by
 * tools/import_fluent_art.py into public/garden/finds. */
/** Seasonal finds turn up only in their season (store/seasonWindows). */
export type FindTier='common'|'uncommon'|'rare'|'seasonal'|'friend'
/** Keepsakes (tier 'friend') are a friend's thank-you for a favor on the island (store/islandFriends). */
export type Find={id:string;name:string;tier:FindTier;season?:SeasonId;friend?:string}

export const FINDS:Find[]=[
 {id:'pebble',name:'Smooth pebble',tier:'common'},
 {id:'acorn',name:'Acorn',tier:'common'},
 {id:'leaf',name:'Autumn leaf',tier:'common'},
 {id:'feather',name:'Feather',tier:'common'},
 {id:'shell',name:'Seashell',tier:'common'},
 {id:'clover',name:'Four-leaf clover',tier:'uncommon'},
 {id:'pinecone',name:'Pinecone',tier:'uncommon'},
 {id:'seaglass',name:'Sea glass',tier:'uncommon'},
 {id:'mushroom',name:'Spotted mushroom',tier:'uncommon'},
 {id:'crystal',name:'Crystal',tier:'rare'},
 {id:'golden-acorn',name:'Golden acorn',tier:'rare'},
 {id:'star',name:'Fallen star',tier:'rare'},
 {id:'pumpkin',name:'Tiny pumpkin',tier:'seasonal',season:'halloween'},
 {id:'snowflake',name:'Snowflake',tier:'seasonal',season:'winter'},
 {id:'candy-heart',name:'Candy heart',tier:'seasonal',season:'valentine'},
 {id:'blossom',name:'Cherry blossom',tier:'seasonal',season:'spring'},
 {id:'diploma',name:'Tiny diploma',tier:'seasonal',season:'semester'},
 ...'yarn:Ball of yarn:cat;felt-fish:Felt fish:cat;sailboat:Toy sailboat:duck;boot:Lucky boot:duck;lotus:Pond lotus:frog;umbrella:Rainy-day umbrella:frog;carrot:Prize carrot:bunny;potted-plant:Little seedling:bunny;berries:Wild blueberries:hedgehog;firefly-jar:Jar of fireflies:hedgehog;compass:Old compass:turtle;castle:Tiny castle:turtle;scarf:Cozy scarf:fox;honey-pot:Honey pot:fox;little-book:Little book:owl;moon-charm:Moon charm:owl'.split(';').map((k):Find=>{const [id,name,friend]=k.split(':');return {id,name,tier:'friend',friend}}),
]
export const findSrc=(id:string)=>'/garden/finds/'+id+'.webp'
/** Sessions shorter than this don't bring a find (so tapping start and stop doesn't count). */
export const MIN_FIND_MINUTES=10
export const findHow=(f:Find)=>f.friend?'A thank-you for doing the '+f.friend+' a favor on the island.':f.tier==='common'?'Found on focus sessions of 10+ minutes.':f.tier==='uncommon'?'Found on focus sessions of 25+ minutes.':f.tier==='rare'?'Found on focus sessions of 45+ minutes.':'Found on focus sessions '+(f.season?SEASON_WINDOWS[f.season].when:'')+'.'

/** How many of each find there are (the same one can turn up again), counting ones bought in KONO's
 * treasure shop (store/konoCoins). */
export function foundCounts(log:CareEvent[]):Map<string,number>{
 const counts=new Map<string,number>()
 for(const e of log){const id=e.kind==='find'?e.item:e.kind==='buy'&&e.item?.startsWith('find:')?e.item.slice(5):undefined;if(id)counts.set(id,(counts.get(id)??0)+1)}
 return counts
}
/** Finds shown in Decorate: all of them, except seasonal ones outside their season unless found. */
export const findsOffered=(found:Map<string,number>,today:string)=>FINDS.filter(f=>!f.season||inSeasonWindow(f.season,today)||found.has(f.id))

/** What KONO finds after `minutes` of focus. `roll` (0–1, from the session's end time) decides the
 * tier; within a tier KONO prefers something not found yet. In season a seasonal find not found yet
 * can turn up (a tiny pumpkin in October, a snowflake in winter, a candy heart in Valentine's week, a cherry
 * blossom in spring, a tiny diploma at the end of the semester). */
/** No late-night rewards (KONO's promises): a focus session that ends between 10 PM and 5 AM brings no
 * find, just a gentle "time to rest". Finds also stop growing past 45 minutes (the rare tier), so a
 * longer session never earns more than a healthy one. */
export const isLateNight=(d:Date)=>d.getHours()>=22||d.getHours()<5
export const LATE_LINE='It’s late, so KONO’s putting the shovel away. Great work tonight. Time to rest! 🌙'
export function findFor(minutes:number,roll:number,found:Map<string,number>,today:string):Find|null{
 if(minutes<MIN_FIND_MINUTES)return null
 const seasonal=FINDS.filter(f=>f.season&&inSeasonWindow(f.season,today)&&!found.has(f.id))
 if(seasonal.length&&roll<0.25)return seasonal[Math.floor(((roll*997)%1)*seasonal.length)]??seasonal[0]
 const tier:FindTier=minutes>=45&&roll>=0.5?'rare'
  :minutes>=25&&roll>=0.4?'uncommon'
  :'common'
 const options=FINDS.filter(f=>f.tier===tier)
 const fresh=options.filter(f=>!found.has(f.id)),pool=fresh.length?fresh:options
 return pool[Math.floor(((roll*997)%1)*pool.length)]??pool[0]
}
/** Milestones (the island grows with your studying): the 5th, 15th, 30th, 50th and 100th focus session
 * that brings a find also brings a rare one as a bonus, kept as its own 'milestone-N' find. Sessions are
 * counted from the finds they brought (not the ones from KONO's walks or the shop). */
export const FOCUS_MILESTONES=[5,15,30,50,100]
export const milestoneEventId=(n:number)=>'milestone-'+n
export const focusSessions=(log:CareEvent[])=>log.filter(e=>e.kind==='find'&&e.id!==undefined&&!e.id.startsWith('land-')&&!e.id.startsWith('milestone-')&&!e.id.startsWith('errand-')&&!e.id.startsWith('isle-')).length
export const nextMilestone=(sessions:number)=>FOCUS_MILESTONES.find(m=>m>sessions)
export function milestoneFind(sessions:number,log:CareEvent[],found:Map<string,number>):Find|null{
 if(!FOCUS_MILESTONES.includes(sessions)||log.some(e=>e.id===milestoneEventId(sessions)))return null
 const rare=FINDS.filter(f=>f.tier==='rare'),fresh=rare.filter(f=>!found.has(f.id))
 return (fresh.length?fresh:rare)[sessions%(fresh.length||rare.length)]
}
export const milestoneLine=(f:Find,sessions:number)=>'🌱 Focus session number '+sessions+'! KONO found '+(/^[aeiou]/i.test(f.name)?'an ':'a ')+f.name.toLowerCase()+' to celebrate. It’s in Decorate › Finds.'
/** A steady 0–1 number from a time, so the same session always finds the same thing. */
export const rollFrom=(ms:number)=>{let h=2166136261;for(const c of String(ms)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0)/4294967296}
export const foundLine=(f:Find,minutes:number)=>'KONO found '+(/^[aeiou]/i.test(f.name)?'an ':'a ')+f.name.toLowerCase()+' while you focused for '+minutes+' minutes! It’s in Decorate › Finds.'
