import {ROBOTS} from './cardRobots'
import {HUES,hueName,type Hue,type Rng} from './lastCard'

/** Mini Golf, one of KONO Last Card's modes: six cards in two rows of three, face down but for one. On your turn take the
 * top card of the pile (or the one lying face up) and swap it for one of yours, or put it back and turn one of yours
 * over. A column that matches, by color or by number, is cleared away. When someone has nothing face down any more the
 * hole is over; what's left counts, and the lowest score after the last hole wins. */
export type GolfCard={id:number;hue:Hue|null;face:number|'nap'|'turn'|'rainbow'}
export type Place={card:GolfCard;up:boolean}|null
export type Golf={grids:Place[][];totals:number[];got:number[];pile:GolfCard[];stack:GolfCard[];turn:number;dir:1|-1;hole:number;holes:number;/** The card in hand, and whether it came from the face-up pile */held:{card:GolfCard;open:boolean}|null;done:'hole'|'game'|null;told:string;n:number;last:number|null}
export const golfWorth=(c:GolfCard)=>typeof c.face==='number'?c.face:c.face==='rainbow'?0:8
export const golfName=(c:GolfCard)=>(c.hue?hueName(c.hue)+' ':'')+(typeof c.face==='number'?c.face:c.face==='nap'?'Nap':c.face==='turn'?'U-turn':'Rainbow')
const shuffle=<T>(list:T[],rng:Rng)=>{const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function golfCards():GolfCard[]{
 const all:GolfCard[]=[];let id=0
 for(const hue of HUES){all.push({id:id++,hue,face:0},{id:id++,hue,face:0});for(let k=0;k<2;k++)for(let n=1;n<=9;n++)all.push({id:id++,hue,face:n});for(const face of ['nap','turn'] as const)all.push({id:id++,hue,face},{id:id++,hue,face})}
 for(let i=0;i<4;i++)all.push({id:id++,hue:null,face:'rainbow'})
 return all
}
function tee(players:number,rng:Rng){
 const deck=shuffle(golfCards(),rng),grids:Place[][]=Array.from({length:players},()=>deck.splice(0,6).map(card=>({card,up:false})))
 for(const g of grids)g[Math.floor(rng()*6)]!.up=true
 return {grids,stack:[deck.pop()!],pile:deck}
}
export const newGolf=(players:number,holes:number,rng:Rng):Golf=>({...tee(players,rng),totals:Array(players).fill(0) as number[],got:Array(players).fill(0) as number[],turn:0,dir:1,hole:1,holes,held:null,done:null,told:'Hole 1. Take a card!',n:0,last:null})
const does=(i:number,you:string,they:string)=>i===0?'You '+you:ROBOTS[i-1].name+' '+they
export const goes=(a:GolfCard,b:GolfCard)=>a.hue===null||b.hue===null||a.hue===b.hue||a.face===b.face
export const golfScore=(grid:Place[],all=false)=>grid.reduce((n,p)=>n+(p&&(p.up||all)?golfWorth(p.card):0),0)
const copy=(g:Golf):Golf=>({...g,grids:g.grids.map(x=>x.map(p=>p&&{...p})),totals:[...g.totals],got:[...g.got],pile:[...g.pile],stack:[...g.stack],n:g.n+1})
/** Takes a card into your hand: the open one, or one from the pile. */
export function lift(old:Golf,open:boolean,rng:Rng):Golf{
 if(old.held||old.done||open&&!old.stack.length)return old
 const g=copy(old);if(!open&&!g.pile.length){const keep=g.stack.pop()!;g.pile=shuffle(g.stack,rng);g.stack=[keep]}
 const card=open?g.stack.pop()!:g.pile.pop()!;g.held={card,open};g.last=null;g.told=does(g.turn,'took','took')+' '+(open||g.turn===0?golfName(card):'a card from the pile')+'.'
 return g
}
/** Ends a turn: clears a column that matches, plays the put-down card's Nap or U-turn, and maybe ends the hole. */
function after(g:Golf,at:number,down:GolfCard):Golf{
 const who=g.turn,grid=g.grids[who],col=at%3,a=grid[col],b=grid[col+3];g.held=null;g.last=at
 if(a?.up&&b?.up&&goes(a.card,b.card)){g.stack.splice(-1,0,a.card,b.card);grid[col]=grid[col+3]=null;g.told+=' That column matches, so it’s cleared!'}
 if(grid.every(p=>!p||p.up)){
  // The hole is over: everything turns over, matching columns go, and the rest counts.
  g.told+=' '+does(who,'finished','finished')+' the hole!'
  g.grids.forEach((x,i)=>{for(const p of x)if(p)p.up=true;for(let c=0;c<3;c++){const p=x[c],q=x[c+3];if(p&&q&&goes(p.card,q.card)){g.stack.splice(-1,0,p.card,q.card);x[c]=x[c+3]=null}}g.got[i]=golfScore(x);g.totals[i]+=g.got[i]})
  g.done=g.hole>=g.holes?'game':'hole';return g
 }
 const n=g.grids.length,step=(k:number)=>((who+g.dir*k)%n+n)%n
 if(down.face==='turn'){g.dir=g.dir===1?-1:1;g.told+=' Play goes the other way.'}
 if(down.face==='nap'){const nap=step(1);g.told+=' '+does(nap,'nap','naps')+' this turn.';g.turn=step(2)}else g.turn=step(1)
 return g
}
/** Swaps the card in hand for one of yours; yours goes on the open pile. */
export function swapIn(old:Golf,at:number):Golf{
 if(!old.held||!old.grids[old.turn][at])return old
 const g=copy(old),card=g.held!.card,was=g.grids[g.turn][at]!;g.grids[g.turn][at]={card,up:true};g.stack.push(was.card)
 g.told=does(g.turn,'swapped','swapped')+' in '+golfName(card)+' for '+golfName(was.card)+'.'
 return after(g,at,was.card)
}
/** Puts a card from the pile straight down, and turns one of yours over instead. */
export function turnUp(old:Golf,at:number):Golf{
 const p=old.grids[old.turn][at];if(!old.held||old.held.open||!p||p.up)return old
 const g=copy(old),card=g.held!.card;g.stack.push(card);g.grids[g.turn][at]!.up=true;g.told=does(g.turn,'put','put')+' '+golfName(card)+' down and turned over '+golfName(p.card)+'.'
 return after(g,at,card)
}
export function nextHole(old:Golf,rng:Rng):Golf{
 if(old.done!=='hole')return old
 const hole=old.hole+1,turn=(hole-1)%old.grids.length;return {...old,...tee(old.grids.length,rng),got:old.got.map(()=>0),hole,turn,dir:1,held:null,done:null,n:old.n+1,last:null,told:'Hole '+hole+'. '+does(turn,'start','starts')+'.'}
}
export const golfPlaces=(g:Golf)=>g.totals.map((t,i)=>({t,i})).sort((a,b)=>a.t-b.t||a.i-b.i).map(x=>x.i)
/** An easy robot: takes a low open card, otherwise tries its luck, and often forgets to look for matching columns. */
export function robotGolf(g:Golf,rng:Rng):Golf{
 const grid=g.grids[g.turn],open=g.stack[g.stack.length-1]
 if(!g.held)return lift(g,!!open&&golfWorth(open)<=2&&rng()<.8,rng)
 const c=g.held.card,spots=grid.flatMap((p,i)=>p?[i]:[]),match=rng()<.45?spots.find(i=>{const o=grid[(i+3)%6];return o?.up&&goes(o.card,c)&&!(grid[i]!.up&&goes(o.card,grid[i]!.card))}):undefined
 if(match!==undefined)return swapIn(g,match)
 const high=spots.filter(i=>grid[i]!.up&&golfWorth(grid[i]!.card)>golfWorth(c)+1),down=spots.filter(i=>!grid[i]!.up)
 if(high.length&&rng()<.7)return swapIn(g,high.sort((a,b)=>golfWorth(grid[b]!.card)-golfWorth(grid[a]!.card))[0])
 const at=down[Math.floor(rng()*down.length)];return golfWorth(c)<=5||g.held.open?swapIn(g,at):turnUp(g,at)
}
