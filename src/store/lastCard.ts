import {ROBOTS} from './cardRobots'

/** KONO Last Card (components/LastCardGame draws it): match the card on the pile by color or by sign, and be the first with
 * none left. Down to one card, call "Last card!" before your next turn or pick up two.
 *
 * The same game comes in modes (MODES): each has its own deck and a few rules of its own, all in here. Golf is a game of
 * its own (store/cardGolf). Plain data in, plain data out; `rng` makes a game repeatable for the tests. */
export type Rng=()=>number
export type Mode='classic'|'party'|'team'|'pop'|'storm'|'wild'|'flip'|'cannon'|'grab'
export type Hue='coral'|'sun'|'leaf'|'wave'
export const HUES:Hue[]=['coral','sun','leaf','wave']
/** What's on a card. With no color of its own it's a Rainbow card, which fits on anything.
 * nap: the next is skipped; nap2: the next two; napall: everyone else. turn: the other way round. one…ten: pick up that many.
 * rainbow: pick a color. flip: everything turns over. until: pick up until the color comes. dump: all of your cards of the
 * color go too. swap: trade hands. target: +2 for anyone. roulette: the next names a color and turns cards until it comes.
 * back4: turn round and +4. fire: the cannon until it goes off. fireall: the cannon for everyone else. bubbles: a bubble
 * each until one bursts. point: everyone points at someone. link: two pick up together. heap: a pile of its own.
 * mate: straight to your partner. pair2: +2 for both of the other team. */
export type Face=number|'nap'|'nap2'|'napall'|'turn'|'one'|'two'|'four'|'five'|'six'|'ten'|'rainbow'|'flip'|'until'|'dump'|'swap'|'target'|'roulette'|'back4'|'fire'|'fireall'|'bubbles'|'point'|'link'|'heap'|'mate'|'pair2'|'grab1'|'grab2'
export type Side={hue:Hue|null;face:Face}
export type Card=Side&{id:number;/** Flip side: what's on the back, and whether it's the dark side that's up. */other?:Side;dark?:boolean;/** Teams: played, you and your partner trade a card. */pass?:boolean;/** Lantern Grab: playing it takes this lantern */lamp?:number}
/** Pop: numbers add up; a burst makes you pick up the sum and its own; `lucky` leaves you one card. */
export type Bubble=number|'burst1'|'burst2'|'lucky'
/** What a card needs to know before it goes down. */
export type Choice={hue?:Hue;to?:number;to2?:number;give?:number;/** Lantern Grab: which lanterns to take */lamps?:number[]}
export type Ask={kind:'point'|'give'|'roulette';who:number;by:number;left?:number}
export type Event={who:number;what:'deal'|'play'|'draw'|'pass'|'forgot'|'out'|'power';card?:Card;power?:PowerKind;to?:number;count?:number;n:number}
export type Last={mode:Mode;/** Which robot sits where (0 is you). */bots:number[];hands:Card[][];pile:Card[];stack:Card[];hue:Hue;turn:number;dir:1|-1
 drawn:Card|null;called:boolean[];/** Out of the game (Storm), or finished already (Teams) */gone:boolean[]
 winner:number|null;last:Event;/** What just happened, in words. */told:string
 /** Something someone has to answer before play goes on. Robots answer by themselves. */
 ask:Ask|null
 dark:boolean;owed:{n:number;min:number}|null;link:[number,number]|null;heap:Card[]|null
 bubbles:Bubble[];shown:Bubble[];/** Surprise boxes, when they're on */powers?:Powers|null;/** Lantern Grab: who holds each lantern (-1: nobody) */lamps?:number[]|null}
/** What each lantern keeps off whoever holds it, and its color. */
export const LAMPS:{name:string;hue:Hue;stops:Face;word:string}[]=[{name:'Coral Lantern',hue:'coral',stops:'one',word:'+1'},{name:'Wave Lantern',hue:'wave',stops:'two',word:'+2'},{name:'Leaf Lantern',hue:'leaf',stops:'four',word:'+4'},{name:'Sun Lantern',hue:'sun',stops:'nap',word:'Naps'}]
/** A surprise box: closed until whoever has it opens it, and then a power to use on a turn of theirs. */
export type PowerKind='tidy'|'umbrella'|'paint'|'gift'|'snow'|'again'
export type Box={id:number;kind:PowerKind;open:boolean}
export type Powers={boxes:Box[][];/** Cards played towards the next box */charge:number[];umbrella:boolean[];/** Someone who'll miss a turn */frozen:number|null;/** Whoever is up gets another go after this card */again:boolean;/** One power a turn */used:boolean;next:number}
export const CHARGE=3,BOXES=3
export const POWERS:Record<PowerKind,{name:string;does:string}>={
 tidy:{name:'Tidy Up',does:'Two of your cards go back under the pile.'},
 umbrella:{name:'Umbrella',does:'Keeps off the next time you’d have to pick up two or more.'},
 paint:{name:'Paint Pot',does:'Changes the color to the one you have most of.'},
 gift:{name:'Little Gift',does:'Gives one of your cards to whoever has the fewest.'},
 snow:{name:'Snowball',does:'The next player misses a turn.'},
 again:{name:'Encore',does:'After your card, you go again.'},
}
export const HAND=7,STORM_LIMIT=25
export type ModeInfo={id:Mode|'golf';emoji:string;name:string;how:string}
export const MODES:ModeInfo[]=[
 {id:'classic',emoji:'🃏',name:'Classic',how:'Match the color or the number, and be first to play every card.'},
 {id:'party',emoji:'🎉',name:'Party',how:'Everyone points at someone, two players get tied together, and a card just like the top one can jump in any time.'},
 {id:'team',emoji:'🤝',name:'Teams',how:'You and Dot against Bea and Moss. Pass cards to each other; you win when you’ve both played every card.'},
 {id:'pop',emoji:'🫧',name:'Bubble Pop',how:'Nothing fits? Turn over a bubble. The numbers add up until one bursts, and whoever burst it picks them all up.'},
 {id:'storm',emoji:'⛈️',name:'Storm',how:'No kindness here! +2 up to +10 pile onto each other, 7s swap hands, 0s pass them on, and 25 cards puts you out.'},
 {id:'wild',emoji:'🌈',name:'All Rainbows',how:'Every card fits, every time. Skip, swap and pick on each other to be first out.'},
 {id:'golf',emoji:'⛳',name:'Mini Golf',how:'Six cards face down. Swap in low ones and match a column to clear it. The lowest score after three holes wins.'},
 {id:'flip',emoji:'🌗',name:'Flip Side',how:'Cards have a day side and a much meaner night side. A Flip card turns the whole game over.'},
 {id:'cannon',emoji:'💥',name:'Card Cannon',how:'Nothing fits? Press the cannon. It may do nothing… or fire a whole pile of cards at you!'},
 {id:'grab',emoji:'🏮',name:'Lantern Grab',how:'Grab the four lanterns. Each keeps off +1, +2, +4 or Naps. Hold all four and only one of your cards stays!'},
]

