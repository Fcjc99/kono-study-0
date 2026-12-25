import {useEffect,useRef,useState} from 'react'
import {artSrc,type Critter} from '../../store/lanternIsles'
import {gameSound} from '../../konoSounds'
import {haptic} from '../../game/haptics'

/** Sketching an animal: hold to draw while it isn't looking, and hold still when it looks up. Draw while it's
 * looking and it hops off somewhere else (half the drawing stays). KONO can also draw by itself, which takes
 * longer and never startles anyone. `onMood` tells the stage what the animal is doing. */
export type Mood='calm'|'ears'|'looking'
const TICK=50,GRACE=300
export default function Sketch({critter,sound,onMood,onSpook,onDone,onStop}:{critter:Critter;sound:boolean;onMood:(m:Mood)=>void;onSpook:()=>void;onDone:()=>void;onStop:()=>void}){
 const [drawn,setDrawn]=useState(0),[mood,setMood]=useState<Mood>('calm'),[auto,setAuto]=useState(false),[holding,setHolding]=useState(false)
 const hold=useRef(false),self=useRef(false),fns=useRef({onMood,onSpook,onDone})
 useEffect(()=>{fns.current={onMood,onSpook,onDone}})
 useEffect(()=>{
  let now:Mood='calm',left=1500,over=0,ink=0,over_=false
  const to=(m:Mood,ms:number)=>{now=m;left=ms;setMood(m);fns.current.onMood(m)}
  const timer=window.setInterval(()=>{
   if(over_)return
   left-=TICK
   if(left<=0){if(now==='calm')to('ears',500);else if(now==='ears'){over=0;to('looking',700+critter.shy*150)}else to('calm',2300-critter.shy*350+Math.random()*900)}
   const drawing=self.current?now==='calm':hold.current
   if(!drawing){over=0;return}
   if(now==='looking'){
    over+=TICK
    if(over>GRACE){hold.current=false;setHolding(false);ink=ink/2;setDrawn(ink);over=0;haptic('tap');gameSound('nope',sound);fns.current.onSpook();to('calm',1700)}
    return
   }
   ink=Math.min(1,ink+TICK/(self.current?5200:3000));setDrawn(ink)
   if(ink>=1){over_=true;haptic('success');gameSound('win',sound);fns.current.onMood('calm');fns.current.onDone()}
  },TICK)
  return ()=>window.clearInterval(timer)
 },[critter,sound])
 const press=(on:boolean)=>{hold.current=on;setHolding(on)}
 useEffect(()=>{const up=()=>press(false);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);window.addEventListener('blur',up);return()=>{window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);window.removeEventListener('blur',up)}},[])
 const name=critter.name.toLowerCase()
 return <div className={'sketch is-'+mood} role="group" aria-label={'Sketching the '+name}>
  <div className="sketch-page" role="progressbar" aria-label="Drawing" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(drawn*100)}>
   <img className="sketch-faint" src={artSrc(critter.id)} alt=""/>
   <img className="sketch-lines" src={artSrc(critter.id)} alt="" style={{clipPath:`inset(0 ${100-drawn*100}% 0 0)`}}/>
   {(holding||auto)&&mood!=='looking'&&<img className="sketch-pencil" src={artSrc('pencil')} alt="" style={{left:drawn*100+'%'}}/>}
  </div>
  <div className="sketch-side">
   <p className="sketch-say" aria-live="polite">{auto?'KONO is drawing. Shh.':mood==='looking'?(holding?'It’s looking. Let go!':'Hold still…'):mood==='ears'?'It heard something…':drawn?'Keep going while it isn’t looking.':'Hold to draw. Let go when it looks up.'}</p>
   {!auto&&<button type="button" className="is-main sketch-hold" aria-pressed={holding}
    onPointerDown={e=>{e.preventDefault();press(true)}} onContextMenu={e=>e.preventDefault()}
    onKeyDown={e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();press(true)}}} onKeyUp={e=>{if(e.key===' '||e.key==='Enter')press(false)}} onBlur={()=>press(false)}>
    {mood==='looking'?'Freeze!':'Hold to sketch'}</button>}
   <p className="sketch-more">{!auto&&<button type="button" onClick={()=>{self.current=true;setAuto(true)}}>Let KONO draw</button>}<button type="button" onClick={onStop}>Leave it be</button></p>
  </div>
 </div>
}
