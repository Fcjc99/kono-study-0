import {useEffect,useRef} from 'react'
import '../alive.css'
import Icon from './Icon'
import {motionOn} from '../motionCore'
import {konoSheet} from '../store/konoLooks'

const LINES=['soccer practice Tuesday at 4','math test Friday','bio worksheet due Thursday','piano every Monday at 5']
/** Planner › Tell KONO what to add. The examples type themselves out, twice through, then rest (and start again when the
 * bar is pointed at). Read aloud, or with motion turned down, it's one plain sentence. */
export default function TalkBar({onOpen}:{onOpen:()=>void}){
 const line=useRef<HTMLSpanElement>(null),again=useRef(()=>{})
 useEffect(()=>{
  let timer=0,n=0,at=0,back=false
  const say=(text:string)=>{if(line.current)line.current.textContent=text}
  const step=()=>{
   const full='“'+LINES[n%LINES.length]+'”'
   if(!motionOn()||n>=LINES.length*2){say('“'+LINES[0]+'”');timer=0;return}
   if(document.hidden){timer=window.setTimeout(step,900);return}
   at+=back?-3:1
   if(at<=0){back=false;at=0;n++}
   say(full.slice(0,Math.max(0,at)))
   if(!back&&at>=full.length){back=true;timer=window.setTimeout(step,1900);return}
   timer=window.setTimeout(step,back?28:46+(at%5)*9)
  }
  again.current=()=>{if(!timer){n=0;at=0;back=false;step()}}
  timer=window.setTimeout(step,1100)
  return()=>window.clearTimeout(timer)
 },[])
 return <button type="button" className="planner-talk" onClick={onOpen} onPointerEnter={()=>again.current()} onFocus={()=>again.current()}>
  <span className="talk-kono" aria-hidden="true"><i style={konoSheet()}/></span>
  <span><b>Tell KONO what to add</b><small><span className="sr-only">Like “soccer practice Tuesday at 4” or “math test Friday”</span><span className="talk-line" aria-hidden="true" ref={line}>“{LINES[0]}”</span></small></span>
  <span className="planner-talk-mic" aria-hidden="true"><Icon name="mic" size={24}/></span>
 </button>
}
