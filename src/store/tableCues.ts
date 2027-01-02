import type {Beat} from '../tableSounds'
import type {Haptic} from '../game/haptics'
import type {ArtName} from './cardArt'
import {HUES,hueName,name,POWERS,worth as worthOf,type Hue,type Last} from './lastCard'
import {SHELL_TINT,seatName} from './cardRobots'
import {worth,type Seven} from './sevenShells'
import type {Golf} from './cardGolf'
import {BOTS,canClaim,tileName,waits,type Mahjong} from './mahjong'

/** What you hear, feel and see when something happens at a table: from how things were to how they are now.
 * The sounds are in tableSounds.ts, what the 3D table does is in world3d/cardTable.ts. */
export type Pow={k:'throw'|'slap'|'bolt'|'boom'|'bubble'|'burst'|'ripple'|'splash'|'stars'|'sleep'|'shock'|'open'|'snow'|'stamp'|'wheel'|'smoke'|/* mahjong's own (tableMagic.ts) */'chow'|'pong'|'kong'|'flower'|'ready'|'tsumo'|'ron';/** Whose place (0 is you, -1 the middle) */seat:number;/** In how many ms */at?:number;color?:number;big?:number;/** A stamp's picture, or what it says */art?:ArtName;text?:string}
export type Word={text:string;tone:'good'|'bad'|'cool'|'banner';at?:number;/** Bursts out like a comic, then flies to this seat's name */seat?:number;color?:number;/** Goes right across the table, with the face of whoever says it (their seat): for the big moments */cut?:number}
export type Cue={beats:Beat[];pows:Pow[];word?:Word;buzz?:Haptic}
/** How long a card takes to come down. */
export const LAND=540
/** A number card is held up a moment before it goes down. */
export const TOSS=900
/** How long a special card takes, leaping at you first; and the one that wins. */
export const LEAP=980,WIN_LEAP=2050
/** When a mahjong call's own show starts (the banner goes by first), and a win's; and how long a win has the table. */
export const CALL_AT=900,MAGIC_AT=1250,WIN_SHOW=5600
/** Whether a card leaps before it lands. */
export const leaps=(g:Last)=>g.winner!==null?2:g.last.card&&g.last.what!=='deal'?typeof g.last.card.face==='number'?3:1:0
/** The color in play, as the table shows it. */
export const tintOf=(g:Last)=>(g.dark?NIGHT:TINT)[g.hue]
const TINT:Record<Hue,number>={coral:0xff7d78,sun:0xffcb3d,leaf:0x7ccf5a,wave:0x55b4f0},NIGHT:Record<Hue,number>={coral:0xea5fa8,sun:0xf58a3a,leaf:0x2fbfae,wave:0x9a78f0}
const none=():Cue=>({beats:[],pows:[]})

/** The deal a game opens with. */
export const openCue=(cards:number):Cue=>({beats:cards?[{s:'shuffle',at:80},{s:'deal',at:1180,level:Math.min(12,cards)}]:[{s:'wash',at:80}],pows:[]})

