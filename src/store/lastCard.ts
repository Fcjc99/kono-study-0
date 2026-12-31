/** KONO Last Card (components/LastCardGame draws it): match the card on the pile by color or by sign, and be the first with
 * none left. Four colors with 0 to 9, Nap (the next player is skipped), U-turn (play goes the other way) and +2; Rainbow
 * goes on anything and picks the color, and Rainbow +4 gives four cards too. Down to one card, call "Last card!" before
 * your next turn or pick up two.
 * Plain data in, plain data out; `rng` makes a game repeatable for the tests. */
export type Rng=()=>number
export type Hue='coral'|'sun'|'leaf'|'wave'
export const HUES:Hue[]=['coral','sun','leaf','wave']
export type Face=number|'nap'|'turn'|'two'|'rainbow'|'four'
export type Card={id:number;hue:Hue|null;face:Face}
export type Event={who:number;what:'deal'|'play'|'draw'|'pass'|'forgot'|'out';card?:Card;to?:number;count?:number;n:number}
export type Last={hands:Card[][];pile:Card[];stack:Card[];hue:Hue;turn:number;dir:1|-1
 /** The card just drawn, if it can be played: play it or keep it. */
 drawn:Card|null
 /** Who has called "Last card!" (it's forgotten again once they pick cards up). */
 called:boolean[]
 winner:number|null;last:Event}
export const HAND=7

const shuffle=<T>(list:T[],rng:Rng)=>{const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function cards():Card[]{
 const all:Card[]=[];let id=0
 for(const hue of HUES){
  all.push({id:id++,hue,face:0})
  for(let twice=0;twice<2;twice++){for(let n=1;n<=9;n++)all.push({id:id++,hue,face:n});for(const face of ['nap','turn','two'] as const)all.push({id:id++,hue,face})}
 }
 for(let i=0;i<4;i++)all.push({id:id++,hue:null,face:'rainbow'},{id:id++,hue:null,face:'four'})
 return all
}
export function newLast(players:number,rng:Rng):Last{
 const deck=shuffle(cards(),rng),hands=Array.from({length:players},()=>deck.splice(0,HAND))
 // The pile starts on a plain number.
 const at=deck.findIndex(c=>typeof c.face==='number'),first=deck.splice(at,1)[0]
 return {hands,pile:deck,stack:[first],hue:first.hue!,turn:0,dir:1,drawn:null,called:hands.map(()=>false),winner:null,last:{who:0,what:'deal',card:first,n:0}}
}
export const top=(g:Last)=>g.stack[g.stack.length-1]
export const fits=(g:Last,c:Card)=>c.hue===null||c.hue===g.hue||c.face===top(g).face
/** What the player up can put down now (only the card just drawn, right after drawing). */
export const playable=(g:Last)=>g.winner!==null?[]:g.drawn?[g.drawn]:g.hands[g.turn].filter(c=>fits(g,c))
/** Points for going out: what everyone else is left holding. */
export const cardPoints=(c:Card)=>typeof c.face==='number'?c.face:c.hue?20:50
export const points=(g:Last,who:number)=>g.hands.reduce((n,h,i)=>i===who?n:n+h.reduce((a,c)=>a+cardPoints(c),0),0)
const step=(g:Last,from:number,by=1)=>{const n=g.hands.length;return ((from+g.dir*by)%n+n)%n}
export const nextUp=(g:Last)=>step(g,g.turn)

const copy=(g:Last):Last=>({...g,hands:g.hands.map(h=>[...h]),pile:[...g.pile],stack:[...g.stack],called:[...g.called]})
function pickUp(g:Last,who:number,count:number,rng:Rng):Card[]{
 const got:Card[]=[]
 for(let i=0;i<count;i++){
  if(!g.pile.length){const keep=g.stack.pop()!;g.pile=shuffle(g.stack,rng);g.stack=[keep]}
  const c=g.pile.pop();if(!c)break
  got.push(c);g.hands[who].push(c)
 }
 if(got.length)g.called[who]=false
 return got
}
/** Passes the turn. Whoever is up next with one card they never called picks up two first. */
function pass(g:Last,to:number,rng:Rng):Last{
 g.turn=to;g.drawn=null
 if(g.hands[to].length===1&&!g.called[to]){pickUp(g,to,2,rng);g.last={who:to,what:'forgot',count:2,n:g.last.n+1}}
 return g
}
export function play(old:Last,id:number,hue:Hue,rng:Rng):Last{
 const card=playable(old).find(c=>c.id===id);if(!card)return old
 const g=copy(old),who=g.turn
 g.hands[who]=g.hands[who].filter(c=>c.id!==id);g.stack.push(card);g.hue=card.hue??hue
 if(card.face==='turn')g.dir=g.dir===1?-1:1
 const next=step(g,who),give=card.face==='two'?2:card.face==='four'?4:0
 g.last={who,what:'play',card,n:g.last.n+1}
 if(!g.hands[who].length){g.winner=who;g.last={...g.last,what:'out'};g.drawn=null;return g}
 if(give){g.last.to=next;g.last.count=pickUp(g,next,give,rng).length}
 if(card.face==='nap')g.last.to=next
 const said=g.last,after=pass(g,give||card.face==='nap'?step(g,who,2):next,rng)
 // Keep what was played in view: the +2 for forgetting is told on top of it.
 if(after.last!==said)after.last={...after.last,card}
 return after
}
/** Picks up a card. If it fits it can go straight down; if not, the turn passes. */
export function draw(old:Last,rng:Rng):Last{
 if(old.winner!==null||old.drawn)return old
 const g=copy(old),who=g.turn,[card]=pickUp(g,who,1,rng)
 g.last={who,what:'draw',count:card?1:0,n:g.last.n+1}
 if(card&&fits(g,card)){g.drawn=card;return g}
 return pass(g,step(g,who),rng)
}
/** Keeps the card just drawn. */
export function keep(old:Last,rng:Rng):Last{
 if(!old.drawn)return old
 const g=copy(old),who=g.turn;g.last={who,what:'pass',n:g.last.n+1}
 return pass(g,step(g,who),rng)
}
/** "Last card!": any time from two cards down. */
export const canCall=(g:Last,who:number)=>g.winner===null&&!g.called[who]&&(g.hands[who].length===1||(g.hands[who].length===2&&g.turn===who))
export function call(old:Last,who:number):Last{
 if(!canCall(old,who))return old
 const g=copy(old);g.called[who]=true;return g
}
/** An easy robot's move: any plain card that fits before a special one, one time in six it picks up a card although it
 * needn't, it picks a color without looking at its hand, and it always remembers to call its last card. */
export function robotPlay(old:Last,rng:Rng):Last{
 const who=old.turn,hue=HUES[Math.floor(rng()*4)]
 let g=old.hands[who].length<=2&&!old.called[who]?call(old,who):old
 const can=playable(g)
 if(!can.length)return draw(g,rng)
 if(!g.drawn&&rng()<1/6)return draw(g,rng)
 const plain=can.filter(c=>typeof c.face==='number'),from=plain.length?plain:can,card=from[Math.floor(rng()*from.length)]
 g=play(g,card.id,hue,rng)
 return g
}
