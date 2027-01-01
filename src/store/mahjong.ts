import {ROBOTS} from './cardRobots'

/** KONO Mahjong (components/MahjongGame draws it), the friendly way: four sets and a pair wins, however you get them.
 * Take a discard for a Pong, a Chow or a Kong as often as you like; it never stops you from winning, and there's no
 * pattern you need. Special hands are only worth extra points. Seven pairs wins too.
 * A tile is its number 0 to 135; four of each kind (0 to 33). 136 to 143 are the four flowers and the four seasons, one of
 * each (kinds 34 to 41): never part of a hand, but laid beside it for a few points, and another tile is taken. Plain data in, plain data out; `rng` for the tests. */
export type Rng=()=>number
export type Meld={kind:'chow'|'pong'|'kong';tiles:number[];/** Who let the tile go; you yourself for a hidden Kong */from:number;hidden?:boolean}
export type Claim={kind:'win'|'pong'|'kong'|'pass'}|{kind:'chow';with:[number,number]}
export type Bonus={name:string;points:number}
export type Mahjong={hands:number[][];melds:Meld[][];ponds:number[][];/** Flowers and seasons each has laid down */flowers:number[][];wall:number[];totals:number[];turn:number;hand:number;length:number
 /** draw: someone takes a tile; let: someone has 14 and lets one go; claim: a discard can be taken. */
 phase:'draw'|'let'|'claim'|'done';drawn:number|null;last:{tile:number;by:number}|null
 win:{who:number;from:number|null;tile:number;bonuses:Bonus[];points:number}|null;over:boolean;told:string;n:number}