export function lastCue(old:Last,g:Last):Cue{
 const q=none(),h=g.last,bot=(i:number)=>g.bots[i],say=(s:'hello'|'glad'|'aww',i:number,at:number)=>{if(i>0)q.beats.push({s,seat:i,bot:bot(i),at})}
 let call:Word|undefined;g.called.forEach((c,i)=>{if(c&&!old.called[i]&&h===old.last&&g.hands[i].length<=2){q.beats.push({s:'alert',seat:i});say('glad',i,260);q.word=call={text:'Last card!',tone:'good',/* once the card is down */at:h===old.last?0:1150,cut:i};q.pows.push({k:'stars',seat:i})}})
 if(h===old.last)return q
 // A robot opens a surprise box (yours has its own opening), or a power is used.
 if(h.what==='power'){
  const k=h.power!,i=h.who,at=i?620:0;if(i)q.beats.push({s:'rattle',seat:i},{s:'unwrap',seat:i,at:520});if(i)q.pows.push({k:'open',seat:i})
  say('glad',i,760);q.word={text:POWERS[k].name+'!',tone:i?'cool':'good',at};if(!i)q.buzz='great'
  if(k==='tidy')q.beats.push({s:'whoosh',seat:i,at});else if(k==='umbrella'){q.beats.push({s:'saved',seat:i,at});q.pows.push({k:'stars',seat:i,at})}
  else if(k==='paint'){q.beats.push({s:'bubble',at},{s:'rainbow',at:at+180});q.pows.push({k:'ripple',seat:-1,at:at+120,big:2.8,color:(g.dark?NIGHT:TINT)[g.hue]},{k:'slap',seat:-1,at:at+120,color:(g.dark?NIGHT:TINT)[g.hue]})}
  else if(k==='gift')q.beats.push({s:'swap',seat:i,at},{s:'gather',seat:h.to,level:1,at:at+420});else if(k==='snow'){q.beats.push({s:'snow',seat:h.to,at});q.pows.push({k:'throw',seat:i,at:Math.max(0,at-60)},{k:'snow',seat:h.to??0,at:at+240});if(h.to)say('aww',h.to,at+500);else q.buzz='warn'}
  else{q.beats.push({s:'back',seat:i,at});q.pows.push({k:'stars',seat:i,at})}
  return q
 }
 const told=g.told,played=h.what!=='draw'&&h.what!=='pass'&&g.stack.length+(g.heap?.length??0)!==old.stack.length+(old.heap?.length??0)&&!!h.card
 const by=h.what==='forgot'?old.turn:h.who,hit=played?g.winner!==null&&old.winner===null?WIN_LEAP:typeof h.card!.face==='number'?TOSS:LEAP:0,tint=(g.dark?NIGHT:TINT)[g.hue]
 if(played){
  q.beats.push({s:'slide',seat:by},{s:'slap',seat:-1,at:hit,level:typeof h.card!.face==='number'?0:3});q.pows.push({k:'throw',seat:by},{k:'slap',seat:-1,at:hit,color:tint,big:typeof h.card!.face==='number'?0:1})
  if(typeof h.card!.face!=='number')say('glad',by,120)
  if(typeof h.card!.face!=='number')q.beats.push({s:'whoosh',seat:by,at:60})
  if(!h.card!.hue&&g.mode!=='wild'&&!g.heap&&g.winner===null&&!g.ask){q.beats.push({s:'rainbow',at:hit+60});q.pows.push({k:'wheel',seat:-1,at:hit+40,color:tint});q.word={text:hueName(g.hue,g.dark)+'!',tone:'cool',at:hit+520,color:tint}}
 }else if(h.what==='pass')q.beats.push({s:'slide',seat:h.who})
 // The card that wins has the table to itself
 const f=played&&hit!==WIN_LEAP?h.card!.face:null,after=hit+(played?260:120)
 if(f==='flip'){q.beats.push({s:'whoosh',at:after-120});q.word={text:g.dark?'Night side!':'Day side!',tone:'cool',at:after-100};q.pows.push({k:'ripple',seat:-1,at:after,big:3,color:g.dark?0x9a78f0:0xffe07a})}
 if(f==='turn'||f==='back4'){q.beats.push({s:'back',at:after});q.pows.push({k:'stamp',seat:-1,at:Math.max(0,after-160),art:'turn'});if(f==='turn'&&/other way/.test(told))q.word={text:'U-turn!',tone:'cool',at:after}}
 if(f==='nap'||f==='nap2'||f==='napall'){
  const who=h.to??-1;q.beats.push({s:'nap',seat:who,at:after});if(h.to!==undefined)q.pows.push({k:'stamp',seat:h.to,at:Math.max(0,after-160),art:'napall'},{k:'sleep',seat:h.to,at:after+900});else g.hands.forEach((_,i)=>{if(i!==by&&!g.gone[i])q.pows.push({k:'sleep',seat:i,at:after+i*90})})
  if(h.to===0||f==='napall')q.word={text:f==='napall'?'Everyone naps!':'You nap!',tone:h.to===0?'bad':'cool',at:after}
 }
 const moved=/All four lanterns|swaps? hands|pass their hand|trades? a card|traded a card/.test(told)
 if(moved){q.beats.push({s:'swap',at:after});if(!/trade|All four/.test(told))q.word={text:/pass their/.test(told)?'Pass them on!':'Swap!',tone:'cool',at:after}}
 if(h.card&&f!==null&&typeof f!=='number'&&worthOf(f)&&g.owed){q.beats.push({s:'zap',at:after,level:g.owed.n});q.pows.push({k:'bolt',seat:-1,at:after});q.word={text:'+'+g.owed.n+' coming!',tone:'bad',at:after}}
 if(old.lamps&&g.lamps){
  const took=/grabs? the/.test(told),all=/All four/.test(told)
  if(took){q.beats.push({s:'grab',seat:by,at:after},{s:'rainbow',seat:by,at:after+420});q.pows.push({k:'stars',seat:by,at:after+560,big:all?1:0});q.word={text:all?'All four!':'Grab!',tone:by===0?'good':'cool',at:after+(all?560:80)};if(all)q.beats.push({s:'seven',seat:by,at:after+520});if(by===0)q.buzz='great';if(h.card?.lamp!==undefined)say('glad',by,after)}
  if(/Lantern keeps/.test(told)){q.beats.push({s:'saved',seat:h.to,at:after});q.pows.push({k:'stars',seat:h.to??0,at:after});q.word={text:'Blocked!',tone:h.to===0?'good':'cool',at:after}}
 }
 if(f==='heap')q.beats.push({s:'gather',at:after,level:g.heap?.length??3})
 // The cannon and the bubbles
 const pop=/POP!/.test(told),lucky=/Lucky bubble/.test(told),boom=/BOOM!/.test(told),click=!boom&&/Click…/.test(told)
 const gains=moved||hit===WIN_LEAP?[]:g.hands.map((x,i)=>x.length-old.hands[i].length+(played&&i===by?1:0))
 const most=gains.reduce((m,n,i)=>n>(gains[m]??0)?i:m,0),got=gains[most]??0
 if(boom||click){const at=boom?most:h.to??h.who;q.beats.push({s:'click',at:after},...(boom?[{s:'boom' as const,at:after+230}]:[]));q.pows.push({k:'boom',seat:at,at:after+(boom?230:0),big:boom?1:0});q.word={text:boom?'Boom! +'+got:'Click… phew!',tone:boom?'bad':'good',at:after+(boom?230:90)}}
 if(pop){q.beats.push({s:'bubble',at:after-100,level:g.shown.length},{s:'burst',at:after+260,seat:most});q.pows.push({k:'bubble',seat:-1,at:after-120,big:3},{k:'burst',seat:most,at:after+260});q.word={text:'Pop! +'+got,tone:'bad',at:after+260}}
 else if(lucky){q.beats.push({s:'bubble',at:after-100},{s:'saved',at:after+150});q.pows.push({k:'bubble',seat:-1,at:after-120,big:6},{k:'stars',seat:h.to??h.who,at:after+150});q.word={text:'Lucky bubble!',tone:'good',at:after+150}}
 else if(/No pop!/.test(told)){q.beats.push({s:'bubble',at:after-60,level:g.shown.length});q.pows.push({k:'bubble',seat:-1,at:after-60,big:1+Math.min(3,g.shown.length)})}
 // Cards picked up
 if(/umbrella keeps/.test(told)){const at=after+260,who=g.powers?.umbrella.findIndex((u,i)=>!u&&old.powers?.umbrella[i])??-1;q.beats.push({s:'saved',seat:who,at});q.pows.push({k:'stars',seat:Math.max(0,who),at});q.word={text:'Umbrella!',tone:'good',at}}
 if(/snowed in/.test(told)){q.beats.push({s:'snow',at:after+300});if(!q.word)q.word={text:'Snowed in!',tone:'cool',at:after+300}}
 const blown=boom||pop?330:0
 gains.forEach((n,i)=>{
  if(n<=0)return
  q.beats.push({s:'gather',seat:i,at:after+blown,level:n})
  if(n>=2){say('aww',i,after+blown+300);if(!boom&&!pop&&i===most)q.pows.push({k:'stamp',seat:i,at:Math.max(0,after-160),text:'+'+n,color:0xff8a7a});if(!boom&&!pop)q.pows.push(g.mode==='storm'&&n>=2||n>=4?{k:'bolt',seat:i,at:after+820}:{k:'shock',seat:i,at:after+820});if(!boom&&!pop&&i===most)q.word={text:h.what==='forgot'?'Forgot! +'+n:'+'+n+'!',tone:'bad',at:after};if(!boom&&!pop&&(g.mode==='storm'||n>=4))q.beats.push({s:'zap',seat:i,at:after+820,level:n})}
  if(i===0&&n>=2)q.buzz='heavy'
 })
 g.gone.forEach((x,i)=>{if(x&&!old.gone[i]){q.beats.push({s:g.mode==='team'?'safe':'bust',seat:i,at:after+200});q.pows.push({k:g.mode==='team'?'stars':'splash',seat:i,at:after+200});q.word={text:g.mode==='team'?'Finished!':'Out!',tone:g.mode==='team'?'good':'bad',at:after+200}}})
 if(g.winner!==null&&old.winner===null){const yours=g.winner===0||g.mode==='team'&&g.winner===2;q.beats.push({s:yours?'win':'safe',at:hit+60});say('glad',g.winner,hit+200);q.pows.push({k:'smoke',seat:-1,at:hit},{k:'stars',seat:g.winner,at:hit+120,big:1});q.beats.push({s:'whoosh',at:200},{s:'boom',at:hit},{s:'flap',at:hit+450,level:6},{s:'firework',at:hit+620,level:7});q.word={text:g.winner===0?'You win!':name(g,g.winner)+' wins!',tone:yours?'good':'cool',at:hit+60,cut:g.winner};q.buzz=yours?'success':undefined}
 else if(g.ask&&!old.ask)q.beats.push({s:'yours',at:after+150})
 else if(g.turn===0&&old.turn!==0)q.beats.push({s:'yours',at:after+220+blown})
 if(h.to===0&&!q.buzz)q.buzz='warn'
 else if(by===0&&played&&!q.buzz)q.buzz='good'
 // Nothing else is said over “Last card!” but a win
 if(call&&q.word?.cut===undefined)q.word=call
 return q
}

