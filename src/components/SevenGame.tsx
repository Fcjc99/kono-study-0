import {useEffect,useImperativeHandle,useMemo,useRef,useState,type Ref} from 'react'
import './card-games.css'
import {canStop,give,newSeven,nextRound,places,risk,robotMove,SEVEN_BONUS,stop,targets,todo,turnOver,worth,type Seven,type Shell} from '../store/sevenShells'
import type {GameHandle} from './GameScreen'
import {seatName,SHELL_NAME,SHELL_TINT,type RobotMood} from '../store/cardRobots'
import {RobotSeat,RobotTag} from './CardRobots'
import CardArt from './CardArt'
import Table3D,{type TableHandle,type Tap} from './Table3D'
import {sevenCue} from '../store/tableCues'
import {tableSound} from '../tableSounds'
import {useFollow,useHowTo,useSpeed,useTableCues} from './tableFeel'
import HowTo from './HowTo'
import PlayStrip,{YourTurn} from './PlayStrip'
import type {Placed} from './world3d/cardTable'

/** A shell card: a number on a scallop in its own color, or what a special one does. */
function ShellCard({c,small=false,twin=false}:{c:Shell;small?:boolean;twin?:boolean}){
 const word=c.k==='num'?String(c.n):c.k==='plus'?'+'+c.n:c.k==='double'?'×2':SHELL_NAME[c.k]
 return <span className={'shell-card is-'+c.k+(small?' is-small':'')+(twin?' is-twin':'')} style={c.k==='num'?{['--tint' as string]:SHELL_TINT[c.n]}:undefined} role="img" aria-label={word}>
  {c.k==='num'?<><svg viewBox="0 0 40 36" aria-hidden="true"><path d="M20 34C6 32 1 22 3 13c3-1 4-6 8-7 3-4 6-4 9-4s6 0 9 4c4 1 5 6 8 7 2 9-3 19-17 21z"/><path d="M20 33V8M18 33L10 11M22 33l8-22M16 33L5 18M24 33l11-15"/></svg><b>{c.n}</b></>
  :c.k==='plus'||c.k==='double'?<b>{word}</b>
  :<><i aria-hidden="true"><CardArt name={c.k}/></i>{!small&&<small>{word}</small>}</>}
 </span>
}

