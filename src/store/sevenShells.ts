/** KONO Seven (components/SevenGame draws it): turn shells over one at a time and stop before you get the same number
 * twice. Every number n is in the pile n times (0 once), so the big ones are worth more and repeat sooner. Seven
 * different numbers end the round at once with a bonus. First past the target at the end of a round wins.
 *
 * Special shells: + shells add points, Double doubles your numbers, Low tide sends someone in with what they have,
 * Three waves makes someone turn three over, and a Life ring saves you from one repeat.
 * Everything here is plain data in, plain data out; `rng` makes a game repeatable for the tests. */
export type Rng=()=>number
export type Shell={id:number}&({k:'num';n:number}|{k:'plus';n:number}|{k:'double'}|{k:'tide'}|{k:'waves'}|{k:'ring'})
export type Seat={nums:Shell[];extras:Shell[];ring:Shell|null;/** The repeat that ended it. */twin:Shell|null;state:'in'|'safe'|'tide'|'bust';total:number;got:number}
export type Happened={who:number;what:'turn'|'bust'|'saved'|'safe'|'tide'|'waves'|'ring'|'seven'|'round'|'deal';shell?:Shell;to?:number;n:number}
export type Seven={seats:Seat[];pile:Shell[];used:Shell[];turn:number;first:number;round:number;goal:number
 /** A Low tide, Three waves or spare Life ring waiting for whoever turned it over to choose someone. */
 pick:{by:number;shell:Shell}|null
 /** Three waves under way: who, and how many are left; what they turn up that needs choosing waits until after. */
 waves:{who:number;left:number}|null;later:{by:number;shell:Shell}[]
 done:'round'|'game'|null;last:Happened}
export const SEVEN_BONUS=15