export function sevenCue(old:Seven,g:Seven):Cue{
 const q=none(),h=g.last;if(h===old.last&&g.done===old.done)return q
 const seat=g.seats[h.who],c=h.shell,say=(s:'glad'|'aww',i:number,at:number)=>{if(i>0)q.beats.push({s,seat:i,bot:i,at})}
 if(h!==old.last){
  if(h.what==='deal')q.beats.push({s:'shuffle'})
  else if(h.what==='safe'){q.beats.push({s:'safe',seat:h.who});q.pows.push({k:'stars',seat:h.who});say('glad',h.who,240);if(h.who===0){q.word={text:'Safe! +'+worth(seat),tone:'good'};q.buzz='success'}}
  else if(h.what==='tide'){q.beats.push({s:'tide',seat:h.to});q.pows.push({k:'ripple',seat:h.to??h.who,big:2.2,color:0xbdefff});q.word={text:'Low tide!',tone:'cool'}}
  else if(h.what==='waves'){q.beats.push({s:'wave',seat:h.to});for(let i=0;i<3;i++)q.pows.push({k:i?'ripple':'splash',seat:h.to??h.who,at:i*190,big:1+i*.7,color:0x8fdcff});q.word={text:'Three waves!',tone:'cool'}}
  else{
   q.beats.push({s:'flip',seat:h.who});q.pows.push({k:'throw',seat:h.who})
   if(h.what==='turn'||h.what==='seven')q.beats.push({s:'shell',seat:h.who,at:LAND,level:Math.max(0,seat.nums.length-1)})
   if(h.what==='turn'&&c?.k==='num')q.pows.push({k:'ripple',seat:h.who,at:LAND,big:.95,color:parseInt(SHELL_TINT[c.n].slice(1),16)})
   if(c?.k==='plus'||c?.k==='double'){q.beats.push({s:'ding',seat:h.who,at:LAND+90,level:c.k==='double'?7:3});q.pows.push({k:'stars',seat:h.who,at:LAND});q.word={text:c.k==='double'?'Double!':'+'+c.n+'!',tone:'good',at:LAND}}
   if(c?.k==='tide'||c?.k==='waves')q.beats.push({s:'alert',at:LAND})
   if(h.what==='ring'){q.beats.push({s:'saved',seat:h.to??h.who,at:LAND});q.pows.push({k:'stars',seat:h.to??h.who,at:LAND})}
   if(h.what==='bust'){q.beats.push({s:'whoosh',at:120},{s:'bust',seat:h.who,at:LEAP});q.pows.push({k:'splash',seat:h.who,at:LEAP,big:1});q.word={text:'Repeat!',tone:'bad',at:LAND+560};say('aww',h.who,LAND+420);if(h.who===0)q.buzz='miss'}
   if(h.what==='saved'){q.beats.push({s:'saved',seat:h.who,at:LAND});q.pows.push({k:'splash',seat:h.who,at:LAND},{k:'stars',seat:h.who,at:LAND+160});q.word={text:'Saved!',tone:'good',at:LAND};if(h.who===0)q.buzz='great'}
   if(h.what==='seven'){q.beats.push({s:'seven',seat:h.who,at:LAND+120});q.pows.push({k:'stars',seat:h.who,at:LAND+120,big:1});q.word={text:'Seven shells!',tone:'good',at:LAND+120,cut:h.who};q.buzz=h.who===0?'success':undefined}
  }
 }
 if(g.done==='round'&&old.done!=='round'&&h.what!=='seven')q.word={text:'Round '+g.round+' over!',tone:'banner',at:h.what==='bust'?LEAP+900:500}
 if(g.done==='game'&&old.done!=='game'){const best=g.seats.reduce((m,s,i)=>s.total>g.seats[m].total?i:m,0);q.beats.push({s:best===0?'win':'safe',at:900},{s:'flap',at:1200,level:6},{s:'firework',at:1400,level:7});q.pows.push({k:'stars',seat:best,at:900,big:1});q.word={text:best===0?'You win!':seatName(best)+' wins!',tone:'good',at:900,cut:best}}
 else if(!g.done&&g.turn===0&&old.turn!==0&&g.seats[0].state==='in')q.beats.push({s:'yours',at:LAND+260})
 return q
}