const shuffle=<T>(list:T[],rng:Rng)=>{const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
type Count=[Face,number]
const NUM=(from:number,n:number):Count[]=>Array.from({length:10-from},(_,i)=>[from+i,n])
/** Each mode's deck: how many of each in every color, and the Rainbow cards. */
const DECK:Record<Mode,{each:Count[];rainbow:Count[]}>={
 classic:{each:[[0,1],...NUM(1,2),['nap',2],['turn',2],['two',2]],rainbow:[['rainbow',4],['four',4]]},
 party:{each:[[0,1],...NUM(1,2),['nap',2],['turn',2],['two',2]],rainbow:[['rainbow',4],['four',2],['point',6],['link',4],['heap',4]]},
 team:{each:[[0,1],...NUM(1,2),['nap',2],['turn',2],['two',2]],rainbow:[['rainbow',4],['mate',4],['pair2',4]]},
 pop:{each:[[0,1],...NUM(1,2),['nap',2],['turn',2],['two',2]],rainbow:[['rainbow',4],['four',3],['bubbles',3]]},
 storm:{each:[...NUM(0,2),['nap',3],['napall',2],['turn',4],['two',2],['four',2],['dump',3]],rainbow:[['back4',8],['six',4],['ten',4],['roulette',8]]},
 wild:{each:[],rainbow:[['rainbow',52],['turn',8],['nap',8],['nap2',8],['two',8],['four',8],['target',12],['swap',8]]},
 flip:{each:[...NUM(1,2),['one',2],['turn',2],['nap',2],['flip',2]],rainbow:[['rainbow',4],['two',4]]},
 cannon:{each:[...NUM(1,2),['nap',2],['turn',2],['two',2],['dump',1],['swap',1]],rainbow:[['rainbow',4],['fire',2],['fireall',2]]},
 grab:{each:[[0,1],...NUM(1,2),['nap',2],['turn',1],['one',2],['two',1],['grab2',1]],rainbow:[['rainbow',4],['four',4],['grab1',4]]},
}
const NIGHT:{each:Count[];rainbow:Count[]}={each:[...NUM(1,2),['five',2],['turn',2],['napall',2],['flip',2]],rainbow:[['rainbow',4],['until',4]]}
const sides=({each,rainbow}:{each:Count[];rainbow:Count[]}):Side[]=>[...HUES.flatMap(hue=>each.flatMap(([face,n])=>Array.from({length:n},()=>({hue,face})))),...rainbow.flatMap(([face,n])=>Array.from({length:n},()=>({hue:null,face})))]
export function cards(mode:Mode='classic',rng:Rng=()=>.5):Card[]{
 const all:Card[]=sides(DECK[mode]).map((s,id)=>({...s,id}))
 // Teams: one each of 1 to 5 in every color has the passing sign.
 if(mode==='team'){const seen=new Set<string>();for(const c of all)if(typeof c.face==='number'&&c.face>=1&&c.face<=5&&!seen.has(c.hue+''+c.face)){seen.add(c.hue+''+c.face);c.pass=true}}
 // Lantern Grab: in each color, the numbers 1 to 8 carry a lantern's sign once.
 if(mode==='grab'){const seen=new Set<string>();for(const c of all)if(typeof c.face==='number'&&c.face>=1&&c.face<=8&&!seen.has(c.hue+''+c.face)){seen.add(c.hue+''+c.face);c.lamp=(c.face+HUES.indexOf(c.hue!))%4}}
 if(mode==='flip'){const night=shuffle(sides(NIGHT),rng);all.forEach((c,i)=>{c.other=night[i];c.dark=false})}
 return all
}
const BUBBLES:Bubble[]=[0,1,1,2,2,3,4,'burst1','burst1','burst2','burst2','lucky']

const fill=(g:Last,who:number,rng:Rng)=>{const p=g.powers!,all=(Object.keys(POWERS) as PowerKind[]).filter(k=>k!=='paint'||g.mode!=='wild');if(p.boxes[who].length<BOXES)p.boxes[who].push({id:p.next++,kind:all[Math.floor(rng()*all.length)],open:false})}
/** `boxes`: everyone starts with a closed surprise box, and every few cards they play bring another. */
export function newLast(mode:Mode,rng:Rng,boxes=false):Last{
 const bots=mode==='team'?[0,1,3,4]:[0,1,2,3,4],deck=shuffle(cards(mode,rng),rng),hands=bots.map(()=>deck.splice(0,HAND))
 // The pile starts on a plain number (or a plain Rainbow when there are no others).
 const at=Math.max(0,deck.findIndex(c=>mode==='wild'?c.face==='rainbow':typeof c.face==='number'&&!c.pass&&c.lamp===undefined&&(mode!=='storm'||c.face!==0&&c.face!==7))),first=deck.splice(at,1)[0],none=hands.map(()=>false)
 const g:Last={mode,bots,hands,pile:deck,stack:[first],hue:first.hue??'coral',turn:0,dir:1,drawn:null,called:none,gone:[...none],winner:null,last:{who:0,what:'deal',card:first,n:0},told:mode==='wild'?'Everything fits. Play any card!':'Match the color or the number.',ask:null,dark:false,owed:null,link:null,heap:null,bubbles:mode==='pop'?shuffle(BUBBLES,rng):[],shown:[]}
 if(boxes){g.powers={boxes:hands.map(()=>[]),charge:hands.map(()=>0),umbrella:hands.map(()=>false),frozen:null,again:false,used:false,next:1};hands.forEach((_,i)=>fill(g,i,rng))}
 if(mode==='grab')g.lamps=[-1,-1,-1,-1]
 if(mode==='team'){g.ask={kind:'give',who:0,by:0};g.told='Before you start, pass a card to '+name(g,2)+'.'}
 return g
}
export const top=(g:Last)=>g.stack[g.stack.length-1]
export const partner=(g:Last,who:number)=>g.mode==='team'?(who+2)%4:-1
export const name=(g:Last,i:number)=>i===0?'You':ROBOTS[g.bots[i]-1].name
/** "You play" or "Beep plays". */
const does=(g:Last,i:number,you:string,they:string)=>name(g,i)+' '+(i===0?you:they)
const names=(g:Last,i:number)=>i===0?'you':name(g,i)
const many=(n:number)=>n===1?'a card':n+' cards'
/** How much a pick-up card is worth in Storm, where they can be piled up. */
export const worth=(f:Face)=>f==='two'?2:f==='four'||f==='back4'?4:f==='six'?6:f==='ten'?10:0
export function fits(g:Last,c:Card):boolean{
 if(g.owed)return worth(c.face)>=g.owed.min
 const on=g.heap?g.heap[g.heap.length-1]:top(g),hue=g.heap?on.hue:g.hue
 if(c.hue===null||g.mode==='wild')return true
 return c.hue===hue||c.face===on.face
}
/** What whoever is up can put down now (only the card just drawn, right after drawing). */
export const playable=(g:Last)=>g.winner!==null||g.ask?[]:g.drawn?[g.drawn]:g.hands[g.turn].filter(c=>fits(g,c))
/** Party: a number card just like the one on top can be played by anyone, any time. */
export const jumpers=(g:Last,who:number)=>g.mode==='party'&&g.winner===null&&!g.ask&&!g.heap&&!g.drawn&&g.turn!==who?g.hands[who].filter(c=>typeof c.face==='number'&&c.hue===top(g).hue&&c.face===top(g).face):[]
/** What you have to choose before this card goes down. */
export function needs(g:Last,c:Card):{hue:boolean;to:boolean;pair:boolean;/** How many lanterns there are to choose (0 when there's no choice) */lamps:number}{
 if(g.heap)return {hue:false,to:false,pair:false,lamps:0}
 const free=g.lamps&&g.hands[g.turn].length>1?g.lamps.filter(x=>x!==g.turn).length:0
 return {hue:c.hue===null&&g.mode!=='wild'&&c.face!=='roulette'&&c.face!=='heap',to:c.face==='swap'||c.face==='target'||c.face==='point'||(g.mode==='storm'&&c.face===7),pair:c.face==='link',lamps:c.face==='grab1'&&free>1?1:c.face==='grab2'&&free>2?2:0}
}
/** Who can be chosen: anyone else still playing. */
export const others=(g:Last,who:number)=>g.hands.flatMap((_,i)=>i!==who&&!g.gone[i]?[i]:[])
/** Points for going out: what everyone else is left holding. */
export const cardPoints=(c:Card)=>typeof c.face==='number'?c.face:c.hue?20:50
export const points=(g:Last,who:number)=>g.hands.reduce((n,h,i)=>i===who||i===partner(g,who)?n:n+h.reduce((a,c)=>a+cardPoints(c),0),0)
/** The next one still in, `by` places on. */
function step(g:Last,from:number,by=1){const n=g.hands.length;let at=from;for(let i=0;i<by;i++){let guard=0;do at=((at+g.dir)%n+n)%n;while(g.gone[at]&&++guard<=n)}return at}
export const nextUp=(g:Last)=>step(g,g.turn)

const copy=(g:Last):Last=>({...g,hands:g.hands.map(h=>[...h]),pile:[...g.pile],stack:[...g.stack],called:[...g.called],gone:[...g.gone],heap:g.heap&&[...g.heap],bubbles:[...g.bubbles],shown:[...g.shown],lamps:g.lamps&&[...g.lamps],powers:g.powers&&{...g.powers,boxes:g.powers.boxes.map(b=>b.map(x=>({...x}))),charge:[...g.powers.charge],umbrella:[...g.powers.umbrella]}})
const also=(g:Last,s:string)=>{g.told+=(g.told?' ':'')+s}
function take(g:Last,rng:Rng):Card|undefined{
 if(!g.pile.length){const keep=g.stack.pop()!;g.pile=shuffle(g.stack,rng);g.stack=[keep]}
 return g.pile.pop()
}
/** An Umbrella keeps off one pick-up of two or more, and is gone. */
function dry(g:Last,who:number){
 if(!g.powers?.umbrella[who])return false
 g.powers.umbrella[who]=false;also(g,(who===0?'Your':name(g,who)+'’s')+' umbrella keeps the cards off! ☂️');return true
}
/** Cards into a hand. Party: whoever is tied to them picks up as many. Storm: 25 is too many. */
function pickUp(g:Last,who:number,count:number,rng:Rng,tied=true):Card[]{
 const got:Card[]=[];if(count>1&&dry(g,who))return got
 for(let i=0;i<count;i++){const c=take(g,rng);if(!c)break;got.push(c);g.hands[who].push(c)}
 if(got.length)g.called[who]=false
 if(tied&&got.length&&g.link?.includes(who)){const pal=g.link[0]===who?g.link[1]:g.link[0];if(!g.gone[pal]){pickUp(g,pal,got.length,rng,false);also(g,does(g,pal,'are','is')+' tied to '+names(g,who)+', so '+(pal===0?'you pick':'picks')+' up '+many(got.length)+' too.')}}
 if(g.mode==='storm'&&!g.gone[who]&&g.hands[who].length>=STORM_LIMIT)drop(g,who)
 return got
}
/** Out of a Storm: too many cards. They go under the pile. */
function drop(g:Last,who:number){
 g.gone[who]=true;g.pile.unshift(...g.hands[who]);g.hands[who]=[]
 also(g,does(g,who,'have','has')+' '+STORM_LIMIT+' cards. The storm wins, and '+(who===0?'you’re':'they’re')+' out!')
 const left=others(g,-1);if(left.length===1)g.winner=left[0];else if(who===0)g.winner=left.sort((a,b)=>g.hands[a].length-g.hands[b].length)[0]
}
/** Pop: turns bubbles over, up to `count`, stopping when one bursts. */
function turnBubbles(g:Last,who:number,count:number,rng:Rng):boolean{
 for(let i=0;i<count;i++){
  const b=g.bubbles.pop()!;g.shown.push(b)
  if(typeof b==='number')continue
  if(b==='lucky'){
   // Down to one card, which is already called; the rest go under the pile.
   const hand=g.hands[who];if(hand.length>1){g.pile.unshift(...hand.splice(1));g.called[who]=true}
   also(g,'Lucky bubble! '+does(g,who,'keep','keeps')+' just one card.')
  }else{const sum=g.shown.reduce<number>((n,x)=>n+(typeof x==='number'?x:0),0)+(b==='burst1'?1:2);const n=pickUp(g,who,sum,rng).length;g.last.count=n;if(n||!g.powers)also(g,'POP! '+does(g,who,'pick','picks')+' up '+many(n)+'.')}
  g.bubbles=shuffle([...g.bubbles,...g.shown],rng);g.shown=[];return true
 }
 also(g,does(g,who,'turn','turns')+' over '+(count===1?'a bubble':count+' bubbles')+': '+g.shown.slice(-count).join(', ')+'. No pop!')
 return false
}
/** Card Cannon: a press may do nothing, or fire a few cards, or a lot. */
export const blast=(rng:Rng)=>rng()<.55?0:1+Math.floor(rng()*rng()*8)
function press(g:Last,who:number,times:number,rng:Rng,until=false){
 let n=0,shots=0;do{n+=blast(rng);shots++}while(until?n===0&&shots<40:shots<times)
 const was=g.powers?.umbrella[who],got=pickUp(g,who,n,rng).length;g.last.count=(g.last.count??0)+got;if(was&&!g.powers?.umbrella[who])return
 also(g,got?'BOOM! '+does(g,who,'get','gets')+' '+many(got)+'.':'Click… '+does(g,who,'get','gets')+' nothing.')
}
/** The mode's own way of making someone pick up `n`. */
function penalty(g:Last,who:number,n:number,rng:Rng){
 g.last.to=who
 if(g.mode==='pop')turnBubbles(g,who,n,rng)
 else if(g.mode==='cannon')press(g,who,n,rng)
 else{const got=pickUp(g,who,n,rng).length;g.last.count=got;if(got||!g.powers)also(g,does(g,who,'pick','picks')+' up '+many(got)+'.')}
}
/** Passes the turn. Whoever is up next with one card they never called picks up two first. */
function pass(g:Last,to:number,rng:Rng):Last{
 g.drawn=null;if(g.winner!==null)return g
 if(g.gone[to])to=step(g,to)
 if(g.powers){const p=g.powers;p.used=p.again=false;if(p.frozen===to){p.frozen=null;also(g,does(g,to,'are','is')+' snowed in and '+(to===0?'miss':'misses')+' a turn. ❄️');to=step(g,to)}}
 g.turn=to
 if(g.hands[to].length===1&&!g.called[to]&&!g.owed&&!g.heap){const card=g.last.card;g.last={who:to,what:'forgot',n:g.last.n,card};also(g,does(g,to,'didn’t call “Last card!”','forgot to call “Last card!”')+'.');penalty(g,to,2,rng);g.called[to]=g.hands[to].length===1;if(g.gone[to]&&g.winner===null)g.turn=step(g,to)}
 return g
}
const tradeHands=(g:Last,a:number,b:number)=>{[g.hands[a],g.hands[b]]=[g.hands[b],g.hands[a]];[g.called[a],g.called[b]]=[false,false];also(g,does(g,a,'swap','swaps')+' hands with '+names(g,b)+'.')}
/** Teams: a card each way. */
function trade(g:Last,who:number,mine:Card,rng:Rng){
 const pal=partner(g,who),their=g.hands[pal],back=their[Math.floor(rng()*their.length)]
 g.hands[who]=g.hands[who].filter(c=>c!==mine);if(back)g.hands[pal]=their.filter(c=>c!==back);g.hands[pal].push(mine);if(back)g.hands[who].push(back)
}
function points2(g:Last,by:number,yours:number|undefined,rng:Rng){
 const from=others(g,-1),at=from.map(i=>i===0&&yours!==undefined?yours:(()=>{const o=others(g,i),far=o.filter(x=>x!==0),l=far.length&&rng()<.7?far:o;return l[Math.floor(rng()*l.length)]})())
 for(const i of from){const n=at.filter(x=>x===i).length;if(n){const got=pickUp(g,i,n,rng).length;if(i===0)g.last.count=got;also(g,n+(n===1?' points':' point')+' at '+names(g,i)+'.')}}
 void by
}

/** Lantern Grab: takes a lantern, whoever has it: the card's own, or `n` of any (the ones nobody holds last). All four at once
 * send every card but one under the pile, and the lanterns go back to the middle. */
function grabLamps(g:Last,who:number,own:number|null,n:number,rng:Rng,wanted:number[]=[]){
 const l=g.lamps!,free=own!==null?(l[own]===who?[]:[own]):[0,1,2,3].filter(k=>l[k]!==who).sort((a,b)=>Number(wanted.includes(b))-Number(wanted.includes(a))||Number(l[a]<0)-Number(l[b]<0)||rng()-.5).slice(0,n)
 if(!free.length){also(g,does(g,who,'already have','already has')+(own!==null?' that lantern.':' them all.'));return}
 for(const k of free){const from=l[k];l[k]=who;also(g,does(g,who,'grab','grabs')+' the '+LAMPS[k].name+(from<0?'':' from '+names(g,from))+'!')}
 if(l.every(x=>x===who)){const hand=g.hands[who],keep=hand.splice(Math.floor(rng()*hand.length),1)[0];g.pile.unshift(...hand);g.hands[who]=[keep];g.called[who]=who!==0;g.lamps=[-1,-1,-1,-1];also(g,'All four lanterns! Only one of '+(who===0?'your':'their')+' cards stays.')}
}
/** Puts a card down. `pick` holds what the card needed to know (see `needs`). */
export function play(old:Last,id:number,pick:Choice,rng:Rng,who=old.turn):Last{
 const jump=who!==old.turn,card=(jump?jumpers(old,who):playable(old)).find(c=>c.id===id);if(!card)return old
 const g=copy(old),hue=pick.hue??g.hue,f=card.face
 g.hands[who]=g.hands[who].filter(c=>c.id!==id);g.drawn=null;if(jump)g.turn=who
 g.last={who,what:'play',card,n:g.last.n+1}
 if(g.powers&&++g.powers.charge[who]>=CHARGE){g.powers.charge[who]=0;fill(g,who,rng)}
 // On the heap nothing does anything: it only has to match.
 if(g.heap){g.heap.push(card);g.told=does(g,who,'add','adds')+' to the heap ('+g.heap.length+').';if(!card.hue)g.heap[g.heap.length-1]={...card,hue:g.heap[g.heap.length-2].hue};if(!g.hands[who].length)return finish(g,who,rng);return pass(g,step(g,who),rng)}
 g.stack.push(card);g.hue=card.hue??hue
 g.told=does(g,who,jump?'jump in with':'played',jump?'jumps in with':'played')+' '+cardName(card)+(needs(old,card).hue?' and chose '+hueName(g.hue,g.dark):'')+'.'
 if(f==='dump'){const same=g.hands[who].filter(c=>c.hue===card.hue);g.hands[who]=g.hands[who].filter(c=>c.hue!==card.hue);g.stack.splice(-1,0,...same);if(same.length)also(g,many(same.length)[0].toUpperCase()+many(same.length).slice(1)+' of the same color '+(same.length===1?'goes':'go')+' with it!')}
 if(!g.hands[who].length){const over=finish(g,who,rng);if(over.winner!==null)return over}
 const next=step(g,who),to=pick.to!==undefined&&others(g,who).includes(pick.to)?pick.to:others(g,who)[0]
 let up=next
 const lit=(stops:Face)=>{const k=LAMPS.findIndex(l=>l.stops===stops);if(!g.lamps||g.lamps[k]!==next)return false;g.last.to=next;also(g,(next===0?'Your':name(g,next)+'’s')+' '+LAMPS[k].name+' keeps it off!');return true}
 if(g.lamps&&(card.lamp!==undefined||f==='grab1'||f==='grab2')&&g.hands[who].length)grabLamps(g,who,card.lamp!==undefined?card.lamp:null,f==='grab2'?2:1,rng,pick.lamps)
 if(typeof f==='number'){
  if(g.mode==='storm'&&f===7&&g.hands[who].length)tradeHands(g,who,to)
  if(g.mode==='storm'&&f===0){const now=[...g.hands];for(const i of others(g,-1)){g.hands[step(g,i)]=now[i];g.called[i]=false}also(g,'Everyone passes their hand on.')}
  if(card.pass&&g.hands[who].length&&g.hands[partner(g,who)].length){
   if(who===0||partner(g,who)===0){g.ask={kind:'give',who:0,by:who};also(g,'Pick a card to trade with '+name(g,2)+'.')}
   else{trade(g,who,g.hands[who][Math.floor(rng()*g.hands[who].length)],rng);also(g,'The other team trades a card.')}
  }
 }
 else if((f==='nap'||f==='one'||f==='two'||f==='four')&&lit(f))up=next
 else if(f==='nap'){g.last.to=next;up=step(g,who,2);also(g,does(g,next,'nap','naps')+' this turn.')}
 else if(f==='nap2'){g.last.to=next;const two=step(g,who,2);up=step(g,who,3);also(g,'Two nap: '+names(g,next)+' and '+names(g,two)+'.')}
 else if(f==='napall'){up=who;also(g,'Everyone else naps, so it’s '+(who===0?'your':name(g,who)+'’s')+' turn again.')}
 else if(f==='turn'){g.dir=g.dir===1?-1:1;up=others(g,-1).length===2?who:step(g,who);also(g,'Play goes the other way.')}
 else if(g.mode==='storm'&&worth(f)){if(f==='back4'){g.dir=g.dir===1?-1:1;up=step(g,who)}g.owed={n:(g.owed?.n??0)+worth(f),min:worth(f)};also(g,does(g,up,'can add to it or pick up','can add to it or picks up')+' '+g.owed.n+'.')}
 else if(f==='one'||f==='two'||f==='four'||f==='five'){penalty(g,next,f==='one'?1:f==='two'?2:f==='four'?4:5,rng);up=step(g,next)}
 else if(f==='until'){let n=0;if(dry(g,next))return pass(g,step(g,next),rng);while(n<60){const c=take(g,rng);if(!c)break;g.hands[next].push(c);n++;if(c.hue===g.hue)break}g.called[next]=false;g.last.to=next;g.last.count=n;also(g,does(g,next,'pick','picks')+' up until there’s '+hueName(g.hue,g.dark)+': '+many(n)+'.');up=step(g,next)}
 else if(f==='flip')turnOver(g,rng)
 else if(f==='swap')tradeHands(g,who,to)
 else if(f==='target')penalty(g,to,2,rng)
 else if(f==='fire'){g.last.to=next;press(g,next,1,rng,true);up=step(g,next)}
 else if(f==='fireall'){for(const i of others(g,who))press(g,i,1,rng)}
 else if(f==='bubbles'){let i=who;for(let k=0;k<40;k++){i=step(g,i);if(turnBubbles(g,i,1,rng))break}}
 else if(f==='mate'){const pal=partner(g,who);if(g.gone[pal])up=next;else if(g.hands[pal].some(c=>fits(g,c)))up=pal;else{pickUp(g,who,2,rng);g.gone[who]=g.gone[who]&&!g.hands[who].length;also(g,name(g,pal)+(pal===0?' have':' has')+' nothing that fits, so '+names(g,who)+' '+(who===0?'pick':'picks')+' up 2.');up=step(g,pal)}}
 else if(f==='pair2'){const foe=who%2?0:1;for(const i of [foe,foe+2]){pickUp(g,i,2,rng);g.gone[i]=g.gone[i]&&!g.hands[i].length}g.last.to=next;g.last.count=2;also(g,'Both of the other team pick up 2.');up=step(g,next)}
 else if(f==='link'){const a=to,b=pick.to2!==undefined&&pick.to2!==a&&!g.gone[pick.to2]?pick.to2:others(g,a)[0];g.link=[a,b];also(g,does(g,a,'and','and')+' '+names(g,b)+' are tied together: when one picks up, so does the other.')}
 else if(f==='heap'){let c=take(g,rng);const heap:Card[]=[];while(c){heap.push(c);if(c.hue)break;c=take(g,rng)}if(c)g.heap=heap;else g.pile.push(...heap);also(g,'Add a matching card to the heap, or take it all!')}
 else if(f==='roulette'){
  if(next===0){g.ask={kind:'roulette',who:0,by:who};also(g,'Name a color. You pick up cards until it comes!');g.turn=next;return g}
  spin(g,next,HUES[Math.floor(rng()*4)],rng);up=step(g,next)
 }
 else if(f==='point'){
  if(g.link){g.link=null;also(g,'Nobody is tied together any more.')}
  if(who!==0&&!g.gone[0]){g.ask={kind:'point',who:0,by:who};also(g,'3, 2, 1… who do you point at?');return g}
  points2(g,who,who===0?to:undefined,rng)
 }
 if(g.ask)return g
 if(g.powers?.again&&!g.owed&&up!==who&&!g.gone[who]){also(g,'Encore! '+does(g,who,'go','goes')+' again.');up=who}
 return pass(g,up,rng)
}
function finish(g:Last,who:number,rng:Rng):Last{
 if(g.mode==='team'&&g.hands[partner(g,who)].length){g.gone[who]=true;also(g,does(g,who,'are','is')+' out of cards! '+(who===0?'Now '+name(g,2)+' has to finish.':partner(g,who)===0?'Now it’s up to you.':'')); return g}
 g.winner=who;g.last={...g.last,what:'out'};g.drawn=null;also(g,g.mode==='team'?(who%2?'The other team wins!':'You and '+name(g,2)+' win!'):who===0?'That was your last card!':'That was their last card!');void rng
 return g
}
/** Flip side: every card in the game turns over, and the top one shows its other side. */
function turnOver(g:Last,rng:Rng){
 const over=(c:Card):Card=>({id:c.id,hue:c.other!.hue,face:c.other!.face,other:{hue:c.hue,face:c.face},dark:!c.dark})
 g.hands=g.hands.map(h=>h.map(over));g.pile=g.pile.map(over);g.stack=g.stack.map(over);g.dark=!g.dark;g.hue=top(g).hue??HUES[Math.floor(rng()*4)]
 also(g,g.dark?'Everything flips to the night side! Now it’s '+hueName(g.hue,true)+'.':'Everything flips back to the day side. Now it’s '+hueName(g.hue,false)+'.')
}
function spin(g:Last,who:number,hue:Hue,rng:Rng){
 let n=0;if(dry(g,who)){g.hue=hue;return}while(n<60){const c=take(g,rng);if(!c)break;g.hands[who].push(c);n++;if(c.hue===hue)break}
 g.hue=hue;g.called[who]=false;g.last.to=who;g.last.count=n;also(g,does(g,who,'said','said')+' '+hueName(hue,false)+' and '+(who===0?'pick':'picks')+' up '+many(n)+'.');if(g.hands[who].length>=STORM_LIMIT)drop(g,who)
}
/** Answers what the game asked you: who to point at, which card to pass, which color to name. */
export function answer(old:Last,pick:Choice,rng:Rng):Last{
 const a=old.ask;if(!a)return old
 const g=copy(old);g.ask=null;g.last={...g.last,n:g.last.n+1,to:undefined,count:undefined}
 if(a.kind==='give'){
  const card=g.hands[0].find(c=>c.id===pick.give);if(!card)return old
  // At the start the other two trade as well.
  const start=a.by===0&&g.stack.length===1&&g.last.what==='deal';trade(g,0,card,rng);if(start)trade(g,1,g.hands[1][Math.floor(rng()*g.hands[1].length)],rng)
  g.told='You and '+name(g,2)+' traded a card.'+(start?' You start!':'')
  return start?g:pass(g,step(g,a.by),rng)
 }
 if(a.kind==='roulette'){if(!pick.hue)return old;g.told='';spin(g,0,pick.hue,rng);return pass(g,step(g,0),rng)}
 if(pick.to===undefined||!others(g,0).includes(pick.to))return old
 g.told='';points2(g,a.by,pick.to,rng);return pass(g,step(g,a.by),rng)
}
/** Picks up instead of playing: a card, or whatever the mode has for it. */
export function draw(old:Last,rng:Rng):Last{
 if(old.winner!==null||old.drawn||old.ask)return old
 const g=copy(old),who=g.turn;g.last={who,what:'draw',n:g.last.n+1};g.told=''
 if(g.heap){const n=g.heap.length;g.hue=g.heap[n-1].hue??g.hue;g.hands[who].push(...g.heap.map(c=>sides0(c)));g.heap=null;g.called[who]=false;g.last.count=n;g.told=does(g,who,'take','takes')+' the whole heap: '+many(n)+'.';return pass(g,step(g,who),rng)}
 if(g.owed){const n=g.owed.n;g.owed=null;const was=g.powers?.umbrella[who],got=pickUp(g,who,n,rng).length;g.last.count=n;if(!was)g.told=does(g,who,'pick','picks')+' up '+many(got||n)+'. '+g.told;return pass(g,step(g,who),rng)}
 if(g.mode==='pop'){turnBubbles(g,who,1,rng);return pass(g,step(g,who),rng)}
 if(g.mode==='cannon'){press(g,who,1,rng);return pass(g,step(g,who),rng)}
 let card:Card|undefined,n=0
 // Storm: until something fits.
 do{card=pickUp(g,who,1,rng)[0];if(card)n++}while(g.mode==='storm'&&card&&!fits(g,card)&&!g.gone[who]&&n<40)
 g.last.count=n;g.told=does(g,who,'picked','picked')+' up '+many(n)+'. '+g.told
 if(card&&!g.gone[who]&&fits(g,card)){g.drawn=card;return g}
 return pass(g,step(g,who),rng)
}
/** A Rainbow card on the heap borrowed a color; in the hand it's itself again. */
const RAINBOW=new Set<Face>(['rainbow','four','point','link','heap'])
const sides0=(c:Card):Card=>RAINBOW.has(c.face)?{...c,hue:null}:c
/** Keeps the card just drawn (not in Storm, where it has to go down). */
export function keep(old:Last,rng:Rng):Last{
 if(!old.drawn||old.mode==='storm')return old
 const g=copy(old),who=g.turn;g.last={who,what:'pass',n:g.last.n+1};g.told=does(g,who,'keep','keeps')+' it.'
 return pass(g,step(g,who),rng)
}
/** "Last card!": any time from two cards down. */
export const canCall=(g:Last,who:number)=>g.winner===null&&!g.gone[who]&&!g.called[who]&&(g.hands[who].length===1||(g.hands[who].length===2&&g.turn===who))
export function call(old:Last,who:number):Last{
 if(!canCall(old,who))return old
 const g=copy(old);g.called[who]=true;return g
}
/** Opens a closed box: what's inside is kept until it's used. */
export function openBox(old:Last,who:number,id:number):Last{
 const box=old.powers?.boxes[who].find(b=>b.id===id);if(!box||box.open||old.winner!==null)return old
 const g=copy(old);g.powers!.boxes[who].find(b=>b.id===id)!.open=true;return g
}
/** Whoever is nearest to going out, not counting a partner. */
const fewest=(g:Last,who:number):number|undefined=>others(g,who).filter(i=>i!==partner(g,who)&&g.hands[i].length).sort((a,b)=>g.hands[a].length-g.hands[b].length)[0]
/** Whether a power can be used now: on your own turn, one a turn, before you play or pick up. */
export function canUse(g:Last,who:number,kind:PowerKind):boolean{
 const p=g.powers;if(!p||p.used||g.winner!==null||g.ask||g.drawn||g.turn!==who||g.gone[who])return false
 return kind==='paint'?!g.heap&&!g.owed:kind==='tidy'||kind==='gift'?g.hands[who].length>1&&(kind==='tidy'||fewest(g,who)!==undefined):kind==='umbrella'?!p.umbrella[who]:kind==='snow'?p.frozen===null:!p.again
}
/** Uses an opened power. It's still that player's turn afterwards. */
export function spendPower(old:Last,who:number,id:number,rng:Rng):Last{
 const box=old.powers?.boxes[who].find(b=>b.id===id);if(!box?.open||!canUse(old,who,box.kind))return old
 const g=copy(old),p=g.powers!,k=box.kind,hand=g.hands[who],some=()=>hand.splice(Math.floor(rng()*hand.length),1)[0]
 p.boxes[who]=p.boxes[who].filter(b=>b.id!==id);p.used=true;g.last={who,what:'power',power:k,n:g.last.n+1};g.told=does(g,who,'use','uses')+' '+POWERS[k].name+'!'
 if(k==='tidy'){const n=Math.min(2,hand.length-1);for(let i=0;i<n;i++)g.pile.unshift(some());also(g,many(n)[0].toUpperCase()+many(n).slice(1)+(n===1?' goes':' go')+' back under the pile.')}
 else if(k==='umbrella'){p.umbrella[who]=true;also(g,'The next big pick-up stays off '+names(g,who)+'.')}
 else if(k==='paint'){const count=(h:Hue)=>hand.filter(c=>c.hue===h).length;g.hue=HUES.filter(h=>h!==g.hue).sort((a,b)=>count(b)-count(a))[0];also(g,'Now it’s '+hueName(g.hue,g.dark)+'.')}
 else if(k==='gift'){const to=fewest(g,who)!;g.hands[to].push(some());g.called[to]=false;g.last.to=to;also(g,'A card goes to '+names(g,to)+'.')}
 else if(k==='snow'){const to=step(g,who);p.frozen=to;g.last.to=to;also(g,does(g,to,'will miss','will miss')+' a turn.')}
 else{p.again=true;also(g,does(g,who,'go','goes')+' again after this card.')}
 if(who!==0&&hand.length===1)g.called[who]=true
 return g
}

/** An easy robot's move: any plain card that fits before a special one, one time in six it picks up although it needn't,
 * it picks colors and people without thinking (and you less often than the others), and it never forgets its last card. */
export function robotPlay(old:Last,rng:Rng):Last{
 const who=old.turn,any=<T,>(l:T[])=>l[Math.floor(rng()*l.length)]
 const box=old.powers?.boxes[who].find(b=>canUse(old,who,b.kind));if(box&&rng()<.22)return spendPower(openBox(old,who,box.id),who,box.id,rng)
 const g=old.hands[who].length<=2&&!old.called[who]?call(old,who):old,can=playable(g)
 if(!can.length||(!g.drawn&&!g.owed&&!g.heap&&g.mode!=='wild'&&g.mode!=='team'&&rng()<1/6))return draw(g,rng)
 const plain=can.filter(c=>typeof c.face==='number'||c.face==='rainbow'),card=any(plain.length&&rng()<.85?plain:can)
 const foes=others(g,who).filter(i=>i!==partner(g,who)),far=foes.filter(i=>i!==0),to=any(far.length&&rng()<.72?far:foes)
 return play(g,card.id,{hue:any(HUES),to,to2:any(others(g,to))},rng)
}

const HUE_NAME:Record<Hue,string>={coral:'Coral',sun:'Sun',leaf:'Leaf',wave:'Wave'},NIGHT_NAME:Record<Hue,string>={coral:'Rose',sun:'Ember',leaf:'Lagoon',wave:'Violet'}
export const hueName=(h:Hue,dark=false)=>(dark?NIGHT_NAME:HUE_NAME)[h]
const FACE_NAME:Record<Exclude<Face,number>,string>={nap:'Nap',nap2:'Double Nap',napall:'Nap for all',turn:'U-turn',one:'+1',two:'+2',four:'+4',five:'+5',six:'+6',ten:'+10',rainbow:'Rainbow',flip:'Flip',until:'Color Hunt',dump:'Clear-out',swap:'Swap Hands',target:'Pick on +2',roulette:'Color Wheel',back4:'U-turn +4',fire:'Fire!',fireall:'Fire at all',bubbles:'Bubbles for all',point:'Point',grab1:'Grab one',grab2:'Grab two',link:'Tied Together',heap:'Heap',mate:'Partner’s Go',pair2:'Team +2'}
export const faceName=(f:Face)=>typeof f==='number'?String(f):FACE_NAME[f]
export const cardName=(c:Card)=>c.hue?hueName(c.hue,c.dark)+' '+faceName(c.face)+(c.pass?' with a passing sign':'')+(c.lamp!==undefined?' with the '+LAMPS[c.lamp].name:''):(typeof c.face==='number'||/rainbow|until|fire|bubbles|grab|point|link|heap|mate|pair2|roulette|target|swap|nap/.test(String(c.face))?'':'Rainbow ')+faceName(c.face)