const shuffle=<T>(list:T[],rng:Rng)=>{const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function shells():Shell[]{
 const all:Shell[]=[];let id=0
 for(let n=0;n<=12;n++)for(let i=0;i<Math.max(1,n);i++)all.push({id:id++,k:'num',n})
 for(const n of [2,4,6,8,10])all.push({id:id++,k:'plus',n})
 all.push({id:id++,k:'double'})
 for(const k of ['tide','waves','ring'] as const)for(let i=0;i<3;i++)all.push({id:id++,k})
 return all
}
const fresh=(total=0):Seat=>({nums:[],extras:[],ring:null,twin:null,state:'in',total,got:0})
export function newSeven(players:number,goal:number,rng:Rng):Seven{
 return {seats:Array.from({length:players},()=>fresh()),pile:shuffle(shells(),rng),used:[],turn:0,first:0,round:1,goal,pick:null,waves:null,later:[],done:null,last:{who:0,what:'deal',n:0}}
}
/** What a seat's shells are worth now: numbers (doubled first), then the + shells, then the bonus for seven. */
export function worth(s:Seat):number{
 if(s.state==='bust')return 0
 const sum=s.nums.reduce((a,c)=>a+(c.k==='num'?c.n:0),0)*(s.extras.some(e=>e.k==='double')?2:1)
 return sum+s.extras.reduce((a,c)=>a+(c.k==='plus'?c.n:0),0)+(s.nums.length>=7?SEVEN_BONUS:0)
}
/** The chance the next shell is one of this seat's numbers, counting the shells still in the pile. */
export function risk(g:Seven,who:number):number{
 const mine=new Set(g.seats[who].nums.map(c=>c.k==='num'?c.n:-1)),pile=g.pile.length?g.pile:g.used
 return pile.length?pile.filter(c=>c.k==='num'&&mine.has(c.n)).length/pile.length:0
}
/** Who has to act now, and how: choose to turn or stop, choose someone, or just turn (Three waves). */
export function todo(g:Seven):{who:number;kind:'choose'|'pick'|'waves'|'over'}{
 if(g.done)return {who:-1,kind:'over'}
 if(g.pick)return {who:g.pick.by,kind:'pick'}
 if(g.waves)return {who:g.waves.who,kind:'waves'}
 return {who:g.turn,kind:'choose'}
}
/** Who a waiting shell can go to. A spare Life ring only goes to someone without one. */
export function targets(g:Seven):number[]{
 if(!g.pick)return []
 const ring=g.pick.shell.k==='ring'
 return g.seats.flatMap((s,i)=>s.state==='in'&&(!ring||!s.ring)?[i]:[])
}
const copy=(g:Seven):Seven=>({...g,seats:g.seats.map(s=>({...s,nums:[...s.nums],extras:[...s.extras]})),pile:[...g.pile],used:[...g.used],waves:g.waves&&{...g.waves},later:[...g.later]})
const say=(g:Seven,h:Omit<Happened,'n'>)=>{g.last={...h,n:g.last.n+1}}

/** After something happened: end the round, carry on with what's waiting, or pass the turn. */
function settle(g:Seven):Seven{
 if(g.seats.some(s=>s.nums.length>=7)||!g.seats.some(s=>s.state==='in')){
  for(const s of g.seats){s.got=worth(s);s.total+=s.got}
  // A shell still waiting for someone has nobody to go to now.
  if(g.pick)g.used.push(g.pick.shell)
  g.used.push(...g.later.map(x=>x.shell));g.pick=null;g.waves=null;g.later=[]
  const top=Math.max(...g.seats.map(s=>s.total))
  // A tie at the top plays another round.
  g.done=top>=g.goal&&g.seats.filter(s=>s.total===top).length===1?'game':'round'
  return g
 }
 if(g.pick)return g
 if(g.waves&&(g.waves.left<=0||g.seats[g.waves.who].state!=='in'))g.waves=null
 if(g.waves)return g
 while(g.later.length){
  const next=g.later.shift()!
  if(g.seats[next.by].state==='in'){g.pick=next;if(targets(g).length)return g;g.used.push(next.shell);g.pick=null}
  else g.used.push(next.shell)
 }
 do g.turn=(g.turn+1)%g.seats.length;while(g.seats[g.turn].state!=='in')
 return g
}
/** Turns over the next shell for whoever is up. */
export function turnOver(old:Seven,rng:Rng):Seven{
 const now=todo(old);if(now.kind!=='choose'&&now.kind!=='waves')return old
 const g=copy(old),who=now.who,s=g.seats[who]
 if(!g.pile.length){g.pile=shuffle(g.used,rng);g.used=[]}
 const shell=g.pile.pop()
 if(!shell){s.state='safe';say(g,{who,what:'safe'});return settle(g)}
 if(g.waves)g.waves.left--
 if(shell.k==='num'){
  if(s.nums.some(c=>c.k==='num'&&c.n===shell.n)){
   if(s.ring){g.used.push(s.ring,shell);s.ring=null;say(g,{who,what:'saved',shell})}
   else{s.state='bust';s.twin=shell;say(g,{who,what:'bust',shell})}
  }else{s.nums.push(shell);say(g,{who,what:s.nums.length>=7?'seven':'turn',shell})}
 }else if(shell.k==='plus'||shell.k==='double'){s.extras.push(shell);say(g,{who,what:'turn',shell})}
 else if(shell.k==='ring'&&!s.ring){s.ring=shell;say(g,{who,what:'ring',shell,to:who})}
 else{
  say(g,{who,what:'turn',shell})
  if(g.waves)g.later.push({by:who,shell})
  else{g.pick={by:who,shell};if(!targets(g).length){g.used.push(shell);g.pick=null}}
 }
 return settle(g)
}
/** Stops with what you have. Not before turning anything over. */
export const canStop=(g:Seven,who:number)=>{const s=g.seats[who];return s.nums.length+s.extras.length>0}
export function stop(old:Seven):Seven{
 const now=todo(old);if(now.kind!=='choose'||!canStop(old,now.who))return old
 const g=copy(old);g.seats[now.who].state='safe';say(g,{who:now.who,what:'safe'});return settle(g)
}
/** Gives the waiting shell to someone. */
export function give(old:Seven,to:number):Seven{
 if(!old.pick||!targets(old).includes(to))return old
 const g=copy(old),{by,shell}=g.pick!;g.pick=null
 if(shell.k==='ring'){g.seats[to].ring=shell;say(g,{who:by,what:'ring',shell,to})}
 else if(shell.k==='tide'){g.seats[to].state='tide';g.used.push(shell);say(g,{who:by,what:'tide',shell,to})}
 else{g.waves={who:to,left:3};g.used.push(shell);say(g,{who:by,what:'waves',shell,to})}
 return settle(g)
}
/** The next round: everyone's shells go to the used pile, and the next player starts. */
export function nextRound(old:Seven):Seven{
 if(old.done!=='round')return old
 const g=copy(old)
 for(const s of g.seats)g.used.push(...s.nums,...s.extras,...(s.ring?[s.ring]:[]),...(s.twin?[s.twin]:[]))
 g.seats=g.seats.map(s=>fresh(s.total));g.first=(g.first+1)%g.seats.length;g.turn=g.first;g.round++;g.done=null
 say(g,{who:g.turn,what:'deal'})
 return g
}
/** An easy robot's move: it stops early about as often as it pushes too far, never counts the pile, and mostly picks on
 * the other robots. */
export function robotMove(g:Seven,rng:Rng):Seven{
 const {who,kind}=todo(g)
 if(kind==='waves')return turnOver(g,rng)
 if(kind==='pick'){
  const all=targets(g),others=all.filter(i=>i!==who&&i!==0),you=all.includes(0)
  const from=g.pick!.shell.k==='ring'?all.filter(i=>i!==who):others.length&&(!you||rng()<.8)?others:all.filter(i=>i!==who)
  const list=from.length?from:all
  return give(g,list[Math.floor(rng()*list.length)])
 }
 if(kind!=='choose')return g
 const s=g.seats[who],n=s.nums.length
 if(!canStop(g,who)||(s.ring&&n<5))return turnOver(g,rng)
 // One shell in, two in, three in … how likely it is to stop.
 return rng()<[0,.12,.3,.42,.55,.6,.6][Math.min(6,n)]?stop(g):turnOver(g,rng)
}
/** Places, best first (seat numbers). */
export const places=(g:Seven)=>g.seats.map((s,i)=>({i,t:s.total})).sort((a,b)=>b.t-a.t||a.i-b.i).map(x=>x.i)