export function golfCue(old:Golf,g:Golf):Cue{
 const q=none(),who=old.turn,bot=who;if(g.n===old.n)return q
 if(g.hole!==old.hole){q.beats.push({s:'shuffle'},{s:'deal',at:560,level:12});return q}
 if(g.held&&!old.held){q.beats.push({s:g.held.open?'grab':'slide',seat:who});q.pows.push({k:'throw',seat:who});return q}
 const top=g.stack[g.stack.length-1]
 q.beats.push({s:'flip',seat:who},{s:'slap',at:LAND});q.pows.push({k:'throw',seat:who},{k:'slap',seat:-1,at:LAND,color:top?.hue?TINT[top.hue]:0xfff3dc})
 if(/cleared/.test(g.told)){q.beats.push({s:'saved',seat:who,at:LAND+80});q.pows.push({k:'stars',seat:who,at:LAND+80});q.word={text:'Column cleared!',tone:'good',at:LAND+80};if(who)q.beats.push({s:'glad',seat:who,bot,at:LAND+300});else q.buzz='great'}
 if(g.done){const all=g.done==='game'?g.totals:g.got,low=all.indexOf(Math.min(...all));q.beats.push({s:low===0?'win':'safe',at:LAND+350},...(g.done==='game'?[{s:'flap' as const,at:LAND+650,level:6},{s:'firework' as const,at:LAND+850,level:7}]:[]));q.pows.push({k:'stars',seat:low,at:LAND+350,big:g.done==='game'?1:0});q.word={text:low===0?(g.done==='game'?'You win!':'Lowest hole!'):seatName(low)+(g.done==='game'?' wins!':' was lowest'),tone:low===0?'good':'cool',at:LAND+350,cut:low}}
 else if(g.turn===0&&who!==0)q.beats.push({s:'yours',at:LAND+220})
 return q
}

