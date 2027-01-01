import type {ReactNode} from 'react'
import {KonoFace,RobotFace} from './CardRobots'
import {HowButton} from './HowTo'
import type {Play} from './tableFeel'

/** What's just been played, newest first: a face and what they put down. The message line says the same in words, so this
 * is hidden from screen readers; the speed button isn't. `bot`: which friend sits in a seat. */
export default function PlayStrip<T>({plays,show,bot=i=>i,fast,onSpeed,onHelp}:{onHelp:()=>void;plays:Play<T>[];show:(what:T)=>ReactNode;bot?:(seat:number)=>number;fast:boolean;onSpeed:()=>void}){
 return <div className="play-strip">
  <ol aria-hidden="true">{plays.length?plays.map((p,i)=><li key={p.key} className={i?undefined:'is-now'}><span className="strip-face">{p.who?<RobotFace i={bot(p.who)} mood="idle"/>:<KonoFace/>}</span>{show(p.what)}</li>):<li className="is-empty">Plays show up here</li>}</ol>
  <HowButton onClick={onHelp}/>
  <button type="button" className="strip-speed" aria-pressed={fast} onClick={onSpeed}><span aria-hidden="true">{fast?'⏩':'▶️'}</span>{fast?'Fast':'Easy pace'}</button>
 </div>
}
/** Says it's your turn, big, once each time it comes round. */
export const YourTurn=({on}:{on:boolean})=>on?<strong className="your-turn" aria-hidden="true">Your turn!</strong>:null
