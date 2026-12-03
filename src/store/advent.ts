import {ALL_TREATS,type CareEvent,type Treat} from './konoCare'
import {coinText} from './konoCoins'

/** KONO's advent calendar (December 1–25, on KONO's page): one door a day. Today's door opens once
 * something is finished today (or there's nothing left to finish); doors from earlier days can be opened
 * any time in December, so nothing is lost for being away.
 *
 * Opening a door is saved in KONO's care log like the prize wheel, with a fixed ID per day
 * ('advent-<day>'), so two devices agree. Coins are a 'coin' entry; a snack is that plus a 'gift' (it waits
 * in the pantry like a snack from family); the earmuffs and the Christmas cottage are that plus a free 'buy' (owned for good). */

export type AdventGift={kind:'coins';n:number}|{kind:'snack';treat:string}|{kind:'outfit';outfit:string}|{kind:'room'}
export type AdventDoor={day:number;emoji:string;gift:AdventGift}

const C=(n:number):AdventGift=>({kind:'coins',n}),S=(treat:string):AdventGift=>({kind:'snack',treat})
/** Day 1 to 25. Bigger presents on weekends-ish days and on the 24th and 25th. */
export const ADVENT:AdventDoor[]=[
 {day:1,emoji:'⭐',gift:C(20)},{day:2,emoji:'🍪',gift:S('cookie')},{day:3,emoji:'❄️',gift:C(25)},
 {day:4,emoji:'🧣',gift:C(20)},{day:5,emoji:'🎶',gift:C(30)},{day:6,emoji:'🍡',gift:S('dango')},
 {day:7,emoji:'🎿',gift:C(25)},{day:8,emoji:'🎧',gift:{kind:'outfit',outfit:'earmuffs'}},{day:9,emoji:'🔔',gift:C(25)},
 {day:10,emoji:'🍙',gift:S('onigiri')},{day:11,emoji:'⛄',gift:C(30)},{day:12,emoji:'🕯️',gift:C(25)},
 {day:13,emoji:'🍑',gift:S('peach')},{day:14,emoji:'🛷',gift:C(35)},{day:15,emoji:'🌟',gift:C(25)},
 {day:16,emoji:'🍓',gift:S('strawberry')},{day:17,emoji:'🎐',gift:C(30)},{day:18,emoji:'🧤',gift:C(30)},
 {day:19,emoji:'🍰',gift:S('cake')},{day:20,emoji:'🦌',gift:C(40)},{day:21,emoji:'🌙',gift:C(30)},
 {day:22,emoji:'🧋',gift:S('boba')},{day:23,emoji:'🎀',gift:C(40)},{day:24,emoji:'🎄',gift:{kind:'room'}},
 {day:25,emoji:'🎁',gift:C(100)},
]

/** The day of the calendar (1–25), or 0 outside December 1–25. */
export const adventDay=(today:string)=>{const [,m,d]=today.split('-').map(Number);return m===12&&d>=1&&d<=25?d:0}
/** The calendar shows all of December (after the 25th it stays up, every door open to look at). */
export const adventSeason=(today:string)=>today.slice(5,7)==='12'
export const doorDate=(today:string,day:number)=>today.slice(0,8)+String(day).padStart(2,'0')
export const adventEventId=(date:string)=>'advent-'+date
/** Days of this year's calendar already opened. */
export const openedDoors=(log:CareEvent[],today:string)=>new Set(log.filter(e=>e.id.startsWith('advent-'+today.slice(0,8))&&e.kind==='coin').map(e=>Number(e.id.slice(-2))))

export type DoorState='open'|'ready'|'waiting'|'later'
/** open: already opened · ready: can be opened now · waiting: today's, once something's finished · later: a day still to come. */
export function doorState(day:number,today:string,opened:Set<number>,finishedToday:boolean):DoorState{
 if(opened.has(day))return 'open'
 const now=adventDay(today)||(adventSeason(today)?26:0)
 if(day<now)return 'ready'
 if(day===now)return finishedToday?'ready':'waiting'
 return 'later'
}

const treatOf=(id:string):Treat=>ALL_TREATS.find(t=>t.id===id)??ALL_TREATS[0]
export function giftText(gift:AdventGift):string{
 if(gift.kind==='coins')return coinText(gift.n)
 if(gift.kind==='snack'){const t=treatOf(gift.treat);return t.emoji+' '+(t.name==='boba tea'?'':'a ')+t.name}
 if(gift.kind==='outfit')return '🎧 fluffy earmuffs to wear'
 return '🏠 the Christmas cottage for KONO’s house (and 50 coins)'
}
export const giftEmoji=(gift:AdventGift)=>gift.kind==='coins'?'🪙':gift.kind==='snack'?treatOf(gift.treat).emoji:gift.kind==='outfit'?'🎧':'🏠'

/** What opening a door saves. The 'coin' entry is the door itself (n 0 for gifts that aren't coins). */
export function doorEvents(day:number,today:string,now:Date):CareEvent[]{
 const door=ADVENT.find(d=>d.day===day);if(!door)return []
 const date=doorDate(today,day),id=adventEventId(date),at=now.toISOString(),g=door.gift
 const coins=g.kind==='coins'?g.n:g.kind==='room'?50:0
 const events:CareEvent[]=[{id,kind:'coin',at,item:'advent',n:coins}]
 if(g.kind==='snack')events.push({id:id+'-gift',kind:'gift',at,item:treatOf(g.treat).id,from:'Advent calendar'})
 if(g.kind==='outfit')events.push({id:id+'-wear',kind:'buy',at,item:'outfit:'+g.outfit,n:0})
 if(g.kind==='room')events.push({id:id+'-room',kind:'buy',at,item:'room:christmas',n:0})
 return events
}

/** KONO's line when a door opens. */
export const doorLine=(door:AdventDoor)=>door.day===25?'🎁 Merry Christmas! KONO found '+giftText(door.gift)+' under the tree!':door.day===24?'🎄 Christmas Eve! Door 24 has '+giftText(door.gift)+'.':'Door '+door.day+' '+door.emoji+': '+giftText(door.gift)+'!'