export function mahjongCue(old:Mahjong,g:Mahjong):Cue{
 const q=none(),say=(s:'glad'|'aww',i:number,at:number)=>{if(i>0)q.beats.push({s,seat:SIDE[i],bot:BOTS[i],at})}
 if(g===old||g.n===old.n&&g.phase===old.phase&&g.told===old.told)return q
 if(g.hand!==old.hand){q.beats.push({s:'wash'});for(let i=0;i<12;i++)q.beats.push({s:i%2?'pick':'clack',at:900+i*58,seat:i%4,level:i});return q}
 if(g.win&&!old.win){const w=g.win.who;q.beats.push({s:'call-out',seat:SIDE[w],bot:BOTS[w],call:g.win.from===null?'tsumo':'ron'},{s:'kong',seat:SIDE[w],at:120},{s:w===0?'win':'safe',at:900},{s:g.win.from===null?'magic':'thunder',at:MAGIC_AT},{s:'roar',at:MAGIC_AT+(g.win.from===null?420:760)},{s:'firework',at:MAGIC_AT+2200,level:7},...(g.win.points>=30?[{s:'flap' as const,at:MAGIC_AT+1700,level:6}]:[]));q.pows.push({k:'ripple',seat:w,at:60,big:2.4,color:0xffe07a},{k:g.win.from===null?'tsumo':'ron',seat:w,at:MAGIC_AT,/* a hand worth a lot */big:g.win.points>=30?1:0});q.word={text:g.win.from===null?'Tsumo!':'Ron!',tone:w===0?'good':'cool'};if(w===0)q.buzz='success';else if(g.win.from!==null)say('aww',g.win.from,900);return q}
 if(g.phase==='done'&&old.phase!=='done'){q.beats.push({s:'tide'});return q}
 const blooms=(x:Mahjong)=>x.flowers.flat().length
 const sets=(x:Mahjong)=>x.melds.reduce((n,m)=>n+m.length,0),word=/\b(Pong|Chow|Kong)\b/.exec(g.told)?.[1]
 if(sets(g)>sets(old)||word==='Kong'&&g.turn===old.turn&&g.melds[g.turn].flatMap(m=>m.tiles).length>old.melds[g.turn].flatMap(m=>m.tiles).length){
  const i=g.turn;q.beats.push({s:word==='Kong'?'kong':'call',seat:SIDE[i],at:90},{s:'call-out',seat:SIDE[i],bot:BOTS[i],call:word==='Kong'?'kong':word==='Chow'?'chow':'pong'},...(word==='Kong'?[{s:'magic' as const,at:CALL_AT},{s:'quake' as const,at:CALL_AT+640}]:[{s:word==='Chow'?'swirl' as const:'thunder' as const,at:CALL_AT}]));q.pows.push({k:'throw',seat:i},{k:word==='Kong'?'kong':word==='Chow'?'chow':'pong',seat:i,at:CALL_AT});q.word={text:(word??'Pong')+'!',tone:i===0?'good':'cool'};q.buzz=i===0?'great':undefined;return q}
 if(blooms(g)>blooms(old)){const i=g.turn;q.beats.push({s:'pick',seat:SIDE[i]},{s:'bloom',seat:SIDE[i],at:420});q.pows.push({k:'flower',seat:i,at:420});q.word={text:tileName(g.flowers[i].at(-1)!)+'!',tone:i===0?'good':'cool',at:380};if(i===0)q.buzz='good';return q}
 const ponds=(x:Mahjong)=>x.ponds.reduce((n,p)=>n+p.length,0)
 if(ponds(g)>ponds(old)){const by=g.last?.by??old.turn;// Held up, and down with a clack
  q.beats.push({s:'whoosh',seat:SIDE[by]},{s:'clack',seat:SIDE[by],at:TOSS,level:by*2});q.pows.push({k:'throw',seat:by},{k:'slap',seat:by,at:TOSS});if(by===0)q.buzz='good'
  if(by===0&&waits(g.hands[0],g.melds[0].length).length&&(old.drawn===null||!waits(old.hands[0].filter(t=>t!==old.drawn),g.melds[0].length).length)){q.beats.push({s:'call-out',seat:0,bot:0,call:'ready',at:TOSS+200},{s:'magic',at:TOSS+120});q.pows.push({k:'ready',seat:0,at:TOSS+120});q.word={text:'One tile away!',tone:'good',at:TOSS+80};q.buzz='great'}}
 if(g.wall.length<old.wall.length&&(g.turn!==0||ponds(g)===ponds(old)))q.beats.push({s:'pick',seat:SIDE[g.turn]})
 if(g.turn===0&&g.phase==='let'&&old.phase==='draw')q.beats.push({s:'ding',level:0,at:120})
 if(canClaim(g,0)&&!canClaim(old,0)){q.beats.push({s:'alert',at:420});q.buzz='warn'}
 return q
}
/** What a friend says about it: a few words in a bubble by their name. Somebody who's nearly there says so, so you know. */
export function mahjongTalk(old:Mahjong,g:Mahjong):{seat:number;text:string}|null{
 if(old===g||old.hand!==g.hand)return null
 if(g.win&&!old.win){const {who,from}=g.win;return who===0?{seat:from||2,text:'Well played!'}:{seat:who,text:from===0?'Thank you!':'Hooray!'}}
 const f=g.flowers.findIndex((l,i)=>l.length>old.flowers[i].length);if(f>=0)return f?{seat:f,text:'How pretty!'}:{seat:2,text:'Lucky you!'}
 const m=g.melds.findIndex((l,i)=>l.length>old.melds[i].length);if(m===0){const from=g.melds[0].at(-1)!.from;return from?{seat:from,text:'You’re welcome!'}:null}
 const by=g.last&&g.last!==old.last?g.last.by:0;if(!by)return null
 const n=g.melds[by].length,before=old.drawn===null?[]:old.hands[by].filter(t=>t!==old.drawn)
 return waits(g.hands[by],n).length&&!waits(before,n).length?{seat:by,text:'One tile to go…'}:null
}
/** Where a mahjong seat sits, as places at a table of five (for left and right). */
const SIDE=[0,4,2,1]
export const HUE_TINTS=HUES.map(x=>TINT[x])

const GRUMBLE=['Hey!','Oh no!','Ouch!','Not again!','Oof!'],GLEE=['Hehe!','Take that!','Yes!','Ta-da!'],SORRY=['Sorry!','Oopsie!','Hehe, sorry!']
/** What a friend says out loud about it, if anything: whoever it happened to, or whoever did it to you. `n` counts up, so
 * they don't all say the same. */
export function chatter(c:Cue,n:number):{seat:number;text:string;sad:boolean;at:number}|null{
 const hurt=c.beats.find(b=>b.s==='aww'&&(b.seat??0)>0),glad=c.beats.find(b=>b.s==='glad'&&(b.seat??0)>0),you=c.pows.some(p=>p.seat===0&&(p.k==='bolt'||p.k==='shock'))
 if(hurt)return {seat:hurt.seat!,text:GRUMBLE[n%GRUMBLE.length],sad:true,at:hurt.at??0}
 if(you&&glad)return {seat:glad.seat!,text:SORRY[n%SORRY.length],sad:false,at:(glad.at??0)+900}
 return glad&&n%2===0?{seat:glad.seat!,text:GLEE[(n>>1)%GLEE.length],sad:false,at:glad.at??0}:null
}
