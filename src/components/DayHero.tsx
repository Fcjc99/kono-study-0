import {useState,type CSSProperties,type ReactNode} from 'react'
import Scene,{type Spot} from './scene/Scene'
import {phaseAt} from './scene/phase'

/** The top of Today: KONO's island at this hour, a hello, how the day's going, and how much of it is done. */
export default function DayHero({palette,dark,hour,name,line,due,done,coins,coinLabel,wide,onKono,onTown,title,children}:{/** What it says instead of a hello, and what goes along the bottom instead of the day's bar (the Planner) */title?:string;children?:ReactNode;palette:string;dark:boolean;hour:number;name:string;/** How it's going, in KONO's words */line:string;due:number;done:number;coins:number;coinLabel:string;wide:boolean;onKono:()=>void;onTown:()=>void}){
 const [before]=useState(done)
 const phase=phaseAt(hour,dark,palette),hello=hour<5?'Hi':hour<12?'Good morning':hour<17?'Good afternoon':'Good evening',all=due>0&&done===due
 return <section className={'day-hero is-'+phase+(children?' is-short':'')} aria-label="KONO">
  <Scene palette={palette} phase={phase} shape={children?(wide?'v':'s'):wide?'w':'h'} cheer={Math.max(0,done-before)}/>
  <div className="dh-words"><p className="dh-hello">{title??hello+(name?', '+name:'')}</p>{line&&<p className="dh-line">{line}</p>}</div>
  <button type="button" className="dh-kono" aria-label="Visit KONO’s island" onClick={onKono}/>
  <div className="dh-hud">{children??<>
   {due>0?<div className={'dh-bar'+(all?' is-full':'')} role="img" aria-label={done+' of '+due+' due today done'} style={{'--n':due} as CSSProperties}><b>{all?'All done today':done+' of '+due+' done'}</b><span>{Array.from({length:Math.min(due,12)},(_,i)=><i key={i} className={i<done*Math.min(due,12)/due?'is-on':undefined}/>)}</span></div>:<div className="dh-bar is-free"><b>Nothing due today</b></div>}
   <button type="button" className="dh-coins" aria-label={coinLabel} onClick={onTown}><i aria-hidden="true"/>{Math.max(0,coins).toLocaleString()}</button>
  </>}</div>
 </section>
}

/** The top of every other page: its own corner of the island, under the page's name. */
export function PageHero({palette,dark,hour,spot,line,wide,onKono}:{palette:string;dark:boolean;hour:number;spot:Spot;/** What's there now, in a line */line?:string;wide:boolean;onKono:()=>void}){
 const phase=phaseAt(hour,dark,palette)
 return <section className={'day-hero is-page is-'+phase} aria-label="KONO">
  <Scene palette={palette} phase={phase} shape={wide?'v':'s'} spot={spot}/>
  {line&&<div className="dh-words"><p className="dh-line">{line}</p></div>}
  <button type="button" className="dh-kono" aria-label="Visit KONO’s island" onClick={onKono}/>
 </section>
}
