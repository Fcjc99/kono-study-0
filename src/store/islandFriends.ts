import type {CareEvent} from './konoCare'
import {FINDS,type Find} from './konoFinds'
import {FRIENDS,friendsMet,type Friend} from './konoFriends'

/** KONO's friends on the island: a few of them wander about each day, and two of them could use a small
 * favor (tap the "!"): pick up what they dropped, catch what's fluttering by, or play hide-and-seek. A favor
 * brings a keepsake from that friend (konoFinds, tier 'friend'), saved once a day per friend as a 'find'
 * entry 'errand-<day>-<friend>', so two devices agree. Nothing is lost by skipping one. */
export type FavorKind='gather'|'catch'|'seek'
export type Favor={friend:Friend;kind:FavorKind;thing:string;name:string;n:number;ask:string}
export const FAVORS_A_DAY=2,RESIDENTS=3
const hash=(text:string)=>{let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}

/** Who is about today: the day's visitor first, then friends met before, and always at least two (Mochi and
 * Puddle live next door), so the island is never empty. */
export function residents(log:CareEvent[],today:string,visitor:string|null):Friend[]{
 const met=friendsMet(log),pick=FRIENDS.filter(f=>met.has(f.id)&&f.id!==visitor).sort((a,b)=>hash(today+a.id)-hash(today+b.id))
 const list=[...FRIENDS.filter(f=>f.id===visitor),...pick].slice(0,RESIDENTS)
 for(const id of ['cat','duck'])if(list.length<2&&!list.some(f=>f.id===id))list.push(FRIENDS.find(f=>f.id===id)!)
 return list
}
export const favorEventId=(today:string,friend:string)=>'errand-'+today+'-'+friend
export const favorDone=(log:CareEvent[],today:string,friend:string)=>log.some(e=>e.id===favorEventId(today,friend))
const GATHER:[string,string,string][]=[
 ['acorn','acorns','My acorns rolled away! Can you spot them?'],
 ['shell','seashells','I dropped my seashells somewhere. Help me look?'],
 ['feather','feathers','The wind took my feathers! Can you pick them up?'],
 ['pebble','pebbles','I’m missing my best skipping pebbles. See them anywhere?'],
]
/** The favor a friend asks today, or null: only the first two friends ask, and not once it's done. */
export function favorFor(friends:Friend[],friend:string,log:CareEvent[],today:string):Favor|null{
 const i=friends.findIndex(f=>f.id===friend)
 if(i<0||i>=FAVORS_A_DAY||favorDone(log,today,friend))return null
 // The day's two favors are always two different kinds.
 const kinds:FavorKind[]=['gather','catch','seek'],h=hash(today+'favor'),kind=kinds[(h+i)%3],who=friends[i],month=Number(today.slice(5,7))
 if(kind==='gather'){const [thing,name,ask]=GATHER[(h>>>3)%GATHER.length];return {friend:who,kind,thing,name,n:4,ask}}
 if(kind==='seek')return {friend:who,kind,thing:'hide',name:'hiding spots',n:3,ask:'Let’s play hide-and-seek! Count to three, then find me.'}
 return month===12||month<=2
  ?{friend:who,kind,thing:'snowflake',name:'snowflakes',n:5,ask:'Look, giant snowflakes! Help me catch some before they melt?'}
  :{friend:who,kind,thing:'butterfly',name:'butterflies',n:5,ask:'So many butterflies! Help me say hello to a few?'}
}
export const FOUND_YOU=['You found me! Again!','Eek! How did you know?','Okay, okay, you win!']
/** The keepsake a favor brings: one from this friend you don't have yet, else one of theirs again. */
export function keepsakeFor(friend:string,found:Map<string,number>,today:string):Find{
 const theirs=FINDS.filter(f=>f.friend===friend)
 return theirs.find(f=>!found.has(f.id))??theirs[hash(today+friend)%theirs.length]
}
export const favorEvent=(friend:string,keepsake:Find,today:string,now:Date):CareEvent=>({id:favorEventId(today,friend),kind:'find',at:now.toISOString(),item:keepsake.id})
export const thanksLine=(f:Friend,k:Find,first:boolean)=>f.name.split(' ')[0]+' says thank you! '+(first?'You got a new keepsake: ':'Another ')+k.name.toLowerCase()+(first?'. It’s in Decorate › Finds.':' for the collection.')
/** What friends say when there's nothing to ask, or as they wander. */
export const CHATS=['Lovely day, isn’t it?','Hi hi!','I like it here.','KONO is so fluffy.','La la la…','Did you drink some water?','Nice island!','See you around!','I brought a snack.','You’ve got this!']
