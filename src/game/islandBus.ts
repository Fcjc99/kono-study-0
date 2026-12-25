/** How the island (the game) and the panel over it (components/IslandFriends) talk about KONO's friends.
 * Each side loads on its own, so the last thing said about friends, a favor and the parcel is kept here for
 * whichever arrives later. */
export type BusFriend={id:string;name:string;asks:boolean;chats:string[]}
export type BusFavor={friend:string;kind:'gather'|'catch'|'seek';thing:string;n:number}
type Said={
 /** To the island. */
 friends:BusFriend[];favor:BusFavor|null;parcel:boolean;say:{friend:string;text:string};help:null;away:boolean;lit:string[]
 /** From the island: a friend, the parcel or the boat was tapped, and how many of a favor's things are done. */
 tapFriend:string;tapParcel:null;got:number;sail:null
}
const KEPT=['friends','favor','parcel','away','lit'] as const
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