export const PLAYERS=4
export const TILES=144
export const isFlower=(t:number)=>t>=136
export const kindOf=(t:number)=>isFlower(t)?t-102:t>>2
const SUITS=['Dots','Bamboo','Characters'],HONORS=['East','South','West','North','Red Dragon','Green Dragon','White Dragon'],BLOOMS=['Cherry Blossom','Lotus','Sunflower','Hibiscus','Spring','Summer','Autumn','Winter']
export const tileName=(t:number)=>kindName(kindOf(t))
export const kindName=(k:number)=>k>33?BLOOMS[k-34]:k<27?(k%9+1)+' '+SUITS[Math.floor(k/9)]:k<31?HONORS[k-27]+' Wind':HONORS[k-27]
/** Bea sits on your right and plays after you, Dot across, Moss on your left. */
export const BOTS=[0,1,3,4]
export const who=(i:number)=>i===0?'You':ROBOTS[BOTS[i]-1].name
const does=(i:number,you:string,they:string)=>who(i)+' '+(i===0?you:they)
const shuffle=<T>(list:T[],rng:Rng)=>{const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const sorted=(h:number[])=>[...h].sort((a,b)=>a-b)

function deal(rng:Rng){
 const wall=shuffle(Array.from({length:TILES},(_,i)=>i),rng),flowers=Array.from({length:PLAYERS},():number[]=>[])
 // A flower that's dealt is laid down at once, for another tile
 const hands=flowers.map(mine=>{const h=wall.splice(0,13);for(let i=0;i<h.length;i++)while(isFlower(h[i])){mine.push(h[i]);h[i]=wall.pop()!}return sorted(h)})
 return {hands,flowers,wall,melds:Array.from({length:PLAYERS},():Meld[]=>[]),ponds:Array.from({length:PLAYERS},():number[]=>[])}
}
export const newMahjong=(hands:number,rng:Rng):Mahjong=>({...deal(rng),totals:[0,0,0,0],turn:0,hand:1,length:hands,phase:'draw',drawn:null,last:null,win:null,over:false,told:'You start.',n:0})
export function nextHand(g:Mahjong,rng:Rng):Mahjong{
 if(g.phase!=='done'||g.over)return g
 const turn=g.hand%PLAYERS;return {...g,...deal(rng),turn,hand:g.hand+1,phase:'draw',drawn:null,last:null,win:null,told:'Hand '+(g.hand+1)+'. '+does(turn,'start','starts')+'.',n:g.n+1}
}

export const counts=(tiles:number[])=>{const c=new Array<number>(34).fill(0);for(const t of tiles)c[kindOf(t)]++;return c}
/** Whether what's left (without the pair) is all sets. */
function allSets(c:number[],from=0):boolean{
 let k=from;while(k<34&&!c[k])k++
 if(k===34)return true
 if(c[k]>=3){c[k]-=3;const ok=allSets(c,k);c[k]+=3;if(ok)return true}
 if(k<27&&k%9<7&&c[k+1]&&c[k+2]){c[k]--;c[k+1]--;c[k+2]--;const ok=allSets(c,k);c[k]++;c[k+1]++;c[k+2]++;if(ok)return true}
 return false
}
export const sevenPairs=(c:number[],melds:number)=>melds===0&&c.filter(n=>n===2).length===7
/** Four sets and a pair (sets you've called included), or seven pairs. */
export function wins(tiles:number[],melds:number):boolean{
 const c=counts(tiles);if(tiles.length!==14-melds*3)return false
 if(sevenPairs(c,melds))return true
 for(let k=0;k<34;k++)if(c[k]>=2){c[k]-=2;const ok=allSets(c);c[k]+=2;if(ok)return true}
 return false
}
/** The kinds that would finish this hand. */
export const waits=(tiles:number[],melds:number)=>tiles.length!==13-melds*3?[]:Array.from({length:34},(_,k)=>k).filter(k=>counts(tiles)[k]<4&&wins([...tiles,k*4],melds))
/** Which of your friends would win with one more tile. */
export const nearly=(g:Mahjong)=>g.hands.map((h,i)=>i>0&&g.phase!=='done'&&waits(h.filter(t=>g.turn!==i||t!==g.drawn),g.melds[i].length).length>0)
/** How many tiles away from being ready (0 is ready to win, -1 is a win): the smaller the better. */
export function distance(tiles:number[],melds:number):number{
 const c=counts(tiles),need=4-melds;let best=8
 const scan=(k:number,sets:number,parts:number,pair:number)=>{
  while(k<34&&!c[k])k++
  const p=Math.min(parts,need-sets);best=Math.min(best,2*(need-sets)-p-pair)
  if(k===34||sets>=need&&pair)return
  if(2*(need-sets)-Math.min(need-sets,parts+Math.floor(1+(34-k)))-1>=best)return
  if(c[k]>=3&&sets<need){c[k]-=3;scan(k,sets+1,parts,pair);c[k]+=3}
  const run=k<27?k%9:9
  if(run<7&&c[k+1]&&c[k+2]&&sets<need){c[k]--;c[k+1]--;c[k+2]--;scan(k,sets+1,parts,pair);c[k]++;c[k+1]++;c[k+2]++}
  if(c[k]>=2){c[k]-=2;if(!pair)scan(k,sets,parts,1);if(sets+parts<need)scan(k,sets,parts+1,pair);c[k]+=2}
  if(sets+parts<need){
   if(run<8&&c[k+1]){c[k]--;c[k+1]--;scan(k,sets,parts+1,pair);c[k]++;c[k+1]++}
   if(run<7&&c[k+2]){c[k]--;c[k+2]--;scan(k,sets,parts+1,pair);c[k]++;c[k+2]++}
  }
  const was=c[k];c[k]=0;scan(k+1,sets,parts,pair);c[k]=was
 }
 scan(0,0,0,0)
 if(melds===0){const pairs=c.filter(n=>n>=2).length;best=Math.min(best,6-pairs+Math.max(0,7-c.filter(n=>n).length))}
 return best
}
/** The tiles worth letting go: those that keep the hand closest to done, best (most tiles that would help) first. */
export function bestLets(tiles:number[],melds:number,seen:number[]=[]):number[]{
 const kinds=[...new Set(tiles.map(kindOf))],rest=(k:number)=>{const i=tiles.findIndex(t=>kindOf(t)===k);return tiles.filter((_,j)=>j!==i)}
 const all=kinds.map(k=>({k,d:distance(rest(k),melds)})),near=Math.min(...all.map(x=>x.d)),gone=counts([...tiles,...seen])
 return all.filter(x=>x.d===near).map(x=>{const h=rest(x.k);let help=0;for(let q=0;q<34;q++)if(gone[q]<4&&distance([...h,q*4],melds)<near)help+=4-gone[q];return {...x,help}}).sort((a,b)=>b.help-a.help).map(x=>tiles.find(t=>kindOf(t)===x.k)!)
}
/** How a hand falls together: as many finished sets as it can hold, then a pair, then what's left. */
export function sortOut(tiles:number[]):{sets:number[][];pair:number[];rest:number[]}{
 const c=counts(tiles);let best:{sets:number[][];pair:number}={sets:[],pair:-1},score=-1
 const scan=(k:number,sets:number[][],pair:number)=>{
  while(k<34&&!c[k])k++
  const now=sets.length*3+(pair>=0?1:0);if(now>score){score=now;best={sets:sets.map(s=>[...s]),pair}}
  if(k===34)return
  if(c[k]>=3){c[k]-=3;scan(k,[...sets,[k,k,k]],pair);c[k]+=3}
  if(k<27&&k%9<7&&c[k+1]&&c[k+2]){c[k]--;c[k+1]--;c[k+2]--;scan(k,[...sets,[k,k+1,k+2]],pair);c[k]++;c[k+1]++;c[k+2]++}
  if(pair<0&&c[k]>=2){c[k]-=2;scan(k,sets,k);c[k]+=2}
  const was=c[k];c[k]=0;scan(k+1,sets,pair);c[k]=was
 }
 scan(0,[],-1)
 const left=sorted(tiles),take=(k:number)=>left.splice(left.findIndex(t=>kindOf(t)===k),1)[0]
 const sets=best.sets.map(s=>s.map(take)),pair=best.pair<0?[]:[take(best.pair),take(best.pair)];return {sets,pair,rest:left}
}
/** Everything face up on the table. */
export const shown=(g:Mahjong)=>[...g.ponds.flat(),...g.melds.flat().flatMap(m=>m.tiles)]

export function bonuses(tiles:number[],melds:Meld[],own:boolean,{flowers=[],last=false}:{flowers?:number[];/** With the last tile of the wall gone */last?:boolean}={}):Bonus[]{
 const all=[...tiles,...melds.flatMap(m=>m.tiles)],c=counts(all),out:Bonus[]=[{name:'Winning hand',points:10}],inHand=counts(tiles)
 const suits=new Set(all.map(kindOf).filter(k=>k<27).map(k=>Math.floor(k/9))),honors=all.some(t=>kindOf(t)>=27)
 if(own)out.push({name:'Drew it yourself',points:5})
 if(!melds.some(m=>!m.hidden))out.push({name:'Nothing called',points:10})
 if(sevenPairs(inHand,melds.length))out.push({name:'Seven pairs',points:20})
 else if(!melds.some(m=>m.kind==='chow')&&c.filter(n=>n>=3).length===4)out.push({name:'All Pongs',points:20})
 for(const k of [31,32,33])if(c[k]>=3)out.push({name:kindName(k)+' Pong',points:10})
 if(suits.size===1&&!honors)out.push({name:'All one suit',points:40});else if(suits.size===1)out.push({name:'One suit and honors',points:20});else if(!suits.size)out.push({name:'All honors',points:60})
 const k=melds.filter(m=>m.kind==='kong').length;if(k)out.push({name:k===1?'A Kong':k+' Kongs',points:k*5})
 if(last)out.push({name:'The very last tile',points:10})
 if(flowers.length)out.push({name:flowers.length===1?'A flower':flowers.length+' flowers',points:flowers.length*2})
 if(flowers.filter(t=>t<140).length===4)out.push({name:'All four flowers',points:10})
 if(flowers.filter(t=>t>=140).length===4)out.push({name:'All four seasons',points:10})
 return out
}
const copy=(g:Mahjong):Mahjong=>({...g,hands:g.hands.map(h=>[...h]),melds:g.melds.map(m=>m.map(x=>({...x}))),ponds:g.ponds.map(p=>[...p]),flowers:g.flowers.map(f=>[...f]),wall:[...g.wall],totals:[...g.totals],n:g.n+1})
function end(g:Mahjong){g.phase='done';g.over=g.hand>=g.length;return g}
function finish(g:Mahjong,i:number,tile:number,from:number|null){
 const list=bonuses(g.hands[i],g.melds[i],from===null,{flowers:g.flowers[i],last:!g.wall.length}),points=list.reduce((n,b)=>n+b.points,0)
 g.win={who:i,from,tile,bonuses:list,points};g.totals[i]+=points;g.drawn=null;g.told='Mahjong! '+does(i,'win','wins')+(from===null?' with '+(i===0?'your':'their')+' own tile':' with '+(from===0?'your':who(from)+'’s')+' '+tileName(tile))+' for '+points+' points.'
 return end(g)
}
/** Takes a tile from the wall for whoever's turn it is. */
export function drawTile(old:Mahjong):Mahjong{
 if(old.phase!=='draw')return old
 const g=copy(old),t=g.wall.pop();if(t===undefined){g.told='The wall is empty, so nobody wins this hand.';g.last=null;return end(g)}
 // A flower or a season is laid down, and it's still their turn to take a tile.
 if(isFlower(t)){g.flowers[g.turn].push(t);g.drawn=null;g.last=null;g.told=does(g.turn,'found','found')+' '+tileName(t)+'! 2 points if '+(g.turn===0?'you':'they')+' win, and another tile.';return g}
 g.hands[g.turn]=sorted([...g.hands[g.turn],t]);g.drawn=t;g.phase='let';g.last=null;g.told=g.turn===0?'You drew '+tileName(t)+'.':who(g.turn)+' drew a tile.'
 return g
}
/** What can be done with your own 14 tiles: win, or show four of a kind. */
export function own(g:Mahjong,i:number):{win:boolean;kongs:number[]}{
 if(g.phase!=='let'||g.turn!==i)return {win:false,kongs:[]}
 const c=counts(g.hands[i]),kongs=g.wall.length?[...c.flatMap((n,k)=>n===4?[k]:[]),...g.melds[i].filter(m=>m.kind==='pong'&&c[kindOf(m.tiles[0])]).map(m=>kindOf(m.tiles[0]))]:[]
 return {win:wins(g.hands[i],g.melds[i].length),kongs}
}
export const winOwn=(old:Mahjong):Mahjong=>own(old,old.turn).win?finish(copy(old),old.turn,old.drawn??old.hands[old.turn][0],null):old
/** Shows four of a kind (from the hand, or added to a Pong) and takes another tile. */
export function kongOwn(old:Mahjong,kind:number):Mahjong{
 const i=old.turn;if(!own(old,i).kongs.includes(kind))return old
 const g=copy(old),mine=g.hands[i].filter(t=>kindOf(t)===kind);g.hands[i]=g.hands[i].filter(t=>kindOf(t)!==kind)
 const pong=g.melds[i].find(m=>m.kind==='pong'&&kindOf(m.tiles[0])===kind);if(pong){pong.kind='kong';pong.tiles.push(...mine)}else g.melds[i].push({kind:'kong',tiles:mine,from:i,hidden:true})
 g.phase='draw';const after=drawTile(g);after.told=does(i,'show','shows')+' a Kong of '+kindName(kind)+' and '+(i===0?'take':'takes')+' another tile.';return after
}
/** Lets a tile go. Others may take it. */
export function letGo(old:Mahjong,tile:number):Mahjong{
 if(old.phase!=='let'||!old.hands[old.turn].includes(tile))return old
 const g=copy(old),i=g.turn;g.hands[i]=g.hands[i].filter(t=>t!==tile);g.ponds[i].push(tile);g.drawn=null;g.last={tile,by:i};g.told=does(i,'let go of','let go of')+' '+tileName(tile)+'.'
 g.phase='claim';if(![0,1,2,3].some(p=>canClaim(g,p)))return move(g)
 return g
}
const move=(g:Mahjong)=>{g.turn=(g.last!.by+1)%PLAYERS;g.phase='draw';return g}
/** What someone can do with the tile just let go. A Chow only from the player before you. */
export function claims(g:Mahjong,i:number):{win:boolean;pong:boolean;kong:boolean;chows:[number,number][]}{
 const none={win:false,pong:false,kong:false,chows:[] as [number,number][]};if(g.phase!=='claim'||!g.last||g.last.by===i)return none
 const {tile,by}=g.last,k=kindOf(tile),h=g.hands[i],same=h.filter(t=>kindOf(t)===k).length,pick=(q:number)=>h.find(t=>kindOf(t)===q),chows:[number,number][]=[]
 if((by+1)%PLAYERS===i&&k<27)for(const [a,b] of [[-2,-1],[-1,1],[1,2]]){if(k%9+a<0||k%9+b>8)continue;const x=pick(k+a),y=pick(k+b);if(x!==undefined&&y!==undefined)chows.push([x,y])}
 return {win:wins([...h,tile],g.melds[i].length),pong:same>=2,kong:same===3&&g.wall.length>0,chows}
}
export const canClaim=(g:Mahjong,i:number)=>{const c=claims(g,i);return c.win||c.pong||c.chows.length>0}
/** Settles who takes the tile: a win first (nearest in turn), then a Pong or Kong, then a Chow. `yours` is your answer. */
export function settle(old:Mahjong,yours:Claim,rng:Rng):Mahjong{
 if(old.phase!=='claim'||!old.last)return old
 const {tile,by}=old.last,ask=[1,2,3].map(d=>(by+d)%PLAYERS).map(i=>({i,c:i===0?valid(old,yours):robotClaim(old,i,rng)}))
 const g=copy(old),take=ask.find(x=>x.c.kind==='win')??ask.find(x=>x.c.kind==='pong'||x.c.kind==='kong')??ask.find(x=>x.c.kind==='chow')
 if(!take)return move(g)
 const {i,c}=take
 if(c.kind==='win'){g.ponds[by].pop();g.hands[i]=sorted([...g.hands[i],tile]);return finish(g,i,tile,by)}
 g.ponds[by].pop();const use=c.kind==='chow'?c.with:g.hands[i].filter(t=>kindOf(t)===kindOf(tile)).slice(0,c.kind==='kong'?3:2)
 g.hands[i]=g.hands[i].filter(t=>!use.includes(t));g.melds[i].push({kind:c.kind as Meld['kind'],tiles:sorted([...use,tile]),from:by});g.turn=i;g.drawn=null;g.last=null
 const word=c.kind==='chow'?'Chow':c.kind==='kong'?'Kong':'Pong';g.told=word+'! '+does(i,'take','takes')+' '+(by===0?'your':who(by)+'’s')+' '+tileName(tile)+'.'
 if(c.kind==='kong'){g.phase='draw';const after=drawTile(g);if(after.phase==='let')after.told=g.told+(i===0?' You drew '+tileName(after.drawn!)+'.':'');return after}
 g.phase='let';return g
}
function valid(g:Mahjong,c:Claim):Claim{const o=claims(g,0);return c.kind==='win'&&o.win||c.kind==='pong'&&o.pong||c.kind==='kong'&&o.kong||c.kind==='chow'&&o.chows.some(x=>x[0]===c.with[0]&&x[1]===c.with[1])?c:{kind:'pass'}}
/** Easy robots: they win when they can, but often miss a Pong or a Chow and let useful tiles go. */
function robotClaim(g:Mahjong,i:number,rng:Rng):Claim{
 const o=claims(g,i);if(o.win)return {kind:'win'}
 const h=g.hands[i],m=g.melds[i].length;if(!o.pong&&!o.chows.length)return {kind:'pass'}
 const now=distance(h,m),k=kindOf(g.last!.tile)
 if(o.pong&&rng()<.55){const use=h.filter(t=>kindOf(t)===k).slice(0,2);if(distance(h.filter(t=>!use.includes(t)),m+1)<=now)return {kind:'pong'}}
 if(o.chows.length&&rng()<.3){const c=o.chows[Math.floor(rng()*o.chows.length)];if(distance(h.filter(t=>!c.includes(t)),m+1)<now)return {kind:'chow',with:c}}
 return {kind:'pass'}
}
export function robotTurn(g:Mahjong,rng:Rng):Mahjong{
 if(g.phase==='draw')return drawTile(g)
 if(g.phase!=='let')return g
 const i=g.turn,o=own(g,i);if(o.win)return winOwn(g)
 if(o.kongs.length&&rng()<.5)return kongOwn(g,o.kongs[0])
 const h=g.hands[i]
 if(rng()<.3){const c=counts(h),lone=h.filter(t=>{const k=kindOf(t);return c[k]===1&&!(k<27&&(k%9>0&&c[k-1]||k%9<8&&c[k+1]))}),from=lone.length?lone:h;return letGo(g,from[Math.floor(rng()*from.length)])}
 const kinds=[...new Set(h.map(kindOf))].map(k=>{const t=h.find(x=>kindOf(x)===k)!;return {t,d:distance(h.filter(x=>x!==t),g.melds[i].length)}}),near=Math.min(...kinds.map(x=>x.d)),good=kinds.filter(x=>x.d===near)
 return letGo(g,good[Math.floor(rng()*good.length)].t)
}
export const mahjongPlaces=(g:Mahjong)=>g.totals.map((t,i)=>({t,i})).sort((a,b)=>b.t-a.t||a.i-b.i).map(x=>x.i)
