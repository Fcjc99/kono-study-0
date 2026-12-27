import type {BuildPlacement} from '../store/model'
import type {DayPhase} from './sanctuary/types'

/** How the island (the game) and the panel over it (components/IslandFriends) talk about KONO's friends.
 * Each side loads on its own, so the last thing said about friends, a favor and the parcel is kept here for
 * whichever arrives later. */
export type BusFriend={id:string;name:string;asks:boolean;chats:string[]}
/** What's placed in Decorate, as the page shows it right now. `key` names exactly this look. */
export type BusDecor={key:string;phase:DayPhase;placements:BuildPlacement[]}
export type BusFavor={friend:string;kind:'gather'|'catch'|'seek';thing:string;n:number}
type Said={
 /** To the island. */
 friends:BusFriend[];favor:BusFavor|null;parcel:boolean;say:{friend:string;text:string};help:null;away:boolean;lit:string[];decor:BusDecor|null
 /** From the island: a friend, the parcel or the boat was tapped, and how many of a favor's things are done. */
 tapFriend:string;tapParcel:null;got:number;sail:null;decorDrawn:string
 /** Walk mode (components/IslandPad): you steer KONO with a stick or the arrow keys and act on what's in
  * reach. To the island: whether you're steering, the stick (x, y each -1…1, null when let go) and "act".
  * From the island: what the action button would do right now, or null when nothing is in reach. */
 walking:boolean;steer:{x:number;y:number}|null;act:null;near:string|null
 /** From the island while walking: where KONO stands, as a share of the island's view (for the camera). */
 konoAt:{x:number;y:number}
}
const KEPT=['friends','favor','parcel','away','lit','decor','decorDrawn','walking'] as const
const last:Partial<Said>={},hears=new Map<keyof Said,Set<(v:never)=>void>>()
export function tell<K extends keyof Said>(what:K,value:Said[K]){
 if((KEPT as readonly string[]).includes(what))last[what]=value
 hears.get(what)?.forEach(f=>(f as (v:Said[K])=>void)(value))
}
/** Listens (hearing at once what was last said, if it's kept); returns how to stop. */
export function hear<K extends keyof Said>(what:K,f:(value:Said[K])=>void):()=>void{
 const set=hears.get(what)??new Set();hears.set(what,set);set.add(f as (v:never)=>void)
 if(what in last)f(last[what] as Said[K])
 return ()=>{set.delete(f as (v:never)=>void)}
}
/** Taps on a house go through the page (it's a real button there), so it asks the game first whether someone
 * standing in front of the house was meant: shares of the island, true when the game took the tap. */
export const taps:{at:((x:number,y:number)=>boolean)|null}={at:null}
