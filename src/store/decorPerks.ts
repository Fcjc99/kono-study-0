/** Decor that does something: a few kinds of island decoration give KONO (and you) a small, kind perk
 * while they're placed. Read from what's on the island, so nothing new is saved, and never a penalty:
 * taking something away just means the perk rests until it's back. */
export type PerkId='home'|'pond'|'study'
export type Perk={id:PerkId;icon:string;title:string;what:string;how:string;active:boolean}

/** Which perks the placed decorations (their build-asset categories and IDs) turn on. */
export function decorPerks(placed:{id:string;category:string}[]):Perk[]{
 const has=(test:(p:{id:string;category:string})=>boolean)=>placed.some(test)
 return [
  {id:'home',icon:'🏡',title:'A cozy home',what:'KONO naps in it, so it’s never too sleepy.',how:'Place a home on the island.',active:has(p=>p.category==='homes'||/(house|cottage|cabin)/.test(p.id))},
  {id:'pond',icon:'🐟',title:'A pond',what:'KONO loves watching the fish, so it stays cheerful.',how:'Place a pond on the island.',active:has(p=>p.category==='ponds')},
  {id:'study',icon:'📚',title:'A study spot',what:'Your first focus find each day comes with +'+STUDY_SPOT_COINS+' coins.',how:'Place a study desk, bench or blanket from Study decor.',active:has(p=>p.category==='study'||p.id.startsWith('study-'))},
 ]
}
export const STUDY_SPOT_COINS=5
/** Floors the perks lift (on top of store/konoCare › FLOOR). */
export const HOME_RESTED=50,POND_HAPPY=50
export const studySpotId=(day:string)=>'spot-'+day
/** Meters with the active perks applied. */
export function withPerks<M extends {rested:number;happy:number;asleep:boolean}>(m:M,perks:Perk[]):M{
 const on=(id:PerkId)=>perks.some(p=>p.id===id&&p.active)
 return {...m,rested:on('home')&&!m.asleep?Math.max(m.rested,HOME_RESTED):m.rested,happy:on('pond')?Math.max(m.happy,POND_HAPPY):m.happy}
}