/** KONO Seven (rules in store/sevenShells): you and four easy robots turn over shells and stop before a repeat. */
export default function SevenGame({ref,goal,sound,onEnd}:{ref:Ref<GameHandle>;goal:number;sound:boolean;onEnd:(r:{score:number;place:number;rounds:number;finished:boolean;table:{name:string;total:number}[]})=>void}){
 const [g,setG]=useState<Seven>(()=>newSeven(5,goal,Math.random))
 // The table in 3D, unless this device can't.
 const [flat,setFlat]=useState(false)
 const table=useRef<TableHandle>(null);useTableCues(g,sevenCue,sound,table,'cards',0)
 const speed=useSpeed(),how=useHowTo('seven')
 const now=useRef(g),ended=useRef(false),end=useRef(onEnd)
 useEffect(()=>{now.current=g;end.current=onEnd},[g,onEnd])
 const finish=(finished:boolean)=>{
  if(ended.current)return;ended.current=true
  const s=now.current,order=places(s)
  end.current({score:s.seats[0].total,place:order.indexOf(0)+1,rounds:s.round,finished,table:order.map(i=>({name:seatName(i),total:s.seats[i].total}))})
 }
 useImperativeHandle(ref,()=>({end:()=>finish(false)}),[])
 const job=todo(g),mine=job.who===0,me=g.seats[0]
 // Everyone but you moves by itself, one step at a time, slowly enough to follow.
 useEffect(()=>{
  if(ended.current)return
  if(g.done==='game'){const t=window.setTimeout(()=>finish(true),4700);return()=>window.clearTimeout(t)}
  if(how.open||g.done==='round'||(job.who===0&&job.kind!=='waves'))return
  // Once you're in, the robots play the round out faster.
  const quick=g.seats[0].state!=='in',t=window.setTimeout(()=>setG(s=>job.kind==='waves'?turnOver(s,Math.random):robotMove(s,Math.random)),(job.kind==='waves'?1300:g.last.what==='bust'?2700:quick?1000:1900)*speed.pace)
  return()=>window.clearTimeout(t)
 },[g,speed.pace,how.open]) // eslint-disable-line react-hooks/exhaustive-deps -- a step at a time
 const h=g.last,who=seatName(h.who),you=h.who===0,to=h.to===undefined?'':h.to===h.who?(you?'yourself':'themself'):h.to===0?'you':seatName(h.to)
 const line=g.done==='game'?(places(g)[0]===0?'You win the game!':seatName(places(g)[0])+' wins the game.')
  :g.done==='round'?(h.what==='seven'?who+' turned over seven different shells! +'+SEVEN_BONUS+'.':'Everyone’s in. That’s round '+g.round+'.')
  :job.kind==='pick'&&mine?(g.pick!.shell.k==='tide'?'Low tide! Who has to stop with what they have?':g.pick!.shell.k==='waves'?'Three waves! Who has to turn over three?':'A spare Life ring. Who gets it?')
  :h.what==='bust'?(you?'Another '+(h.shell?.k==='num'?h.shell.n:'')+'! That’s a repeat, so nothing this round.':who+' got a second '+(h.shell?.k==='num'?h.shell.n:'')+' and is out this round.')
  :h.what==='saved'?(you?'Your':who+'’s')+' Life ring saved '+(you?'you':'them')+' from a repeat!'
  :h.what==='safe'?(you?'You stop with '+worth(me)+'.':who+' stops with '+worth(g.seats[h.who])+'.')
  :h.what==='tide'?who+' sent'+' Low tide to '+to+'.':h.what==='waves'?who+' sent Three waves to '+to+'.':h.what==='ring'&&h.to!==h.who?who+' gave a Life ring to '+to+'.'
  :h.what==='deal'?'Round '+g.round+'. '+seatName(g.turn)+(g.turn===0?' start.':' starts.'):who+' turned over '+(h.shell?.k==='num'?'a '+h.shell.n:h.shell?.k==='plus'?'+'+h.shell.n:h.shell?.k==='double'?'Double':h.shell?SHELL_NAME[h.shell.k]:'a shell')+'.'
 const pickable=mine&&job.kind==='pick'?targets(g):[],chance=risk(g,0)
 const myGo=mine&&job.kind==='choose'&&!g.done
 const prompt=myGo?(canStop(g,0)?'Your turn! Turn another, or stop and keep '+worth(me)+'?':'Your turn! Turn one over.'):''
 // The light stays on whoever turned a shell until it's down; and the strip of what's been turned.
 const {light,plays}=useFollow<Seven,Shell|string>(g,g.done?-1:job.who,(old,x)=>{const e=x.last;return e===old.last||e.what==='deal'?null:{who:e.who,ms:(e.what==='bust'?2000:1100)*speed.pace,what:e.what==='safe'?'Stops':e.what==='tide'||e.what==='waves'?undefined:e.shell}})
 // A tap on the table itself: turn a shell over, pick a robot, or just say hello.
 const tapped=(t:Tap)=>{if(typeof t==='object'&&'robot' in t){if(pickable.includes(t.robot))setG(give(g,t.robot));else{table.current?.tickle(t.robot);tableSound('hello',sound,{seat:t.robot})}}else if(t==='pile'){if(myGo)setG(turnOver(g,Math.random));else tableSound('nope',sound,{seat:0})}}
 const mood=(i:number):RobotMood=>{const s=g.seats[i];return s.state==='bust'?'sad':g.done?(s.got===Math.max(...g.seats.map(x=>x.got))?'happy':'idle'):s.state!=='in'?'asleep':job.who===i?'think':'idle'}
 const state=(i:number)=>{const s=g.seats[i];return g.done?'+'+s.got:s.state==='bust'?'Repeat!':s.state==='safe'?'Stopped':s.state==='tide'?'Low tide':null}
 // Where every shell lies on the 3D table.
 const moods=[1,2,3,4].map(mood).join()
 const view=useMemo(()=>{
  const cards:Placed[]=g.seats.flatMap((s,seat)=>{const all=[...s.nums,...(s.twin?[s.twin]:[]),...s.extras,...(s.ring?[s.ring]:[])];return all.map((shell,i)=>({id:shell.id,art:{shell},at:'front' as const,seat,i,n:all.length,twin:shell===s.twin,...(s.twin&&shell.k==='num'&&s.twin.k==='num'&&shell.n===s.twin.n?{leap:1,side:shell===s.twin?1:-1}:{})}))})
  for(const x of [...(g.pick?[g.pick]:[]),...g.later])cards.push({id:x.shell.id,art:{shell:x.shell},at:'stack',seat:x.by,i:0,n:1})
  return {active:light,moods:moods.split(',') as RobotMood[],dir:1 as const,pile:g.pile.length,cards,invite:myGo?'pile' as const:undefined}
 },[g,moods,myGo,light])
 return <div className={'break-game card-table is-seven'+(flat?'':' is-deep')} data-turn={job.who} data-kind={job.kind}>
  <PlayStrip plays={plays} show={x=>typeof x==='string'?<b className="strip-word">{x}</b>:<ShellCard c={x} small/>} fast={speed.fast} onSpeed={speed.flip} onHelp={how.show}/>
  {how.open&&<HowTo game="seven" title="How to play KONO Seven" onClose={how.close}/>}
  <YourTurn on={!how.open&&light===0&&myGo}/>
  {!flat?<Table3D ref={table} sound={sound} onTap={tapped} game="seven" view={view} onFail={()=>setFlat(true)} label={i=>{const s=g.seats[i];return <RobotTag i={i} active={light===i} note={state(i)} onPick={pickable.includes(i)?()=>setG(give(g,i)):undefined} pickLabel={'Choose '+seatName(i)}><b aria-label={s.total+' points, '+worth(s)+' this round'}>{s.total}{!g.done&&s.state!=='bust'&&worth(s)>0&&<small> +{worth(s)}</small>}</b></RobotTag>}}/>
  :<><ul className="robot-row" aria-label="Other players">{[1,2,3,4].map(i=>{const s=g.seats[i];return <RobotSeat key={i} i={i} mood={mood(i)} active={job.who===i} note={state(i)} onPick={pickable.includes(i)?()=>setG(give(g,i)):undefined} pickLabel={'Choose '+seatName(i)}>
   <span className="robot-score" aria-label={s.total+' points, '+worth(s)+' this round'}>{s.total}<small>{!g.done&&s.state!=='bust'&&worth(s)>0?' +'+worth(s):''}</small></span>
   <span className={'robot-shells'+(s.state==='bust'?' is-bust':'')}>{s.nums.map(c=><ShellCard key={c.id} c={c} small/>)}{s.twin&&<ShellCard c={s.twin} small twin/>}{s.extras.map(c=><ShellCard key={c.id} c={c} small/>)}{s.ring&&<ShellCard c={s.ring} small/>}</span>
  </RobotSeat>})}</ul>
  <div className="table-middle">
   <span className="shell-pile" aria-label={g.pile.length+' shells left in the pile'}><i/><i/><i/><b>{g.pile.length}</b></span>
   {h.shell&&h.what!=='safe'&&<span key={h.n} className="shell-turned"><ShellCard c={h.shell} twin={h.what==='bust'}/></span>}
  </div></>}
  <p className="table-line" role="status"><span>{line}</span> {prompt&&<b>{prompt}</b>}</p>
  <section className={'my-seat'+(mine?' is-up':'')+(me.state==='bust'?' is-bust':'')} aria-label="Your shells">
   <header><b>You</b><span className="my-total">{me.total}<small> / {g.goal}</small></span><span key={worth(me)+me.state} className="my-round" aria-label={'This round: '+worth(me)}>{me.state==='bust'?'Repeat!':'+'+worth(me)}</span></header>
   <div className="my-shells">{Array.from({length:7},(_,i)=>{const c=me.nums[i];return c?<ShellCard key={c.id} c={c} twin={me.twin!==null&&me.twin.k==='num'&&c.k==='num'&&me.twin.n===c.n}/>:<span key={'s'+i} className="shell-slot" aria-hidden="true">{i===6?'+'+SEVEN_BONUS:''}</span>})}</div>
   {(me.extras.length>0||me.ring||me.twin)&&<div className="my-extras">{me.twin&&<ShellCard c={me.twin} twin/>}{me.extras.map(c=><ShellCard key={c.id} c={c}/>)}{me.ring&&<ShellCard c={me.ring}/>}</div>}
   {g.done==='round'?<div className="table-buttons"><button type="button" className="is-go" onClick={()=>setG(nextRound(g))}>Next round</button></div>
   :pickable.length>0?<div className="table-buttons">{pickable.includes(0)&&<button type="button" className="is-calm" onClick={()=>setG(give(g,0))}>{g.pick?.shell.k==='ring'?'Keep it':'Choose yourself'}</button>}<p className="table-tip">{pickable.some(i=>i>0)?'Or tap someone up there.':''}</p></div>
   :<><div className="table-buttons"><button type="button" className="is-go" disabled={!mine||job.kind!=='choose'} onClick={()=>setG(turnOver(g,Math.random))}>Turn one over</button><button type="button" className="is-calm" disabled={!mine||job.kind!=='choose'||!canStop(g,0)} onClick={()=>setG(stop(g))}>Stop</button></div>
    <p className="table-tip">{me.state!=='in'?'You’re in for this round. Let’s see how the others do.':me.nums.length===0?'A shell’s number is how many of it there are: lots of 12s, just one 1.':me.ring?'Your Life ring saves you from one repeat.':'Chance of a repeat: '+(chance<.12?'low':chance<.28?'medium':'high')+' ('+Math.round(chance*100)+'%)'}</p></>}
  </section>
 </div>
}
